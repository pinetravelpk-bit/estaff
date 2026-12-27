import { createHash } from 'node:crypto';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { audit } from '../audit';
import { getDb, schema } from '../db/client';
import { config } from '../config';
import { conflict, notFound } from '../errors';
import { enqueue, registerJobHandler } from '../queue';
import { chunkText } from './chunk';
import { getEmbeddingProvider, toVectorLiteral } from './embeddings';
import { looksLikeInjection, tokenize } from './text';

const { knowledgeSources, knowledgeChunks } = schema;

export const MAX_SOURCE_CHARS = 200_000;
/** Sources not updated for this long are shown with a "review" warning. */
export const STALE_AFTER_DAYS = 90;

const summaryColumns = {
  id: knowledgeSources.id,
  title: knowledgeSources.title,
  kind: knowledgeSources.kind,
  visibility: knowledgeSources.visibility,
  status: knowledgeSources.status,
  version: knowledgeSources.version,
  chunkCount: knowledgeSources.chunkCount,
  flaggedChunks: knowledgeSources.flaggedChunks,
  embeddingModel: knowledgeSources.embeddingModel,
  error: knowledgeSources.error,
  chars: sql<number>`length(${knowledgeSources.content})`,
  createdAt: knowledgeSources.createdAt,
  updatedAt: knowledgeSources.updatedAt,
};

export async function listSources(orgId: string) {
  const rows = await getDb().select(summaryColumns).from(knowledgeSources).where(eq(knowledgeSources.orgId, orgId)).orderBy(desc(knowledgeSources.createdAt));
  return rows.map((row) => ({ ...row, chars: Number(row.chars) }));
}

export async function getSource(orgId: string, sourceId: string) {
  const [row] = await getDb()
    .select()
    .from(knowledgeSources)
    .where(and(eq(knowledgeSources.orgId, orgId), eq(knowledgeSources.id, sourceId)))
    .limit(1);
  if (!row) throw notFound('Knowledge source not found');
  return row;
}

const hash = (content: string) => createHash('sha256').update(content).digest('hex');

export async function createSource(
  orgId: string,
  userId: string,
  input: { title: string; content: string; kind: 'text' | 'file'; visibility: 'internal' | 'public' },
) {
  const contentHash = hash(input.content);
  const [duplicate] = await getDb()
    .select({ title: knowledgeSources.title })
    .from(knowledgeSources)
    .where(and(eq(knowledgeSources.orgId, orgId), eq(knowledgeSources.contentHash, contentHash)))
    .limit(1);
  if (duplicate) throw conflict(`This exact content is already in the knowledge base as "${duplicate.title}".`, 'duplicate_source');

  const [source] = await getDb()
    .insert(knowledgeSources)
    .values({ orgId, title: input.title, content: input.content, kind: input.kind, visibility: input.visibility, contentHash, createdBy: userId })
    .returning();
  await audit(orgId, { type: 'user', userId }, 'knowledge.created', { type: 'knowledge_source', id: source.id, summary: source.title });
  await enqueue('knowledge.ingest', { orgId, sourceId: source.id }, `ingest:${source.id}:v${source.version}`);
  return getSourceSummary(orgId, source.id);
}

