'use strict';
/* Serves this folder, plus /api/news (news.js), /api/market (market.js), /api/planes (planes.js), /api/tv (tv.js) and /api/wire: Wikipedia's Current events pages, fetched once and shared by every visitor. */
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), news = require('./news.js'), market = require('./market.js'), planes = require('./planes.js'), tv = require('./tv.js');
const ROOT = __dirname, PORT = process.env.PORT || 8080, TTL = 5 * 60e3;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
let wire = null, tried = 0, busy = null;
async function load() {
  tried = Date.now();
  const titles = [...Array(14)].map((_, i) => { const d = new Date(Date.now() - i * 864e5); return `Portal:Current events/${d.getUTCFullYear()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`; }).join('|');
  const r = await fetch('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', format: 'json', formatversion: '2', titles }), { headers: { 'user-agent': 'LiveStrikeNewsMap/1.0 (one request every 5 minutes)' }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('Wikipedia answered ' + r.status); const j = await r.json(); if (!j.query?.pages?.some(p => p.revisions)) throw new Error('no pages'); wire = { at: Date.now(), body: Buffer.from(JSON.stringify(j)) };
}
const cache = new Map();
function send(req, res, type, body, age, key) {
  const head = { 'content-type': type, 'cache-control': age ? `public, max-age=${age}` : 'no-cache', 'x-content-type-options': 'nosniff', vary: 'accept-encoding' };
  if (/gzip/.test(req.headers['accept-encoding'] || '') && !/png/.test(type)) { let z = key && cache.get(key); if (!z) { z = zlib.gzipSync(body); if (key) cache.set(key, z); } body = z; head['content-encoding'] = 'gzip'; }
  res.writeHead(200, head); res.end(req.method === 'HEAD' ? undefined : body);
}
http.createServer(async (req, res) => {
  const fail = (c, t) => { res.writeHead(c, { 'content-type': 'text/plain; charset=utf-8' }); res.end(t); };
  if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405, 'Method not allowed');
  let rel; try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return fail(400, 'Bad request'); }
  const live = { '/api/news': news, '/api/market': market, '/api/planes': planes, '/api/tv': tv }[rel];
  if (live) { const b = await live().catch(() => null); return b ? send(req, res, TYPES['.json'], b, 15) : fail(503, 'No live data'); }
  if (rel === '/api/wire') {
    if ((!wire || Date.now() - wire.at > TTL) && Date.now() - tried > 30e3) { busy ??= load().catch(e => console.error('wire:', e.message)).finally(() => { busy = null; }); }
    if (busy) await busy;
    // Copies older than six hours are not "live" any more.
    return wire && Date.now() - wire.at < 216e5 ? send(req, res, TYPES['.json'], wire.body, 60) : fail(503, 'No live data');
  }
  if (rel.endsWith('/')) rel += 'index.html'; const file = path.join(ROOT, path.normalize(rel)), ext = path.extname(file);
  if (!file.startsWith(ROOT + path.sep) || !TYPES[ext] || /\/\.|\0/.test(rel)) return fail(404, 'Not found');
  fs.readFile(file, (err, body) => err ? fail(404, 'Not found') : send(req, res, TYPES[ext], body, /vendor|flags/.test(rel) ? 604800 : ext === '.html' ? 0 : 300, file));
}).listen(PORT, () => { console.log('LIVESTRIKE on :' + PORT); news(); market(); });
