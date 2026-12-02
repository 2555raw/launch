/* Serves the Almoner landing page. No dependencies.
 *   PORT   Railway sets it; 8080 otherwise */
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = __dirname;
const PORT = process.env.PORT || 8080;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8'
};
const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.json', '.svg', '.txt', '.webmanifest']);
// Only the page and its images are public, never the server or package files.
const PRIVATE = /^\/(server\.js|package(-lock)?\.json|README\.md|node_modules|tools|keeper|railway\.json)/;

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', ...headers });
  res.end(body);
}
const json = (res, status, obj, extra = {}) => send(res, status, typeof obj === 'string' ? obj : JSON.stringify(obj), { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra });

/* ---------------------------------------------------------------------------------------------
 * Proxies, so the site holds up under traffic:
 *   POST /rpc          Elysium JSON-RPC. Read methods only. Uses ELYSIUM_RPC_URLS (a paid endpoint,
 *                      comma-separated, never sent to the browser) first, then the public nodes.
 *   GET  /api/gt/...   GeckoTerminal for the elysium network, cached. With COINGECKO_API_KEY it uses
 *                      CoinGecko's paid on-chain API instead of the free, rate-limited one.
 * Both are rate-limited per visitor and keep short caches, so a busy day costs few upstream calls.
 * ------------------------------------------------------------------------------------------- */
const RPC_UP = [...(process.env.ELYSIUM_RPC_URLS || '').split(',').map((s) => s.trim()).filter(Boolean),
  'https://rpc.elysium.kinetiq.xyz', 'https://rpc-elysium-mainnet.t.conduit.xyz'];
const RPC_READ = new Set(['eth_chainId', 'net_version', 'eth_blockNumber', 'eth_gasPrice', 'eth_maxPriorityFeePerGas', 'eth_feeHistory',
  'eth_getBalance', 'eth_getCode', 'eth_getTransactionCount', 'eth_call', 'eth_estimateGas', 'eth_getBlockByNumber', 'eth_getBlockByHash',
  'eth_getTransactionByHash', 'eth_getTransactionReceipt', 'eth_getLogs', 'eth_getStorageAt']);
