// End-to-end tests: the real server against a real Postgres, a stand-in for fal.ai, and BNB Smart Chain mainnet (read-only).
// Run with TEST_DATABASE_URL set, for example: TEST_DATABASE_URL=postgres://postgres@127.0.0.1:5544/figxi_test npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import pg from 'pg';
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts';

const DB = process.env.TEST_DATABASE_URL;
if (!DB) throw new Error('set TEST_DATABASE_URL');
const PORT = 18080 + Math.floor(Math.random() * 1000);
const BASE = `http://127.0.0.1:${PORT}`;
// real transactions on BNB Smart Chain, used read-only
const USDT_TX = { hash: '0xedf4fb5627d761cd4478978cd932ee7cf17cfd33d6b22bcdec2b47318297b77e', from: '0x5bf0083ea6490454b3f609f3637e1a923b248bfe', to: '0x9a4ccf8388a5974d464e19bfeeb3e91da93dbc1e', usd: 400 };
const BNB_TX = { hash: '0x955528358113561d0f2f5fd36063bb701fe9f023d6001c02c46ac921ab1b3c3e', from: '0x554a8dd77c0aa024e701e53d84103f83fa5bd54a' };

// stand-in for fal.ai's queue: every request completes on the second status check
let fal, falPort, falMode = 'ok';
// what the stand-in Zcash explorer reports for the deposit address
const ZEC_ADDR = 't1gR8KB84vvYGGFRyHPVhm4VAXXXNMfgPgY';
let zecTip = 1000, zecOutputs = [];
const falJobs = new Map();
function startFal() {
  return new Promise(res => {
    fal = http.createServer((req, rsp) => {
      const send = (s, b) => { rsp.writeHead(s, { 'Content-Type': 'application/json' }); rsp.end(JSON.stringify(b)); };
      const u = new URL(req.url, 'http://x');
      if (u.pathname === '/zcash/outputs') {
        assert.equal(u.searchParams.get('q'), `recipient(${ZEC_ADDR})`);
        return send(200, { data: zecOutputs, context: { code: 200, state: zecTip } });
      }
      if (req.headers.authorization !== 'Key test-key') return send(401, { detail: 'bad key' });
      if (req.method === 'POST') {
        if (falMode === 'down') return send(500, { detail: 'down' });
        const id = randomBytes(8).toString('hex');
        falJobs.set(id, { checks: 0, endpoint: u.pathname });
        return send(200, { request_id: id, status_url: `http://127.0.0.1:${falPort}/requests/${id}/status`, response_url: `http://127.0.0.1:${falPort}/requests/${id}` });
      }
      const m = /^\/requests\/(\w+)(\/status)?$/.exec(u.pathname);
      const j = m && falJobs.get(m[1]);
      if (!j) return send(404, { detail: 'no' });
      if (m[2]) return send(200, { status: ++j.checks >= 2 ? 'COMPLETED' : 'IN_PROGRESS' });
      if (falMode === 'nsfw') return send(200, { images: [{ url: 'https://example.com/x.jpg' }], has_nsfw_concepts: [true] });
      if (j.endpoint.includes('speech')) return send(200, { audio: { url: 'https://example.com/a.mp3', content_type: 'audio/mpeg' } });
      return send(200, { images: [{ url: 'https://example.com/i.jpg', content_type: 'image/jpeg' }], has_nsfw_concepts: [false] });
    }).listen(0, () => { falPort = fal.address().port; res(); });
  });
}

