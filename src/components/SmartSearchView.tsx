import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ImagePlus,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { ActiveView, NetworkState } from '../types/network';
import { getDevicePeriodTotalGb } from '../utils/networkLogic';

interface SmartSearchViewProps {
  state: NetworkState;
  onNavigate: (view: ActiveView) => void;
}

interface SearchCorpusItem {
  id: string;
  title: string;
  category: string;
  description: string;
  targetView: ActiveView;
  meta?: string;
}

interface RankedMatch extends SearchCorpusItem {
  similarity: number;
  matchPercent: number;
}

const ROUTER_KNOWLEDGE_ITEMS: SearchCorpusItem[] = [
  {
    id: 'kb-hide-ssid',
    title: 'إخفاء اسم شبكة الواي فاي وتغيير عنوان IP البوابة',
    category: 'دليل الإعدادات',
    description:
      'منع ظهور اسم الشبكة للأجهزة المجاورة والمحيطة، تغيير عنوان الـ IP الداخلي للراوتر، وتحديث كلمة السر.',
    targetView: 'wifi',
  },
  {
    id: 'kb-sleep-schedule',
    title: 'جدولة إيقاف الواي فاي أثناء النوم مع استثناء الكاميرات',
    category: 'دليل الجدولة',
    description:
      'تعطيل البث اللاسلكي خلال ساعات النوم مع إبقاء الأجهزة الموثوقة وكاميرات المراقبة متصلة، أو ضبط نوم مخصص لكل جهاز.',
    targetView: 'schedule',
  },
  {
    id: 'kb-anti-hack',
    title: 'تحصين الشبكة وإغلاق ثغرات التحكم برمز PIN',
    category: 'دليل الأمان',
    description:
      'تفعيل تشفير WPA3، تعطيل WPS والإدارة عن بُعد، قفل الإعدادات وحظر الأجهزة برمز PIN مع قفل تلقائي بعد 3 محاولات خاطئة.',
    targetView: 'security',
  },
  {
    id: 'kb-speed-limit',
    title: 'تقييد سرعة الإنترنت وجدولة النوم المخصص لكل جهاز',
    category: 'دليل الأداء',
    description:
      'تحديد حد أقصى للميجابايت في الثانية (QoS) أو جدول نوم مستقل لأجهزة البث والتلفاز والـ PlayStation.',
    targetView: 'devices',
  },
  {
    id: 'kb-usage-audit',
    title: 'تصدير وطباعة تقارير استهلاك البيانات الأسبوعية والأمنية',
    category: 'دليل التقارير',
    description:
      'مراجعة حجم الجيجابايت المستهلكة يومياً وأسبوعياً لكل جهاز متصل وتصدير ملف نصي أو CSV أو طباعة تقرير أسبوعي.',
    targetView: 'usage',
  },
];

const EXAMPLE_QUERIES = [
  'أجهزة الترفيه والألعاب التي تستهلك بيانات عالية',
  'كيف أمنع أي شخص من تغيير الشبكة أو العبث بها؟',
  'إيقاف الإنترنت ليلاً مع إبقاء الكاميرات والأجهزة الموثوقة',
  'الأجهزة المحظورة أو التنبيهات الأمنية المشبوهة',
];

