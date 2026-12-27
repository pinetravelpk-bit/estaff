'use client';

export class ApiClientError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Calls the versioned REST API and returns the `data` payload, or throws with the server's message. */
export async function api<T = unknown>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiClientError(0, 'network', 'Could not reach the server. Check your connection and try again.');
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth') && !path.startsWith('/invitations')) window.location.assign('/login');
    throw new ApiClientError(response.status, payload?.error?.code ?? 'error', payload?.error?.message ?? 'Something went wrong. Please try again.');
  }
  return payload.data as T;
}

export type StreamHandlers = {
  onMeta?: (meta: { conversationId: string; provider: string }) => void;
  onDelta: (text: string) => void;
};

/** Reads a chat reply as Server-Sent Events, calling onDelta for each piece of text. */
export async function streamChat<T>(path: string, body: unknown, handlers: StreamHandlers): Promise<T> {
  const response = await fetch(`/api/v1${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify(body),
    credentials: 'same-origin',
  });
  if (!response.ok || !response.body) {
    const payload = await response.json().catch(() => ({}));
    throw new ApiClientError(response.status, payload?.error?.code ?? 'error', payload?.error?.message ?? 'Something went wrong. Please try again.');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let result: T | undefined;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let boundary: number;
    while ((boundary = buffer.indexOf('\n\n')) >= 0) {
      const block = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      const event = /^event: (.+)$/m.exec(block)?.[1];
      const data = JSON.parse(/^data: (.+)$/m.exec(block)?.[1] ?? '{}');
      if (event === 'meta') handlers.onMeta?.(data);
      else if (event === 'delta') handlers.onDelta(data.text);
      else if (event === 'done') result = data.result as T;
      else if (event === 'error') throw new ApiClientError(409, data.code, data.message);
    }
  }
  if (!result) throw new ApiClientError(0, 'stream', 'The reply was interrupted. Please try again.');
  return result;
}