const LIMITED = /rate limit|limit exceeded|too many/i;
const cache = new Map();   // key -> { t, ttl, body }
const cget = (k) => { const c = cache.get(k); return c && Date.now() - c.t < c.ttl ? c.body : null; };
const cset = (k, body, ttl) => { if (cache.size > 2000) cache.delete(cache.keys().next().value); cache.set(k, { t: Date.now(), ttl, body }); };
const stale = (k) => { const c = cache.get(k); return c ? c.body : null; };
// per-visitor budget: a token bucket per IP
const buckets = new Map();
const allow = (ip, rate, burst) => {
  const now = Date.now(), b = buckets.get(ip) || { tok: burst, t: now };
  b.tok = Math.min(burst, b.tok + (now - b.t) / 1000 * rate); b.t = now;
  if (buckets.size > 20000) buckets.clear();
  buckets.set(ip, b); if (b.tok < 1) return false; b.tok -= 1; return true;
};
const ipOf = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const readBody = (req, max) => new Promise((ok, no) => {
  let n = 0; const parts = [];
  req.on('data', (c) => { n += c.length; if (n > max) { no(new Error('too large')); req.destroy(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts).toString('utf8'))); req.on('error', no);
});
const timed = (url, opts, ms) => { const ctl = new AbortController(), k = setTimeout(() => ctl.abort(), ms); return fetch(url, { ...opts, signal: ctl.signal }).finally(() => clearTimeout(k)); };
// cache times by method: the chain id never changes, a block is about a second
const rpcTtl = (m, p) => m === 'eth_chainId' || m === 'net_version' ? 3600e3 : ['eth_blockNumber', 'eth_gasPrice', 'eth_maxPriorityFeePerGas'].includes(m) ? 1000
  : m === 'eth_getBlockByNumber' && p && p[0] === 'latest' ? 1000 : m === 'eth_getTransactionReceipt' || m === 'eth_getBlockByHash' || m === 'eth_getTransactionByHash' ? 2000 : 0;

async function rpc(req, res) {
  if (!allow(ipOf(req), 20, 60)) return json(res, 429, { jsonrpc: '2.0', id: null, error: { code: -32005, message: 'Too many requests, slow down' } });
  let body, msg;
  try { body = await readBody(req, 128 * 1024); msg = JSON.parse(body); } catch (_) { return json(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
  const list = Array.isArray(msg) ? msg : [msg];
  if (!list.length || list.length > 50) return json(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Batch of 1 to 50 requests' } });
  const bad = list.find((r) => !r || typeof r.method !== 'string' || !RPC_READ.has(r.method));
  if (bad) return json(res, 403, { jsonrpc: '2.0', id: bad && bad.id, error: { code: -32601, message: 'Only read methods go through this endpoint; your wallet sends transactions' } });
  const ttl = Math.min(...list.map((r) => rpcTtl(r.method, r.params)));
  const key = ttl ? 'rpc:' + JSON.stringify(list.map((r) => [r.method, r.params])) : null;
  const hit = key && cget(key);
  const ids = list.map((r) => r.id);
  const withIds = (arr) => { const out = arr.map((x, i) => ({ ...x, id: ids[i] })); return Array.isArray(msg) ? out : out[0]; };
  if (hit) return json(res, 200, withIds(hit), { 'x-corody-cache': 'hit' });
  for (const up of RPC_UP) {
    try {
      const r = await timed(up, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(list.map((x, i) => ({ jsonrpc: '2.0', id: i + 1, method: x.method, params: x.params || [] }))) }, 8000);
      if (r.status === 429 || r.status >= 500) continue;
      const j = await r.json(); const arr = (Array.isArray(j) ? j : [j]).sort((a, b) => a.id - b.id);
      if (arr.length !== list.length || arr.some((x) => x.error && LIMITED.test(x.error.message || ''))) continue;
      if (key && !arr.some((x) => x.error)) cset(key, arr, ttl);
      return json(res, 200, withIds(arr));
    } catch (_) { /* next upstream */ }
  }
  json(res, 502, { jsonrpc: '2.0', id: null, error: { code: -32603, message: 'Every Elysium endpoint is busy. Try again in a moment.' } });
}

const GT_OK = /^(tokens\/0x[0-9a-fA-F]{40}(\/info|\/pools)?|pools\/0x[0-9a-fA-F]{40,64}(\/ohlcv\/(minute|hour|day)|\/trades)?|trending_pools|new_pools|pools)$/;
async function gt(req, res, sub, search) {
  if (!allow(ipOf(req), 8, 30)) return json(res, 429, { error: 'Too many requests, slow down' });
  if (!GT_OK.test(sub)) return json(res, 404, { error: 'Not a supported GeckoTerminal path' });
  const key = 'gt:' + sub + search, ttl = /ohlcv/.test(sub) ? 60e3 : /info$/.test(sub) ? 600e3 : 30e3;
  const hit = cget(key); if (hit) return json(res, 200, hit, { 'x-corody-cache': 'hit' });
  const pro = process.env.COINGECKO_API_KEY;
  const url = (pro ? 'https://pro-api.coingecko.com/api/v3/onchain/networks/elysium/' : 'https://api.geckoterminal.com/api/v2/networks/elysium/') + sub + search;
  try {
    const r = await timed(url, { headers: { accept: 'application/json', ...(pro ? { 'x-cg-pro-api-key': pro } : {}) } }, 10000);
    const text = await r.text();
    if (r.ok) { cset(key, text, ttl); return json(res, 200, text); }
    const old = stale(key); if (old) return json(res, 200, old, { 'x-corody-cache': 'stale' });   // busy upstream: the last good answer beats an error
    return json(res, r.status === 429 ? 503 : r.status, text);
  } catch (_) { const old = stale(key); return old ? json(res, 200, old, { 'x-corody-cache': 'stale' }) : json(res, 502, { error: 'GeckoTerminal did not answer' }); }
}

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://coin-images.coingecko.com https://assets.coingecko.com https://assets.geckoterminal.com https://dd.dexscreener.com https://cdn.dexscreener.com",
  "connect-src 'self' https://api.hyperliquid.xyz https://rpc.hyperliquid.xyz https://rpc.elysium.kinetiq.xyz https://rpc-elysium-mainnet.t.conduit.xyz https://aggregator-api.kyberswap.com https://api.geckoterminal.com https://api.dexscreener.com https://elysium.kinetiq.xyz",
  "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"
].join('; ');

const server = http.createServer((req, res) => {
  let url;
  try { url = new URL(req.url, 'http://x'); } catch (_) { url = new URL('http://x/'); }
  if (url.pathname === '/rpc' && req.method === 'POST') return rpc(req, res);
  if (url.pathname.startsWith('/api/gt/') && req.method === 'GET') return gt(req, res, url.pathname.slice(8), url.search);
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
  // the site moved to ysley.xyz: pages on the old domain redirect there (the RPC above keeps answering on both)
  const host = String(req.headers.host || '').toLowerCase().split(':')[0];
  if ((host === 'corody.xyz' || host === 'www.corody.xyz') && url.pathname !== '/healthz') {
    res.writeHead(301, { location: 'https://ysley.xyz' + url.pathname + url.search }); return res.end();
  }
  // a link copied with the sentence's full stop or comma (ysley.xyz/launch.html.) still lands on the page
  const trimmed = url.pathname.replace(/[.,;:!?)\]'"]+$/, '');
  if (trimmed !== url.pathname && /\.html$/.test(trimmed)) { res.writeHead(301, { location: trimmed + url.search }); return res.end(); }
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch (_) { rel = '/'; }
  if (rel === '/healthz') return send(res, 200, '{"ok":true}', { 'content-type': 'application/json' });
  if (rel === '/' || rel.endsWith('/')) rel += 'index.html';
  if (PRIVATE.test(rel) || rel.split('/').some((p) => p.startsWith('.'))) return send(res, 404, 'Not found');

  const file = path.join(ROOT, path.normalize(rel));
  if (!file.startsWith(ROOT + path.sep)) return send(res, 403, 'Forbidden');

  fs.readFile(file, (err, body) => {
    // Unknown page paths fall back to the landing page so shared links never dead-end.
    if (err) {
      if (path.extname(rel)) return send(res, 404, 'Not found');
      return fs.readFile(path.join(ROOT, 'index.html'), (e2, html) => (e2 ? send(res, 404, 'Not found') : reply('.html', html)));
    }
    reply(path.extname(file).toLowerCase(), body);
  });

  function reply(ext, body) {
    const headers = {
      'content-type': TYPES[ext] || 'application/octet-stream',
      'cache-control': ext === '.html' || /\/(sw\.js|manifest\.webmanifest|deployment\.json)$/.test(rel) ? 'no-cache' : 'public, max-age=86400',
      'x-content-type-options': 'nosniff',
      // no other site may frame these pages (clickjacking: tricking a visitor into signing), HTTPS only, minimal referrer
      // the pages may only talk to the services they need: a script injected into the page could not send the
      // Hyperliquid trading key (kept in this browser) anywhere else
      'content-security-policy': ext === '.html' ? CSP : "frame-ancestors 'none'",
      'x-frame-options': 'DENY',
      'strict-transport-security': 'max-age=31536000; includeSubDomains',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()'
    };
    const acc = String(req.headers['accept-encoding'] || '');
    if (COMPRESSIBLE.has(ext) && body.length > 1024 && /\b(br|gzip)\b/.test(acc)) {
      const br = /\bbr\b/.test(acc);
      body = br ? zlib.brotliCompressSync(body) : zlib.gzipSync(body);
      headers['content-encoding'] = br ? 'br' : 'gzip';
      headers.vary = 'Accept-Encoding';
    }
    headers['content-length'] = body.length;
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  }
});

server.listen(PORT, () => console.log(`Almoner on :${PORT}`));

/* The keeper runs beside the site once the contracts are deployed (deployment.json) and KEEPER_KEY is set in the
 * environment. It posts the HYPE price, sells just enough HYPE before each draw and pays the draws. Restarted if it stops. */
let keeper = null;
const startKeeper = () => {
  if (!process.env.KEEPER_KEY || !fs.existsSync(path.join(ROOT, 'deployment.json'))) return;
  const { spawn } = require('child_process');
  keeper = spawn(process.execPath, [path.join(ROOT, 'keeper', 'keeper.js')], {
    env: { ...process.env, CORODY_RPC: process.env.CORODY_RPC || RPC_UP[0], DEPLOYMENT: path.join(ROOT, 'deployment.json') }, stdio: 'inherit' });
  keeper.on('exit', (code) => { keeper = null; console.log(`keeper stopped (${code}); restarting in 30s`); setTimeout(startKeeper, 30000).unref(); });
};
startKeeper();

// Railway stops the old container with SIGTERM on every redeploy: close cleanly so it is not reported as a crash.
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => {
  if (keeper) { keeper.removeAllListeners('exit'); keeper.kill(); }
  server.close(() => process.exit(0));
  if (server.closeIdleConnections) server.closeIdleConnections();
  setTimeout(() => process.exit(0), 3000).unref();
});