export function SmartSearchView({ state, onNavigate }: SmartSearchViewProps) {
  const [query, setQuery] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [matches, setMatches] = useState<RankedMatch[] | null>(null);
  const [dimensions, setDimensions] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const corpus = useMemo<SearchCorpusItem[]>(() => {
    const deviceItems: SearchCorpusItem[] = state.devices.map((d) => {
      const week = getDevicePeriodTotalGb(d, 'weekly');
      return {
        id: `device-${d.id}`,
        title: d.name,
        category: d.status === 'blocked' ? 'جهاز محظور' : 'جهاز متصل',
        description: `جهاز من نوع ${d.type} من شركة ${d.vendor} على نطاق ${d.band}، استهلاكه الأسبوعي ${week.totalGb.toFixed(
          1
        )} جيجابايت، الحالة ${d.status === 'blocked' ? 'محظور' : 'متصل'}${
          d.priority ? ' وله أولوية عالية' : ''
        }${d.exemptFromSleep ? ' ومستثنى من النوم' : ''}.`,
        targetView: 'devices',
        meta: `${d.ip} · ${d.mac}`,
      };
    });

    const scheduleItems: SearchCorpusItem[] = state.schedules.map((s) => ({
      id: `schedule-${s.id}`,
      title: s.name,
      category: 'جدول زمني',
      description: `جدول إيقاف تلقائي لبث الواي فاي من ${s.startTime} حتى ${s.endTime} (${
        s.enabled ? 'نشط' : 'معطل'
      }).`,
      targetView: 'schedule',
      meta: `${s.startTime} – ${s.endTime}`,
    }));

    const eventItems: SearchCorpusItem[] = state.securityEvents.slice(0, 8).map((e) => ({
      id: `event-${e.id}`,
      title: e.title,
      category: 'حدث أمني',
      description: e.detail,
      targetView: 'security',
      meta: e.mac ?? e.timestamp,
    }));

    return [...deviceItems, ...scheduleItems, ...eventItems, ...ROUTER_KNOWLEDGE_ITEMS];
  }, [state.devices, state.schedules, state.securityEvents]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('يرجى اختيار ملف صورة صالح (PNG أو JPG أو WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      const base64 = dataUrl.split(',')[1] ?? '';
      setImagePreview(dataUrl);
      setImageBase64(base64);
      setImageMimeType(file.type);
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setImagePreview(null);
    setImageBase64(null);
    setImageMimeType(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const executeSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (!q && !imageBase64) {
      setError('أدخل عبارة للبحث الدلالي أو أرفق صورة جهاز/راوتر للمطابقة.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/smart-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          imageBase64: imageBase64 ?? undefined,
          imageMimeType: imageMimeType ?? undefined,
          items: corpus,
        }),
      });

      const data = (await response.json()) as {
        matches?: RankedMatch[];
        dimensions?: number;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || 'تعذر تنفيذ البحث الذكي.');
      }

      setMatches(data.matches ?? []);
      setDimensions(data.dimensions ?? null);
    } catch (err) {
      setMatches(null);
      setError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء البحث.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void executeSearch();
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>البحث الدلالي ومتعدد الوسائط</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono ltr-inline">gemini-embedding-2</span>
          </div>
          <h1 className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
            البحث الذكي والمطابقة داخل الشبكة
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            ابحث بالمعنى (نصياً أو عبر إرفاق صورة جهاز) للعثور على الأجهزة، الجداول الزمنية، التنبيهات الأمنية، وإرشادات الحماية بترتيب تشابه دلالي
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute inset-y-0 right-3.5 my-auto h-4 w-4 text-slate-400" />
              <label htmlFor="smart-search-input" className="sr-only">
                ابحث دلالياً في الأجهزة والإعدادات والأمان
              </label>
              <input
                id="smart-search-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="مثال: أجهزة الترفيه الأعلى استهلاكاً أو حماية الشبكة من الاختراق..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-10 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                aria-label="إرفاق صورة للمطابقة الدلالية"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ImagePlus className="h-4 w-4" />
                <span>إرفاق صورة</span>
              </button>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>{loading ? 'جارٍ المطابقة...' : 'بحث ذكي'}</span>
              </button>
            </div>
          </div>

          {imagePreview && (
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="flex items-center gap-3">
                <img
                  src={imagePreview}
                  alt="الصورة المرفقة للمطابقة"
                  className="h-10 w-10 rounded object-cover border border-slate-200 dark:border-slate-700"
                />
                <span className="text-xs text-slate-700 dark:text-slate-200">
                  تم إرفاق صورة للمطابقة الدلالية متعددة الوسائط
                </span>
              </div>
              <button
                type="button"
                onClick={clearImage}
                aria-label="إزالة الصورة المرفقة"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-xs text-slate-500 ml-1 dark:text-slate-400">
              استعلامات مقترحة:
            </span>
            {EXAMPLE_QUERIES.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setQuery(sample);
                  void executeSearch(sample);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 transition-colors dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                {sample}
              </button>
            ))}
          </div>
        </form>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 text-red-700 shrink-0 dark:text-red-400" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Results Section */}
      {matches && (
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              نتائج المطابقة الدلالية ({matches.length})
            </h2>
            {dimensions && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                أبعاد التضمين:{' '}
                <span className="font-mono tabular-nums ltr-inline">{dimensions}</span> ·
                ترتيب حسب التشابه الجيبي (Cosine)
              </span>
            )}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {matches.slice(0, 10).map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/70 transition-colors dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-blue-700 dark:text-blue-400">
                      {item.category}
                    </span>
                    {item.meta && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono ltr-inline">{item.meta}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>
                      درجة التطابق:{' '}
                      <span className="font-mono font-semibold text-slate-900 tabular-nums ltr-inline dark:text-slate-100">
                        {item.matchPercent}%
                      </span>
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {item.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate(item.targetView)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0 self-end sm:self-center whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <span>فتح القسم</span>
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
