// Strategy API. Every change is a message signed by the vault's owner, checked against the vault's
// on-chain owner, fresh within five minutes, and bound to one vault and chain.
import type { ServerResponse } from 'node:http';
import { getAddress, isAddress, verifyMessage, type PublicClient } from 'viem';
import { HttpError, json, readJson, type Req } from '../http.ts';
import { vaultAbi } from './abi.ts';
import type { Store } from './store.ts';

const MAX_AGE = 5 * 60_000;
const used = new Map<string, number>(); // signatures already accepted, against replay

type Body = { payload: string; signature: `0x${string}`; owner: `0x${string}` };
type Payload = { action: 'create' | 'delete'; vault: string; chainId: number; ts: number; id?: string; sell?: string; buy?: string; amount?: string; intervalMin?: number };

export function parseRequest(raw: unknown, allowedChains: number[], now = Date.now()): { body: Body; p: Payload } {
  const b = raw as Body;
  if (!b || typeof b.payload !== 'string' || typeof b.signature !== 'string' || !isAddress(b.owner ?? '')) throw new HttpError(400, 'payload, signature and owner are required');
  let p: Payload;
  try {
    p = JSON.parse(b.payload) as Payload;
  } catch {
    throw new HttpError(400, 'payload is not JSON');
  }
  if (!allowedChains.includes(p.chainId)) throw new HttpError(400, 'chain not enabled for the agent');
  if (!isAddress(p.vault ?? '')) throw new HttpError(400, 'bad vault');
  if (typeof p.ts !== 'number' || Math.abs(now - p.ts) > MAX_AGE) throw new HttpError(400, 'request expired');
  if (p.action === 'create') {
    if (!isAddress(p.sell ?? '') || !isAddress(p.buy ?? '') || p.sell!.toLowerCase() === p.buy!.toLowerCase()) throw new HttpError(400, 'bad tokens');
    if (!/^\d{1,40}$/.test(p.amount ?? '') || BigInt(p.amount!) === 0n) throw new HttpError(400, 'bad amount');
    if (!Number.isInteger(p.intervalMin) || p.intervalMin! < 5 || p.intervalMin! > 60 * 24 * 30) throw new HttpError(400, 'interval must be 5 minutes to 30 days');
  } else if (p.action === 'delete') {
    if (typeof p.id !== 'string') throw new HttpError(400, 'id required');
  } else throw new HttpError(400, 'unknown action');
  return { body: b, p };
}

export async function postStrategy(req: Req, res: ServerResponse, store: Store, clients: Record<number, PublicClient>, allowedChains: number[]) {
  const { body, p } = parseRequest(await readJson(req), allowedChains);
  if (used.has(body.signature)) throw new HttpError(409, 'request already used');
  const ok = await verifyMessage({ address: body.owner, message: `VEILORA agent request\n${body.payload}`, signature: body.signature });
  if (!ok) throw new HttpError(401, 'signature does not match owner');
  const vault = getAddress(p.vault);
  const owner = await clients[p.chainId].readContract({ address: vault, abi: vaultAbi, functionName: 'owner' });
  if (owner.toLowerCase() !== body.owner.toLowerCase()) throw new HttpError(403, 'signer is not the vault owner');
  used.set(body.signature, Date.now());
  for (const [k, t] of used) if (Date.now() - t > MAX_AGE * 2) used.delete(k);

  if (p.action === 'delete') return json(res, 200, { removed: store.remove(p.id!, vault) });
  const item = store.add({ chainId: p.chainId as 56 | 97, vault, owner: getAddress(body.owner), sell: getAddress(p.sell!), buy: getAddress(p.buy!), amount: p.amount!, intervalMin: p.intervalMin! });
  return json(res, 201, item);
}
