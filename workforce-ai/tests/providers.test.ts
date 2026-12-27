import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { agentConfigSchema } from '../src/server/agents';
import { EMBEDDING_DIM } from '../src/server/db/schema';
import { ollamaProvider } from '../src/server/engine/providers';
import { ollamaEmbeddings } from '../src/server/knowledge/embeddings';

/**
 * The Ollama adapters are exercised against a small stand-in HTTP server that speaks the same
 * protocol. This proves request shape, streaming and failure handling — it is NOT a test of a real model.
 */
let server: Server;
let baseUrl: string;
const requests: any[] = [];

beforeAll(async () => {
  server = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw || '{}');
    requests.push({ url: req.url, body });
    if (req.url === '/api/chat') {
      res.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
      for (const piece of ['Breakfast ', 'is at ', '7am.']) res.write(`${JSON.stringify({ message: { content: piece }, done: false })}\n`);
      res.end(`${JSON.stringify({ message: { content: '' }, done: true })}\n`);
    } else if (req.url === '/api/embed') {
      const dim = body.model === 'tiny' ? 8 : EMBEDDING_DIM;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ embeddings: body.input.map(() => Array.from({ length: dim }, (_, i) => (i === 0 ? 1 : 0))) }));
    } else {
      res.writeHead(500).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise((resolve) => server.close(resolve)));

const agent = agentConfigSchema.parse({ name: 'Desk', department: 'Ops', description: 'Answers', instructions: 'Be brief' });
const source = { chunkId: 'c', sourceId: 's', title: 'Guide', ordinal: 0, score: 0.6, flagged: false, content: 'Breakfast is at 7am.' };

describe('Ollama adapters (against a protocol stand-in)', () => {
  it('streams a chat reply and sends the fenced system prompt', async () => {
    const deltas: string[] = [];
    const output = await ollamaProvider(baseUrl, 'stub-model').generate(
      { agent, question: 'When is breakfast?', history: [{ role: 'user', content: 'Hi' }], sources: [source] },
      (text) => deltas.push(text),
    );
    expect(output).toEqual({ text: 'Breakfast is at 7am.', mode: 'ollama', grounded: true });
    expect(deltas).toEqual(['Breakfast ', 'is at ', '7am.']);
    const sent = requests.find((r) => r.url === '/api/chat').body;
    expect(sent.model).toBe('stub-model');
    expect(sent.stream).toBe(true);
    expect(sent.messages[0].role).toBe('system');
    expect(sent.messages[0].content).toContain('<source index="1" title="Guide">');
    expect(sent.messages.at(-1)).toEqual({ role: 'user', content: 'When is breakfast?' });
  });

  it('reports the model as unavailable instead of guessing', async () => {
    const output = await ollamaProvider('http://127.0.0.1:9', 'stub-model').generate({ agent, question: 'Hi', history: [], sources: [source] });
    expect(output.mode).toBe('unavailable');
    expect(output.grounded).toBe(false);
    expect(output.text).toMatch(/unavailable/);
  });

  it('returns embeddings and rejects a model with the wrong dimension', async () => {
    const vectors = await ollamaEmbeddings(baseUrl, 'nomic-embed-text').embed(['a', 'b']);
    expect(vectors).toHaveLength(2);
    expect(vectors[0]).toHaveLength(EMBEDDING_DIM);
    await expect(ollamaEmbeddings(baseUrl, 'tiny').embed(['a'])).rejects.toThrow(/returns 8 dimensions/);
  });
});
