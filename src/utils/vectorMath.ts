export function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (!vecA.length || vecA.length !== vecB.length) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < vecA.length; i++) {
    const a = vecA[i];
    const b = vecB[i];
    dot += a * b;
    magA += a * a;
    magB += b * b;
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  if (denom === 0) return 0;
  return dot / denom;
}

export function rankBySimilarity<T>(
  queryEmbedding: number[],
  candidates: Array<{ item: T; embedding: number[] }>
): Array<{ item: T; score: number }> {
  return candidates
    .map(({ item, embedding }) => ({
      item,
      score: Number(cosineSimilarity(queryEmbedding, embedding).toFixed(4)),
    }))
    .sort((a, b) => b.score - a.score);
}
