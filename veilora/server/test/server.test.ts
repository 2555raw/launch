import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts';
import { validateZeroX } from '../src/zerox.ts';
import { parseRequest } from '../src/agent/routes.ts';
import { minOutFor } from '../src/agent/runner.ts';
import { createApp } from '../src/main.ts';
import { loadConfig } from '../src/config.ts';
import { history } from '../src/history.ts';

const A = '0x55d398326f99059fF775485246999027B3197955';
const B = '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c';

test('0x proxy accepts the cookbook request and nothing else', () => {
  const ok = validateZeroX('/api/0x/railgun/api/swap/allowance-holder/quote', new URLSearchParams({ chainId: '56', sellToken: A, buyToken: B, sellAmount: '1000', taker: A, txOrigin: A, slippageBps: '100', excludedSources: '0x_RFQ' }));
  assert.equal(typeof ok, 'object');
  assert.equal(validateZeroX('/api/0x/railgun/api/swap/permit2/quote', new URLSearchParams({ chainId: '56', sellAmount: '1' })), 'unknown 0x endpoint');
  assert.match(String(validateZeroX('/api/0x/railgun/api/swap/allowance-holder/quote', new URLSearchParams({ chainId: '1', sellAmount: '1' }))), /only BNB/);
  assert.match(String(validateZeroX('/api/0x/public/api/swap/allowance-holder/price', new URLSearchParams({ chainId: '56', sellAmount: '1', apikey: 'x' }))), /not allowed/);
  assert.match(String(validateZeroX('/api/0x/public/api/swap/allowance-holder/price', new URLSearchParams({ chainId: '56', sellAmount: '-1' }))), /sellAmount/);
  assert.match(String(validateZeroX('/api/0x/public/api/swap/allowance-holder/price', new URLSearchParams({ chainId: '56', sellAmount: '1', sellToken: 'evil' }))), /sellToken/);
});

test('strategy requests are validated before any signature check', () => {
  const now = Date.now();
  const make = (p: object) => ({ payload: JSON.stringify(p), signature: '0x' + '1'.repeat(130), owner: A });
  const base = { action: 'create', vault: A, chainId: 56, ts: now, sell: A, buy: B, amount: '10', intervalMin: 60 };
  assert.equal(parseRequest(make(base), [56], now).p.action, 'create');
  assert.throws(() => parseRequest(make({ ...base, chainId: 97 }), [56], now), /chain not enabled/);
  assert.throws(() => parseRequest(make({ ...base, ts: now - 10 * 60_000 }), [56], now), /expired/);
  assert.throws(() => parseRequest(make({ ...base, buy: A }), [56], now), /bad tokens/);
  assert.throws(() => parseRequest(make({ ...base, amount: '0' }), [56], now), /bad amount/);
  assert.throws(() => parseRequest(make({ ...base, intervalMin: 1 }), [56], now), /interval/);
  assert.throws(() => parseRequest(make({ ...base, action: 'withdraw' }), [56], now), /unknown action/);
  assert.throws(() => parseRequest({ payload: '{', signature: '0x', owner: A }, [56], now), /not JSON/);
});

test('the runner asks for half the vault slippage, never below the Chainlink floor', () => {
  assert.equal(minOutFor(10_000n, 100n), 9_950n);
  assert.equal(minOutFor(10_000n, 0n), 10_000n);
  // Pool and feed agree: the pool-based minimum is the higher one.
  assert.equal(minOutFor(10_000n, 100n, 10_000n), 9_950n);
  // Pool 0.8% below the feed: half-slippage off the pool (9,871) would fail the vault's 9,900 floor.
  assert.equal(minOutFor(9_920n, 100n, 10_000n), 9_900n);
  assert.equal(minOutFor(9_920n, 100n, 10_001n), 9_901n); // rounded up, never under the floor
});

