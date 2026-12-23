import { config, features } from './config.js';
import { publicCatalog } from './catalog.js';
import { TOKENS } from './chain.js';
import { credits } from './db.js';
import * as auth from './auth.js';
import * as jobs from './jobs.js';
import * as deposits from './deposits.js';
import * as zec from './zec.js';

const MAX_BODY = 6 * 1024 * 1024;

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw Object.assign(new Error('too_large'), { code: 'too_large', status: 413 });
    chunks.push(c);
  }
  try { return chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}; }
  catch { throw Object.assign(new Error('bad_json'), { code: 'bad_json', status: 400 }); }
}

// a small fixed-window limiter, per key
const hits = new Map();
function limited(key, max, windowMs) {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || now - h.t > windowMs) { hits.set(key, { t: now, n: 1 }); return false; }
  return ++h.n > max;
}
setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (now - h.t > 600000) hits.delete(k); }, 600000).unref();

const STATUS = {
  insufficient_credits: 402, not_found: 404, unknown_model: 400, empty_prompt: 400, prompt_too_long: 400, need_image: 400,
  image_too_large: 413, too_many_running: 429, provider_unavailable: 503, bad_tx: 400, tx_taken: 409, tx_failed: 400,
  not_a_deposit: 400, below_minimum: 400, chain_unavailable: 503, bad_address: 400, bad_request: 400, bad_message: 400,
  expired: 401, bad_signature: 401, bad_amount: 400, too_many_invoices: 429, price_unavailable: 503, try_again: 503,
};

export async function handle(req, res, url) {
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().replace(/:\d+$/, '');
  const secure = (req.headers['x-forwarded-proto'] || '').startsWith('https');
  const path = url.pathname;
  const method = req.method;

  try {
    if (path === '/api/config' && method === 'GET') {
      return send(res, 200, {
        features: features(),
        treasury: config.treasury || null,
        zecAddress: config.zecAddress || null,
        zecConfirmations: config.zecConfirmations,
        tokens: Object.fromEntries(Object.entries(TOKENS).map(([k, v]) => [k, v.address])),
        figxiToken: config.figxiToken || null,
        holderMin: config.holderMin,
        freePerDay: config.freePerDay,
        minDepositUsd: config.minDepositUsd,
        confirmations: config.confirmations,
        catalog: publicCatalog(),
      });
    }
    if (!features().accounts) return send(res, 503, { error: 'not_configured' });

    // every request that changes something must come from our own page (no cross-site forms)
    if (method !== 'GET' && req.headers['x-figxi'] !== '1') return send(res, 403, { error: 'forbidden' });
    if (limited(`ip:${ip}`, 240, 60000)) return send(res, 429, { error: 'slow_down' });

    if (path === '/api/auth/nonce' && method === 'POST') {
      if (limited(`auth:${ip}`, 20, 60000)) return send(res, 429, { error: 'slow_down' });
      const b = await readJson(req);
      return send(res, 200, await auth.makeNonce(b.address, host));
    }
    if (path === '/api/auth/verify' && method === 'POST') {
      if (limited(`auth:${ip}`, 20, 60000)) return send(res, 429, { error: 'slow_down' });
      const b = await readJson(req);
      const s = await auth.verify(b.address, b.signature, b.message, host);
      return send(res, 200, { address: s.address, credits: Number(await credits(s.address)) }, { 'Set-Cookie': auth.cookieFor(s.token, secure) });
    }
    if (path === '/api/auth/logout' && method === 'POST') {
      await auth.logout(req);
      return send(res, 200, { ok: true }, { 'Set-Cookie': auth.cookieFor(null, secure) });
    }

    const me = await auth.sessionOf(req);
    // signed out is a normal state for /api/me, not an error
    if (!me && path === '/api/me' && method === 'GET') return send(res, 200, { address: null });
    if (!me) return send(res, 401, { error: 'signed_out' });

    if (path === '/api/me' && method === 'GET') {
      return send(res, 200, { address: me, credits: Number(await credits(me)), holder: features().holderPerks ? await jobs.holderStatus(me) : null });
    }
    if (path === '/api/deposits' && method === 'POST') {
      if (!features().deposits) return send(res, 503, { error: 'not_configured' });
      if (limited(`dep:${me}`, 30, 60000)) return send(res, 429, { error: 'slow_down' });
      const b = await readJson(req);
      const r = await deposits.claim(me, b.tx);
      return send(res, r.status === 'pending' ? 202 : 200, { ...r, credits: Number(await credits(me)) });
    }
    if (path === '/api/zec/invoices' && method === 'POST') {
      if (!features().zec) return send(res, 503, { error: 'not_configured' });
      if (limited(`zec:${me}`, 10, 60000)) return send(res, 429, { error: 'slow_down' });
      const b = await readJson(req);
      return send(res, 201, { invoice: await zec.createInvoice(me, b.usd) });
    }
    const zm = /^\/api\/zec\/invoices\/([0-9a-f-]{36})$/.exec(path);
    if (zm && method === 'GET') {
      if (!features().zec) return send(res, 503, { error: 'not_configured' });
      return send(res, 200, { invoice: await zec.getInvoice(me, zm[1]), credits: Number(await credits(me)) });
    }
    if (path === '/api/deposits' && method === 'GET') return send(res, 200, { deposits: await deposits.list(me) });

    if (path === '/api/jobs' && method === 'POST') {
      if (!features().outputs) return send(res, 503, { error: 'not_configured' });
      if (limited(`job:${me}`, 20, 60000)) return send(res, 429, { error: 'slow_down' });
      const b = await readJson(req);
      const j = await jobs.createJob(me, b);
      return send(res, 201, { job: j, credits: Number(await credits(me)) });
    }
    if (path === '/api/jobs' && method === 'GET') return send(res, 200, { jobs: await jobs.listJobs(me) });
    const jm = /^\/api\/jobs\/([0-9a-f-]{36})$/.exec(path);
    if (jm && method === 'GET') {
      const j = await jobs.getJob(me, jm[1]);
      return send(res, 200, { job: j, credits: Number(await credits(me)) });
    }
    return send(res, 404, { error: 'not_found' });
  } catch (e) {
    const code = e.code || e.message;
    const status = e.status || STATUS[code];
    if (!status) console.error('api error', path, e);
    return send(res, status || 500, { error: status ? code : 'server_error' });
  }
}
