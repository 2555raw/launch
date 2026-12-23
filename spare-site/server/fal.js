import { config } from './config.js';

// fal.ai queue API: submit a request, then poll its status URL and read the result URL.
const headers = () => ({ Authorization: `Key ${config.falKey}`, 'Content-Type': 'application/json' });

async function call(url, init = {}) {
  const r = await fetch(url, { ...init, headers: headers(), signal: AbortSignal.timeout(30000) });
  const text = await r.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = { raw: text.slice(0, 300) }; }
  if (!r.ok) {
    const err = new Error(`fal ${r.status}`);
    err.status = r.status;
    err.body = body;
    throw err;
  }
  return body;
}

export async function submit(endpoint, input) {
  const b = await call(`${config.falQueueUrl}/${endpoint}`, { method: 'POST', body: JSON.stringify(input) });
  if (!b?.status_url || !b?.response_url) throw new Error('fal: no request id');
  return { statusUrl: b.status_url, responseUrl: b.response_url };
}

// 'IN_QUEUE' | 'IN_PROGRESS' | 'COMPLETED'
export async function status(statusUrl) {
  const b = await call(statusUrl);
  return b?.status || 'IN_QUEUE';
}

export const result = responseUrl => call(responseUrl);