let srv, pool;
async function startServer() {
  srv = spawn(process.execPath, ['server.js'], {
    cwd: new URL('../..', import.meta.url).pathname,
    env: { ...process.env, PORT: String(PORT), DATABASE_URL: DB, FAL_KEY: 'test-key', FAL_QUEUE_URL: `http://127.0.0.1:${falPort}`, TREASURY_ADDRESS: USDT_TX.to, DEPOSIT_CONFIRMATIONS: '3',
      ZEC_ADDRESS: ZEC_ADDR, ZEC_EXPLORER_URL: `http://127.0.0.1:${falPort}`, ZEC_SCAN_MS: '1', ZEC_CONFIRMATIONS: '5' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  srv.stderr.on('data', d => (log += d));
  for (let i = 0; i < 100; i++) {
    try { const r = await fetch(`${BASE}/api/config`); if (r.ok) return; } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('server did not start\n' + log);
}

// a tiny cookie-keeping client
function client() {
  let cookie = '';
  return async (path, { method = 'GET', body, headers = {} } = {}) => {
    const r = await fetch(BASE + path, {
      method, headers: { 'Content-Type': 'application/json', 'X-Figxi': '1', ...(cookie && { Cookie: cookie }), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const sc = r.headers.get('set-cookie');
    if (sc) cookie = sc.split(';')[0];
    return { status: r.status, body: await r.json().catch(() => null), setCookie: sc };
  };
}
async function signIn(c, account) {
  const n = await c('/api/auth/nonce', { method: 'POST', body: { address: account.address } });
  assert.equal(n.status, 200);
  const signature = await account.signMessage({ message: n.body.message });
  return c('/api/auth/verify', { method: 'POST', body: { address: account.address, signature, message: n.body.message } });
}
// a signed-in client for an address we hold no key for (for the deposit tests)
async function sessionFor(address) {
  const { getAddress } = await import('viem');
  const a = getAddress(address);
  const token = randomBytes(32).toString('base64url');
  await pool.query('insert into users (address) values ($1) on conflict do nothing', [a]);
  await pool.query("insert into sessions (token_hash, address, expires_at) values ($1, $2, now() + interval '1 day')", [createHash('sha256').update(token).digest('hex'), a]);
  const c = client();
  return (path, o = {}) => c(path, { ...o, headers: { Cookie: `figxi_s=${token}`, ...(o.headers || {}) } });
}
const give = (address, n) => pool.query('update users set credits = credits + $2 where address = $1', [address, n]);
const waitJob = async (c, id) => {
  for (let i = 0; i < 20; i++) { const r = await c(`/api/jobs/${id}`); if (!['queued', 'running'].includes(r.body.job.status)) return r.body; }
  throw new Error('job never finished');
};

before(async () => {
  pool = new pg.Pool({ connectionString: DB });
  await pool.query('drop table if exists zec_payments, zec_invoices, jobs, deposits, ledger, sessions, nonces, users cascade');
  await startFal();
  await startServer();
});
after(async () => { srv?.kill(); fal?.close(); await pool?.end(); });

test('config lists what is switched on, without secrets', async () => {
  const r = await (await fetch(`${BASE}/api/config`)).json();
  assert.deepEqual(r.features, { accounts: true, deposits: true, zec: true, outputs: true, holderPerks: false });
  assert.equal(r.zecAddress, ZEC_ADDR);
  assert.equal(r.treasury, USDT_TX.to);
  assert.ok(r.catalog.length >= 6);
  assert.ok(!JSON.stringify(r).includes('test-key'));
  assert.ok(r.catalog.every(m => !('fal' in m) && !('cost' in m)));
});

test('only the page and its assets are served, never server code', async () => {
  for (const p of ['/', '/index.html', '/app.js', '/styles.css', '/assets/mark.svg']) assert.equal((await fetch(BASE + p)).status, 200, p);
  for (const p of ['/server.js', '/package.json', '/server/config.js', '/node_modules/pg/package.json', '/../server.js', '/.env'])
    assert.notEqual((await fetch(BASE + p)).headers.get('content-type'), 'text/javascript; charset=utf-8', p);
  const t = await (await fetch(BASE + '/server.js')).text();
  assert.ok(!t.includes('createServer'));
});

test('wallet sign-in: good signature in, replay and forged signatures out', async () => {
  const acct = privateKeyToAccount(generatePrivateKey());
  const c = client();
  assert.equal((await c('/api/me')).body.address, null);
  const v = await signIn(c, acct);
  assert.equal(v.status, 200);
  assert.match(v.setCookie, /HttpOnly/);
  assert.equal(v.body.address, acct.address);
  assert.equal((await c('/api/me')).body.credits, 0);

  // the same message cannot be used twice
  const n = await c('/api/auth/nonce', { method: 'POST', body: { address: acct.address } });
  const sig = await acct.signMessage({ message: n.body.message });
  assert.equal((await c('/api/auth/verify', { method: 'POST', body: { address: acct.address, signature: sig, message: n.body.message } })).status, 200);
  assert.equal((await c('/api/auth/verify', { method: 'POST', body: { address: acct.address, signature: sig, message: n.body.message } })).status, 401);

  // someone else's signature does not sign you in as them
  const other = privateKeyToAccount(generatePrivateKey());
  const n2 = await client()('/api/auth/nonce', { method: 'POST', body: { address: acct.address } });
  const forged = await other.signMessage({ message: n2.body.message });
  assert.equal((await client()('/api/auth/verify', { method: 'POST', body: { address: acct.address, signature: forged, message: n2.body.message } })).body.error, 'bad_signature');

  // requests without the page's header are refused
  assert.equal((await c('/api/auth/nonce', { method: 'POST', body: { address: acct.address }, headers: { 'X-Figxi': '' } })).status, 403);

  await c('/api/auth/logout', { method: 'POST' });
  assert.equal((await c('/api/me')).body.address, null);
  assert.equal((await c('/api/jobs')).status, 401);
});

test('outputs: charged once, refused without credits, refunded when they fail', async () => {
  const acct = privateKeyToAccount(generatePrivateKey());
  const c = client();
  await signIn(c, acct);
  assert.equal((await c('/api/jobs', { method: 'POST', body: { model: 'flux-schnell', prompt: 'a gpu' } })).status, 402);

  await give(acct.address, 1);
  const r = await c('/api/jobs', { method: 'POST', body: { model: 'flux-schnell', prompt: 'a gpu on marble' } });
  assert.equal(r.status, 201);
  assert.equal(r.body.credits, 1 - 0.0042);
  const done = await waitJob(c, r.body.job.id);
  assert.equal(done.job.status, 'done');
  assert.equal(done.job.output.url, 'https://example.com/i.jpg');
  assert.equal(done.credits, 1 - 0.0042);

  // voice is billed per started 1,000 characters
  const v = await c('/api/jobs', { method: 'POST', body: { model: 'minimax-speech', prompt: 'x'.repeat(1500) } });
  assert.equal(v.body.job.cost, 0.168);
  assert.equal((await waitJob(c, v.body.job.id)).job.output.url, 'https://example.com/a.mp3');

  // provider down at submit: refunded straight away
  falMode = 'down';
  const before = (await c('/api/me')).body.credits;
  assert.equal((await c('/api/jobs', { method: 'POST', body: { model: 'flux-dev', prompt: 'x' } })).status, 503);
  assert.equal((await c('/api/me')).body.credits, before);

  // blocked by the safety filter: failed and refunded
  falMode = 'nsfw';
  const n = await c('/api/jobs', { method: 'POST', body: { model: 'flux-dev', prompt: 'y' } });
  const nd = await waitJob(c, n.body.job.id);
  assert.equal(nd.job.status, 'failed');
  assert.equal(nd.job.error, 'safety_filter');
  assert.equal(nd.credits, before);
  falMode = 'ok';

  // nobody else can read your jobs
  const stranger = client();
  await signIn(stranger, privateKeyToAccount(generatePrivateKey()));
  assert.equal((await stranger(`/api/jobs/${r.body.job.id}`)).status, 404);

  // bad input
  assert.equal((await c('/api/jobs', { method: 'POST', body: { model: 'nope', prompt: 'x' } })).body.error, 'unknown_model');
  assert.equal((await c('/api/jobs', { method: 'POST', body: { model: 'flux-schnell', prompt: '  ' } })).body.error, 'empty_prompt');
  assert.equal((await c('/api/jobs', { method: 'POST', body: { model: 'trellis' } })).body.error, 'need_image');
});

test('spending races cannot take a balance below zero', async () => {
  const acct = privateKeyToAccount(generatePrivateKey());
  const c = client();
  await signIn(c, acct);
  await give(acct.address, 0.35 * 2); // enough for exactly two WAN videos
  const rs = await Promise.all([1, 2, 3].map(i => c('/api/jobs', { method: 'POST', body: { model: 'wan-video', prompt: 'v' + i } })));
  assert.equal(rs.filter(r => r.status === 201).length, 2);
  assert.equal(rs.filter(r => r.status === 402).length, 1);
  assert.equal((await c('/api/me')).body.credits, 0);
});

test('deposits: a real USDT transfer to the treasury is credited once, to its sender only', async () => {
  const c = await sessionFor(USDT_TX.from);
  const r = await c('/api/deposits', { method: 'POST', body: { tx: USDT_TX.hash } });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.asset, 'USDT');
  assert.equal(r.body.usd, USDT_TX.usd);
  assert.equal(r.body.credits, USDT_TX.usd);
  const again = await c('/api/deposits', { method: 'POST', body: { tx: USDT_TX.hash } });
  assert.equal(again.body.already, true);
  assert.equal(again.body.credits, USDT_TX.usd);

  // the same transaction claimed by another wallet
  const thief = client();
  await signIn(thief, privateKeyToAccount(generatePrivateKey()));
  assert.equal((await thief('/api/deposits', { method: 'POST', body: { tx: USDT_TX.hash } })).body.error, 'tx_taken');
});

test('deposits: transfers that did not go to the treasury are refused', async () => {
  const c = await sessionFor(BNB_TX.from);
  assert.equal((await c('/api/deposits', { method: 'POST', body: { tx: BNB_TX.hash } })).body.error, 'not_a_deposit');
  // claimed by a wallet that did not send it
  const d = await sessionFor('0x000000000000000000000000000000000000dEaD');
  const fresh = await pool.query('select 1 from deposits where tx_hash = $1', [BNB_TX.hash]);
  assert.equal(fresh.rowCount, 0);
  assert.equal((await d('/api/deposits', { method: 'POST', body: { tx: BNB_TX.hash } })).body.error, 'not_a_deposit');
  assert.equal((await d('/api/deposits', { method: 'POST', body: { tx: '0x1234' } })).body.error, 'bad_tx');
});

test('zcash: an invoice is paid by its exact amount, once, after enough confirmations', async () => {
  const acct = privateKeyToAccount(generatePrivateKey());
  const c = client();
  await signIn(c, acct);
  assert.equal((await c('/api/zec/invoices', { method: 'POST', body: { usd: 0.5 } })).body.error, 'bad_amount');
  const a = (await c('/api/zec/invoices', { method: 'POST', body: { usd: 20 } })).body.invoice;
  const b = (await c('/api/zec/invoices', { method: 'POST', body: { usd: 20 } })).body.invoice;
  assert.equal(a.to, ZEC_ADDR);
  assert.notEqual(a.zec, b.zec); // two open invoices never share an amount
  const zat = Math.round(Number(a.zec) * 1e8);
  // the amount matches the live price, rounded up by less than 0.0002 ZEC
  assert.ok(Math.abs(Number(a.zec) - 20 / a.rate) < 0.0002, `${a.zec} vs ${20 / a.rate}`);
  assert.equal(a.uri, `zcash:${ZEC_ADDR}?amount=${a.zec}`);

  const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const out = (value, block, hash, time = now) => ({ block_id: block, transaction_hash: hash, index: 0, value, time, is_from_coinbase: false });
  // a wrong amount and a mined reward do nothing
  zecOutputs = [out(zat + 1, 990, 'aa'.repeat(32)), { ...out(zat, 990, 'ab'.repeat(32)), is_from_coinbase: true }];
  assert.equal((await c(`/api/zec/invoices/${a.id}`)).body.invoice.status, 'open');
  // the right amount, but only 2 confirmations
  zecOutputs = [out(zat, 999, 'bb'.repeat(32))];
  assert.equal((await c(`/api/zec/invoices/${a.id}`)).body.invoice.status, 'open');
  // 5 confirmations: paid and credited
  zecTip = 1003;
  const paid = (await c(`/api/zec/invoices/${a.id}`)).body;
  assert.equal(paid.invoice.status, 'paid');
  assert.equal(paid.invoice.tx, 'bb'.repeat(32));
  assert.equal(paid.credits, 20);
  // seen again: no second credit
  assert.equal((await c(`/api/zec/invoices/${a.id}`)).body.credits, 20);

  // a payment made after the invoice expired is not credited
  const z = Math.round(Number(b.zec) * 1e8);
  await pool.query("update zec_invoices set created_at = now() - interval '3 hours', expires_at = now() - interval '2 hours' where id = $1", [b.id]);
  zecOutputs = [out(z, 990, 'cc'.repeat(32))];
  const late = (await c(`/api/zec/invoices/${b.id}`)).body;
  assert.equal(late.invoice.status, 'expired_waiting');
  assert.equal(late.credits, 20);
  // but one sent before expiry and confirmed later is
  const hourAgo = new Date(Date.now() - 2.5 * 3600e3).toISOString().replace('T', ' ').slice(0, 19);
  zecOutputs = [out(z, 990, 'dd'.repeat(32), hourAgo)];
  assert.equal((await c(`/api/zec/invoices/${b.id}`)).body.credits, 40);

  // nobody else sees your invoice
  const other = client();
  await signIn(other, privateKeyToAccount(generatePrivateKey()));
  assert.equal((await other(`/api/zec/invoices/${a.id}`)).status, 404);
});
