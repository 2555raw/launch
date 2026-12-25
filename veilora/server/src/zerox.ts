// Forwards RAILGUN Cookbook's 0x requests to api.0x.org with the server's key. The cookbook calls
//   {apiBase}/0x/{railgun|public}/api/swap/allowance-holder/{price|quote}?…
// Only those two endpoints, only BNB Smart Chain, and only known parameters pass through.
import type { ServerResponse } from 'node:http';
import { json, type Req } from './http.ts';

const ENDPOINTS = new Set(['swap/allowance-holder/price', 'swap/allowance-holder/quote']);
const PARAMS = new Set(['chainId', 'sellToken', 'buyToken', 'sellAmount', 'buyAmount', 'taker', 'txOrigin', 'slippageBps', 'excludedSources', 'recipient']);
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

export function validateZeroX(path: string, params: URLSearchParams): { endpoint: string; query: URLSearchParams } | string {
  const m = /^\/api\/0x\/(railgun|public)\/api\/(.+)$/.exec(path);
  if (!m || !ENDPOINTS.has(m[2])) return 'unknown 0x endpoint';
  const q = new URLSearchParams();
  for (const [k, v] of params) {
    if (!PARAMS.has(k)) return `parameter not allowed: ${k}`;
    q.set(k, v);
  }
  if (q.get('chainId') !== '56') return 'only BNB Smart Chain (56) is supported';
  for (const k of ['sellToken', 'buyToken', 'taker']) if (q.has(k) && !ADDRESS.test(q.get(k)!)) return `bad ${k}`;
  if (!/^\d{1,78}$/.test(q.get('sellAmount') ?? '')) return 'bad sellAmount';
  return { endpoint: m[2], query: q };
}

export async function proxyZeroX(req: Req, res: ServerResponse, url: URL, apiKey: string, fetchImpl: typeof fetch = fetch) {
  if (!apiKey) return json(res, 503, { error: '0x API key is not configured on this server' });
  const v = validateZeroX(url.pathname, url.searchParams);
  if (typeof v === 'string') return json(res, 400, { error: v });
  const upstream = await fetchImpl(`https://api.0x.org/${v.endpoint}?${v.query}`, {
    headers: { '0x-api-key': apiKey, '0x-version': 'v2', accept: 'application/json' },
    signal: AbortSignal.timeout(15_000),
  });
  const body = await upstream.text();
  res.writeHead(upstream.status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(body);
}
