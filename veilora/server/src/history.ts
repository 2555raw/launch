// Public transaction history for one address, from Etherscan API v2 (which serves BscScan, chains 56
// and 97, with one key). Only `txlist` for a given address: the key cannot be used for anything else.
import type { ServerResponse } from 'node:http';
import { json, type Req } from './http.ts';

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const cache = new Map<string, { at: number; body: unknown }>();
const TTL = 15_000;

export async function history(_req: Req, res: ServerResponse, url: URL, apiKey: string, fetchImpl: typeof fetch = fetch) {
  if (!apiKey) return json(res, 200, { configured: false });
  const chainId = url.searchParams.get('chainId');
  const address = url.searchParams.get('address') ?? '';
  const page = Math.max(1, Math.min(20, Number(url.searchParams.get('page') ?? 1) || 1));
  if (chainId !== '56' && chainId !== '97') return json(res, 400, { error: 'chainId must be 56 or 97' });
  if (!ADDRESS.test(address)) return json(res, 400, { error: 'bad address' });
  const k = `${chainId}:${address.toLowerCase()}:${page}`;
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < TTL) return json(res, 200, hit.body);
  const q = new URLSearchParams({ chainid: chainId, module: 'account', action: 'txlist', address, page: String(page), offset: '25', sort: 'desc', apikey: apiKey });
  const r = await fetchImpl(`https://api.etherscan.io/v2/api?${q}`, { signal: AbortSignal.timeout(15_000) });
  const data = (await r.json()) as { status: string; message: string; result: unknown };
  // "No transactions found" comes back as status 0 with an empty list: that is not an error.
  const list = Array.isArray(data.result) ? data.result : [];
  if (data.status !== '1' && !/no transactions/i.test(data.message)) return json(res, 502, { configured: true, error: String(typeof data.result === 'string' ? data.result : data.message) });
  const body = {
    configured: true,
    result: list.map((t: Record<string, string>) => ({ hash: t.hash, timeStamp: t.timeStamp, from: t.from, to: t.to, value: t.value, isError: t.isError, functionName: t.functionName })),
  };
  cache.set(k, { at: Date.now(), body });
  if (cache.size > 2000) cache.clear();
  return json(res, 200, body);
}
