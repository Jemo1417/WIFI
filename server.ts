import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { cosineSimilarity } from './src/utils/vectorMath.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// In-memory embedding cache keyed by item text for fast repeat searches
const embeddingCache = new Map<string, number[]>();

interface SearchCorpusItem {
  id: string;
  title: string;
  category: string;
  description: string;
  targetView: string;
  meta?: string;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function embedTextBatch(ai: GoogleGenAI, texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  try {
    const res = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: texts,
      config: { outputDimensionality: 768 },
    });
    const vectors = (res.embeddings ?? []).map((e) => e.values ?? []);
    if (vectors.length === texts.length && vectors.every((v) => v.length > 0)) {
      return vectors;
    }
  } catch {
    // Fall through to parallel individual embedding requests
  }

  const results: number[][] = new Array(texts.length);
  const concurrency = 6;
  for (let start = 0; start < texts.length; start += concurrency) {
    const slice = texts.slice(start, start + concurrency);
    const batch = await Promise.all(
      slice.map(async (text) => {
        const single = await ai.models.embedContent({
          model: 'gemini-embedding-2',
          contents: text,
          config: { outputDimensionality: 768 },
        });
        return single.embeddings?.[0]?.values ?? [];
      })
    );
    batch.forEach((vec, offset) => {
      results[start + offset] = vec;
    });
  }
  return results;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/wan-ping', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({ ok: true, serverTimeMs: Date.now() });
  });

  app.post('/api/smart-search', async (req, res) => {
    try {
      const { query, imageBase64, imageMimeType, items } = req.body as {
        query?: string;
        imageBase64?: string;
        imageMimeType?: string;
        items?: SearchCorpusItem[];
      };

      const trimmedQuery = (query ?? '').trim();
      const hasImage = Boolean(imageBase64 && imageMimeType);

      if (!trimmedQuery && !hasImage) {
        return res.status(400).json({
          error: 'يرجى إدخال نص للبحث أو إرفاق صورة للمطابقة الذكية.',
        });
      }

      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({
          error: 'لا توجد عناصر متاحة للبحث والمطابقة.',
        });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            'مفتاح GEMINI_API_KEY غير مضبوط على الخادم. يرجى إضافته في لوحة الإعدادات (Settings > Secrets) لتفعيل البحث الدلالي.',
        });
      }

      const queryParts: Array<
        { text: string } | { inlineData: { data: string; mimeType: string } }
      > = [];
      if (trimmedQuery) {
        queryParts.push({ text: trimmedQuery });
      }
      if (hasImage && imageBase64 && imageMimeType) {
        queryParts.push({
          inlineData: {
            data: imageBase64,
            mimeType: imageMimeType,
          },
        });
      }

      const limitedItems = items.slice(0, 60);
      const itemTexts = limitedItems.map(
        (item) => `${item.title} | ${item.category} | ${item.description} ${item.meta ?? ''}`.trim()
      );

      const uncachedIndices: number[] = [];
      const uncachedTexts: string[] = [];
      itemTexts.forEach((text, idx) => {
        if (!embeddingCache.has(text)) {
          uncachedIndices.push(idx);
          uncachedTexts.push(text);
        }
      });

      const [queryEmbeddingResult, newVectors] = await Promise.all([
        ai.models.embedContent({
          model: 'gemini-embedding-2',
          contents:
            queryParts.length === 1 && 'text' in queryParts[0]
              ? queryParts[0].text
              : [{ parts: queryParts }],
          config: { outputDimensionality: 768 },
        }),
        uncachedTexts.length > 0
          ? embedTextBatch(ai, uncachedTexts)
          : Promise.resolve<number[][]>([]),
      ]);

      const queryVector = queryEmbeddingResult.embeddings?.[0]?.values ?? [];
      if (queryVector.length === 0) {
        return res.status(502).json({
          error: 'تعذر استخراج متجه التضمين للبحث من النموذج. يرجى المحاولة مرة أخرى.',
        });
      }

      uncachedIndices.forEach((origIdx, i) => {
        const vec = newVectors[i];
        if (vec && vec.length > 0) {
          embeddingCache.set(itemTexts[origIdx], vec);
        }
      });

      // 3. Rank by cosine similarity
      const ranked = limitedItems
        .map((item, idx) => {
          const vec = embeddingCache.get(itemTexts[idx]) ?? [];
          const score = cosineSimilarity(queryVector, vec);
          return {
            ...item,
            similarity: Number(score.toFixed(4)),
            matchPercent: Math.max(0, Math.min(100, Math.round(score * 100))),
          };
        })
        .sort((a, b) => b.similarity - a.similarity);

      return res.json({
        model: 'gemini-embedding-2',
        dimensions: queryVector.length,
        matches: ranked,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء البحث الذكي.';
      const status =
        message.includes('API_KEY_INVALID') || message.includes('400')
          ? 400
          : message.includes('PERMISSION_DENIED') || message.includes('403')
          ? 403
          : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
          ? 429
          : 500;
      return res.status(status).json({
        error: `تعذر إتمام البحث الدلالي: ${message}`,
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // Prevent @vite/client from opening a failing HMR WebSocket behind reverse proxies when HMR is disabled
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          return next();
        }
        const patched = result.code.replace(
          /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
          'const transport = { connect: async () => {}, disconnect: async () => {}, send: async () => {}, invoke: async () => ({}) };'
        );
        res.type('application/javascript').send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Madar server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