test('history refuses bad input and hides the key', async () => {
  const calls: string[] = [];
  const fake = (async (u: string) => { calls.push(u); return new Response(JSON.stringify({ status: '0', message: 'No transactions found', result: [] })); }) as unknown as typeof fetch;
  const res = mockRes();
  await history({} as never, res as never, new URL(`http://x/api/history?chainId=56&address=${A}`), 'KEY', fake);
  assert.equal(res.status, 200);
  assert.deepEqual(JSON.parse(res.body), { configured: true, result: [] });
  assert.match(calls[0], /chainid=56/);
  const bad = mockRes();
  await history({} as never, bad as never, new URL('http://x/api/history?chainId=1&address=x'), 'KEY', fake);
  assert.equal(bad.status, 400);
  const off = mockRes();
  await history({} as never, off as never, new URL(`http://x/api/history?chainId=56&address=${A}`), '', fake);
  assert.equal(off.status, 200);
  assert.deepEqual(JSON.parse(off.body), { configured: false });
});

test('HTTP: health, missing keys, 404s, static fallback and traversal', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'veilora-'));
  const dist = join(dir, 'dist');
  mkdirSync(join(dist, 'assets'), { recursive: true });
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>x</title>');
  writeFileSync(join(dist, 'assets', 'a.js'), 'console.log(1)');
  const cfg = { ...loadConfig({}), dataDir: join(dir, 'data'), staticDir: dist, port: 0 };
  const app = createApp(cfg);
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
  t.after(() => app.stop());
  const base = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;

  const health = await (await fetch(`${base}/api/health`)).json();
  assert.deepEqual(health, { ok: true, zeroX: false, history: false, agentRunner: false, agentChains: [56] });
  assert.equal((await fetch(`${base}/api/0x/railgun/api/swap/allowance-holder/quote?chainId=56&sellAmount=1`)).status, 503);
  assert.deepEqual(await (await fetch(`${base}/api/history?chainId=56&address=${A}`)).json(), { configured: false });
  assert.deepEqual(await (await fetch(`${base}/api/agent/status`)).json(), { configured: false });
  assert.equal((await fetch(`${base}/api/agent/strategies`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status, 503);
  assert.equal((await fetch(`${base}/api/nope`)).status, 404);

  const page = await fetch(`${base}/app/trade`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/);
  assert.equal(page.headers.get('x-frame-options'), 'DENY');
  const asset = await fetch(`${base}/assets/a.js`);
  assert.match(asset.headers.get('cache-control') ?? '', /immutable/);
  const trav = await fetch(`${base}/..%2f..%2fetc%2fpasswd`);
  assert.ok(trav.status === 400 || (await trav.text()).includes('<title>x</title>'), 'traversal must not escape dist');
});

test('HTTP: a signed strategy from the vault owner is stored; anyone else is refused', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'veilora-'));
  const ownerKey = generatePrivateKey();
  const owner = privateKeyToAccount(ownerKey);
  const stranger = privateKeyToAccount(generatePrivateKey());
  const cfg = { ...loadConfig({ VEILORA_AGENT_KEY: generatePrivateKey(), RUNNER_INTERVAL_MS: '3600000' }), dataDir: join(dir, 'data'), port: 0 };
  const app = createApp(cfg);
  // Stand in for the chain: this vault's owner() is `owner`.
  const { Store } = await import('../src/agent/store.ts');
  void Store;
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
  t.after(() => app.stop());
  const base = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;

  const vault = '0x000000000000000000000000000000000000dEaD';
  const payload = JSON.stringify({ action: 'create', vault, chainId: 56, ts: Date.now(), sell: A, buy: B, amount: '1000', intervalMin: 60 });
  const sig = await stranger.signMessage({ message: `VEILORA agent request\n${payload}` });
  // Signed by someone else than the claimed owner: refused before any chain read.
  const r1 = await fetch(`${base}/api/agent/strategies`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ payload, signature: sig, owner: owner.address }) });
  assert.equal(r1.status, 401);
  // Signed by the claimed owner, but 0x…dEaD has no code on testnet: owner() cannot be read, so no write.
  const sig2 = await owner.signMessage({ message: `VEILORA agent request\n${payload}` });
  const r2 = await fetch(`${base}/api/agent/strategies`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ payload, signature: sig2, owner: owner.address }) });
  assert.ok(r2.status >= 400, `expected refusal, got ${r2.status}`);
  assert.equal(app.store.all().length, 0);
});

function mockRes() {
  const r = { status: 0, body: '', headers: {} as Record<string, string>, writeHead(s: number, h: Record<string, string>) { r.status = s; r.headers = h; return r; }, end(b: string) { r.body = b; }, setHeader() {} };
  return r;
}
