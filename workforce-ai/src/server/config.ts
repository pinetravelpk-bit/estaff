/** Runtime configuration, read lazily so tests and scripts can set process.env first. */
export const config = {
  get databaseUrl() {
    return process.env.DATABASE_URL ?? 'postgres://workforce:workforce@127.0.0.1:5432/workforce_dev';
  },
  get appUrl() {
    return (process.env.APP_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  },
  get queueMode(): 'inline' | 'bullmq' {
    return process.env.QUEUE_MODE === 'bullmq' ? 'bullmq' : 'inline';
  },
  get redisUrl() {
    return process.env.REDIS_URL ?? 'redis://127.0.0.1:6379';
  },
  get aiProvider(): 'offline' | 'ollama' {
    return process.env.AI_PROVIDER === 'ollama' && process.env.OLLAMA_MODEL ? 'ollama' : 'offline';
  },
  get ollamaUrl() {
    return process.env.OLLAMA_URL ?? 'http://127.0.0.1:11434';
  },
  get ollamaModel() {
    return process.env.OLLAMA_MODEL ?? '';
  },
  get embeddingsProvider(): 'offline' | 'ollama' {
    return process.env.EMBEDDINGS_PROVIDER === 'ollama' && process.env.OLLAMA_EMBED_MODEL ? 'ollama' : 'offline';
  },
  get ollamaEmbedModel() {
    return process.env.OLLAMA_EMBED_MODEL ?? '';
  },
  get cookieSecure() {
    return process.env.COOKIE_SECURE === 'true';
  },
  get rateLimitDisabled() {
    return process.env.RATE_LIMIT_DISABLED === 'true';
  },
};
