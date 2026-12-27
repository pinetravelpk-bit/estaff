import { config } from '../config';
import { EMBEDDING_DIM } from '../db/schema';
import { tokenize } from './text';

export interface EmbeddingProvider {
  /** Stored with every chunk; retrieval only compares vectors made by the same model. */
  readonly id: string;
  readonly semantic: boolean;
  embed(texts: string[]): Promise<number[][]>;
}

function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Deterministic, dependency-free "embedding": signed feature hashing of words and word pairs.
 * Cosine similarity between two of these vectors measures shared vocabulary. It is NOT a semantic
 * model — "car" and "vehicle" do not match — but it is free, offline, reproducible in tests and
 * exercises the same pgvector storage and retrieval path a real model uses.
 */
export function hashEmbedding(text: string): number[] {
  const vector = new Array<number>(EMBEDDING_DIM).fill(0);
  const tokens = tokenize(text);
  const counts = new Map<string, number>();
  const add = (feature: string, weight: number) => counts.set(feature, (counts.get(feature) ?? 0) + weight);
  tokens.forEach((token, i) => {
    add(`u:${token}`, 1);
    if (i > 0) add(`b:${tokens[i - 1]}_${token}`, 0.5);
  });
  for (const [feature, count] of counts) {
    const hash = fnv1a(feature);
    const sign = (hash & 0x80000000) === 0 ? 1 : -1;
    vector[hash % EMBEDDING_DIM] += sign * (1 + Math.log(count));
  }
  const norm = Math.hypot(...vector);
  return norm === 0 ? vector : vector.map((value) => value / norm);
}

export const offlineEmbeddings: EmbeddingProvider = {
  id: 'offline-hash-v1',
  semantic: false,
  async embed(texts) {
    return texts.map(hashEmbedding);
  },
};

/** Local Ollama embedding model (for example nomic-embed-text, 768 dimensions). Self-hosted, no API fee. */
export function ollamaEmbeddings(baseUrl: string, model: string): EmbeddingProvider {
  return {
    id: `ollama:${model}`,
    semantic: true,
    async embed(texts) {
      const response = await fetch(new URL('/api/embed', baseUrl), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, input: texts }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!response.ok) throw new Error(`Ollama embeddings request failed (${response.status})`);
      const data = (await response.json()) as { embeddings?: number[][] };
      const vectors = data.embeddings ?? [];
      if (vectors.length !== texts.length) throw new Error('Ollama returned an unexpected number of embeddings');
      for (const vector of vectors) {
        if (vector.length !== EMBEDDING_DIM) {
          throw new Error(
            `Embedding model "${model}" returns ${vector.length} dimensions; this database stores ${EMBEDDING_DIM}. Use a ${EMBEDDING_DIM}-dimension model such as nomic-embed-text.`,
          );
        }
      }
      return vectors;
    },
  };
}

export function getEmbeddingProvider(): EmbeddingProvider {
  return config.embeddingsProvider === 'ollama' ? ollamaEmbeddings(config.ollamaUrl, config.ollamaEmbedModel) : offlineEmbeddings;
}

export const toVectorLiteral = (vector: number[]) => `[${vector.join(',')}]`;
