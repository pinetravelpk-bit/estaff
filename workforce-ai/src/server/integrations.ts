import { config } from './config';

/**
 * Honest catalogue of provider adapters. "active" means it is running in this installation;
 * "available" means the adapter exists but is not configured; "not_built" means it is planned and
 * nothing in this codebase calls that service. Paid services are never activated implicitly.
 */
export type IntegrationStatus = 'active' | 'available' | 'not_built';

export function integrationCatalogue() {
  const ai = config.aiProvider;
  const embeddings = config.embeddingsProvider;
  return [
    { id: 'offline', category: 'AI model', name: 'Offline extractive mode', status: ai === 'offline' ? 'active' : 'available', cost: 'Free', note: 'Quotes matching approved knowledge. Deterministic; not a generative model.' },
    { id: 'ollama', category: 'AI model', name: 'Ollama (local model)', status: ai === 'ollama' ? 'active' : 'available', cost: 'Free software; you pay for the machine/GPU it runs on', note: ai === 'ollama' ? `Using model "${config.ollamaModel}".` : 'Set AI_PROVIDER=ollama and OLLAMA_MODEL to enable. Not live-tested in this build.' },
    { id: 'hash-embeddings', category: 'Embeddings', name: 'Offline lexical vectors', status: embeddings === 'offline' ? 'active' : 'available', cost: 'Free', note: 'Word-overlap vectors stored in pgvector. Not semantic.' },
    { id: 'ollama-embeddings', category: 'Embeddings', name: 'Ollama embeddings', status: embeddings === 'ollama' ? 'active' : 'available', cost: 'Free software; local compute', note: embeddings === 'ollama' ? `Using model "${config.ollamaEmbedModel}".` : 'Set EMBEDDINGS_PROVIDER=ollama and a 768-dimension OLLAMA_EMBED_MODEL, then re-index sources.' },
    { id: 'commercial-llm', category: 'AI model', name: 'OpenAI / Anthropic / Gemini', status: 'not_built', cost: 'Paid per token', note: 'The provider interface supports adding these; no adapter is included and none is called.' },
    { id: 'widget', category: 'Channel', name: 'Website chat widget', status: 'not_built', cost: 'Free (self-hosted)', note: 'Planned. Today chats run inside the dashboard only.' },
    { id: 'whatsapp', category: 'Channel', name: 'WhatsApp Business', status: 'not_built', cost: 'Paid per conversation (Meta) plus provider fees', note: 'Planned. Requires an official provider account and consent rules.' },
    { id: 'voice', category: 'Channel', name: 'Phone / voice', status: 'not_built', cost: 'Paid per minute (telephony + speech)', note: 'Planned.' },
    { id: 'email', category: 'Channel', name: 'Email sending', status: 'not_built', cost: 'Free tier or paid, by provider', note: 'Planned. Approved drafts are recorded, not sent.' },
    { id: 'calendar', category: 'Calendar', name: 'Google / Outlook calendar', status: 'not_built', cost: 'Free with an existing account', note: 'Planned. Appointments are requests confirmed by a person.' },
    { id: 'payments', category: 'Billing', name: 'Payment processor', status: 'not_built', cost: 'Paid per transaction', note: 'Plans are a no-charge simulation. No money is collected.' },
  ] satisfies Array<{ id: string; category: string; name: string; status: IntegrationStatus; cost: string; note: string }>;
}