export async function updateSource(
  orgId: string,
  userId: string,
  sourceId: string,
  patch: { title?: string; content?: string; visibility?: 'internal' | 'public' },
) {
  const source = await getSource(orgId, sourceId);
  const contentChanged = patch.content !== undefined && hash(patch.content) !== source.contentHash;
  const titleChanged = patch.title !== undefined && patch.title !== source.title;
  const [updated] = await getDb()
    .update(knowledgeSources)
    .set({
      title: patch.title ?? source.title,
      visibility: patch.visibility ?? source.visibility,
      ...(contentChanged ? { content: patch.content!, contentHash: hash(patch.content!), version: source.version + 1, status: 'pending', error: null } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(knowledgeSources.orgId, orgId), eq(knowledgeSources.id, sourceId)))
    .returning();
  await audit(orgId, { type: 'user', userId }, 'knowledge.updated', { type: 'knowledge_source', id: sourceId, summary: updated.title });
  if (contentChanged || titleChanged) {
    await enqueue('knowledge.ingest', { orgId, sourceId }, `ingest:${sourceId}:v${updated.version}:${Date.now()}`);
  }
  return getSourceSummary(orgId, sourceId);
}

export async function reindexSource(orgId: string, userId: string, sourceId: string) {
  const source = await getSource(orgId, sourceId);
  await getDb()
    .update(knowledgeSources)
    .set({ status: 'pending', error: null })
    .where(and(eq(knowledgeSources.orgId, orgId), eq(knowledgeSources.id, sourceId)));
  await audit(orgId, { type: 'user', userId }, 'knowledge.reindexed', { type: 'knowledge_source', id: sourceId, summary: source.title });
  await enqueue('knowledge.ingest', { orgId, sourceId }, `ingest:${sourceId}:v${source.version}:${Date.now()}`);
  return getSourceSummary(orgId, sourceId);
}

export async function deleteSource(orgId: string, userId: string, sourceId: string) {
  const source = await getSource(orgId, sourceId);
  // Chunks (and their embeddings) are removed by the composite foreign key's ON DELETE CASCADE.
  await getDb().delete(knowledgeSources).where(and(eq(knowledgeSources.orgId, orgId), eq(knowledgeSources.id, sourceId)));
  await audit(orgId, { type: 'user', userId }, 'knowledge.deleted', { type: 'knowledge_source', id: sourceId, summary: source.title });
}

async function getSourceSummary(orgId: string, sourceId: string) {
  const [row] = await getDb()
    .select(summaryColumns)
    .from(knowledgeSources)
    .where(and(eq(knowledgeSources.orgId, orgId), eq(knowledgeSources.id, sourceId)))
    .limit(1);
  if (!row) throw notFound('Knowledge source not found');
  return { ...row, chars: Number(row.chars) };
}

/**
 * Ingestion job: chunk → embed → replace the source's chunks in one transaction.
 * Safe to retry: it always rebuilds from the stored content, and it discards its result if the
 * source was edited (version changed) while it was working.
 */
export async function ingestSource(orgId: string, sourceId: string) {
  const db = getDb();
  const [source] = await db
    .update(knowledgeSources)
    .set({ status: 'processing', error: null })
    .where(and(eq(knowledgeSources.orgId, orgId), eq(knowledgeSources.id, sourceId)))
    .returning();
  if (!source) return; // deleted before the job ran

  try {
    const provider = getEmbeddingProvider();
    const chunks = chunkText(source.content).filter((chunk) => tokenize(chunk).length > 0);
    if (!chunks.length) throw new Error('No readable text was found in this source.');
    const vectors: number[][] = [];
    // The title is embedded with each passage so a question that names the document still finds it.
    const inputs = chunks.map((chunk) => `${source.title}\n${chunk}`);
    for (let i = 0; i < inputs.length; i += 32) vectors.push(...(await provider.embed(inputs.slice(i, i + 32))));
    const flags = chunks.map(looksLikeInjection);

    await db.transaction(async (tx) => {
      const [fresh] = await tx
        .select({ version: knowledgeSources.version })
        .from(knowledgeSources)
        .where(and(eq(knowledgeSources.orgId, orgId), eq(knowledgeSources.id, sourceId)))
        .for('update');
      if (!fresh || fresh.version !== source.version) return; // superseded by a newer edit; its own job will index it
      await tx.delete(knowledgeChunks).where(and(eq(knowledgeChunks.orgId, orgId), eq(knowledgeChunks.sourceId, sourceId)));
      await tx.insert(knowledgeChunks).values(
        chunks.map((content, ordinal) => ({
          orgId,
          sourceId,
          sourceVersion: source.version,
          ordinal,
          content,
          flagged: flags[ordinal],
          embeddingModel: provider.id,
          embedding: vectors[ordinal],
        })),
      );
      await tx
        .update(knowledgeSources)
        .set({ status: 'ready', chunkCount: chunks.length, flaggedChunks: flags.filter(Boolean).length, embeddingModel: provider.id, error: null })
        .where(and(eq(knowledgeSources.orgId, orgId), eq(knowledgeSources.id, sourceId)));
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Ingestion failed';
    await db
      .update(knowledgeSources)
      .set({ status: 'failed', error: message.slice(0, 500) })
      .where(and(eq(knowledgeSources.orgId, orgId), eq(knowledgeSources.id, sourceId)));
    throw error;
  }
}

registerJobHandler('knowledge.ingest', async ({ orgId, sourceId }) => {
  try {
    await ingestSource(orgId, sourceId);
  } catch (error) {
    // The failure is already recorded on the source for the user to see. Re-throw so a real queue retries.
    if (config.queueMode === 'bullmq') throw error;
  }
});

export type RetrievedChunk = {
  chunkId: string;
  sourceId: string;
  title: string;
  ordinal: number;
  content: string;
  score: number;
  flagged: boolean;
};

/** Minimum cosine similarity for a passage to count as support for an answer. */
const MIN_SCORE = { lexical: 0.12, semantic: 0.45 };

/**
 * Tenant-scoped retrieval. The organization id is always part of the WHERE clause, the optional
 * scope narrows it to the sources an employee may use, and `publicOnly` restricts a public channel
 * to sources explicitly marked public. Nearest-neighbour search is exact within the tenant.
 */
export async function retrieve(
  orgId: string,
  query: string,
  options: { sourceIds?: string[] | null; publicOnly?: boolean; limit?: number } = {},
): Promise<RetrievedChunk[]> {
  const queryTokens = new Set(tokenize(query));
  if (!queryTokens.size) return [];
  if (options.sourceIds && options.sourceIds.length === 0) return [];
  const provider = getEmbeddingProvider();
  const [vector] = await provider.embed([query]);
  const literal = toVectorLiteral(vector);

  const conditions = [
    eq(knowledgeChunks.orgId, orgId),
    eq(knowledgeChunks.embeddingModel, provider.id),
    eq(knowledgeSources.status, 'ready'),
  ];
  if (options.sourceIds) conditions.push(inArray(knowledgeChunks.sourceId, options.sourceIds));
  // Passages that read like instructions to the model are never used to answer.
  conditions.push(eq(knowledgeChunks.flagged, false));
  if (options.publicOnly) conditions.push(eq(knowledgeSources.visibility, 'public'));

  const distance = sql<number>`${knowledgeChunks.embedding} <=> ${literal}::vector`;
  const rows = await getDb()
    .select({
      chunkId: knowledgeChunks.id,
      sourceId: knowledgeChunks.sourceId,
      title: knowledgeSources.title,
      ordinal: knowledgeChunks.ordinal,
      content: knowledgeChunks.content,
      flagged: knowledgeChunks.flagged,
      distance,
    })
    .from(knowledgeChunks)
    .innerJoin(knowledgeSources, and(eq(knowledgeSources.id, knowledgeChunks.sourceId), eq(knowledgeSources.orgId, knowledgeChunks.orgId)))
    .where(and(...conditions))
    .orderBy(distance)
    .limit(12);

  const minScore = provider.semantic ? MIN_SCORE.semantic : MIN_SCORE.lexical;
  return rows
    .map(({ distance: d, ...row }) => ({ ...row, score: Math.round((1 - Number(d)) * 1000) / 1000 }))
    .filter((row) => {
      if (row.score < minScore) return false;
      // Hash vectors can collide; with the lexical provider also require a real shared word.
      if (!provider.semantic && !tokenize(`${row.title} ${row.content}`).some((token) => queryTokens.has(token))) return false;
      return true;
    })
    .slice(0, options.limit ?? 4);
}
