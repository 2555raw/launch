// Figxi: serves the site and its API from one process.
// Without DATABASE_URL the API only answers /api/config (every feature off) and the page stays a demo.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { config, features } from './server/config.js';
import { handle } from './server/api.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
// only these may be served as files: the page and its assets, never the server code or package files
const PUBLIC = new Set(['/index.html', '/app.js', '/live.js', '/styles.css']);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webp': 'image/webp', '.json': 'application/json',
};
const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

async function versioned(html) {
  const tags = [...html.matchAll(/(?:src|href)="((?:assets\/)?[\w.-]+\.(?:js|css))"/g)].map(m => m[1]);
  for (const f of new Set(tags)) {
    try {
      const h = createHash('sha1').update(await readFile(join(ROOT, f))).digest('hex').slice(0, 10);
      html = html.split(`="${f}"`).join(`="${f}?v=${h}"`);
    } catch {}
  }
  return html;
}

async function serveFile(req, res, pathname) {
  let p = pathname === '/' ? '/index.html' : pathname;
  p = normalize(p).replace(/\\/g, '/');
  if (!PUBLIC.has(p) && !/^\/assets\/[\w.-]+$/.test(p)) return false;
  const file = join(ROOT, p);
  try {
    const s = await stat(file);
    if (!s.isFile()) return false;
    let body = await readFile(file);
    // the page names each script and stylesheet with a hash of its contents, so a deploy is seen at once
    if (p === '/index.html') body = Buffer.from(await versioned(body.toString('utf8')));
    const etag = '"' + createHash('sha1').update(body).digest('base64url').slice(0, 20) + '"';
    const headers = {
      'Content-Type': TYPES[extname(file)] || 'application/octet-stream',
      // the browser asks again every time; an unchanged file costs a 304 and no download
      'Cache-Control': 'no-cache',
      ETag: etag,
      ...SECURITY,
    };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); res.end(); return true; }
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
    return true;
  } catch {
    return false;
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://local');
  if (url.pathname.startsWith('/api/')) return handle(req, res, url);
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  if (await serveFile(req, res, url.pathname)) return;
  // unknown paths get the page, so links like /token still land somewhere useful
  if (!extname(url.pathname) && (await serveFile(req, res, '/'))) return;
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', ...SECURITY });
  res.end('Not found');
});

async function start() {
  if (config.databaseUrl) {
    const { migrate } = await import('./server/db.js');
    const { startSweeper } = await import('./server/jobs.js');
    const { migrateZec, startZecWatcher } = await import('./server/zec.js');
    await migrate();
    await migrateZec();
    startSweeper();
    if (config.zecAddress) startZecWatcher();
  }
  server.listen(config.port, () => console.log(`figxi on :${config.port}`, JSON.stringify(features())));
}
start().catch(e => { console.error(e); process.exit(1); });

// on redeploy Railway sends SIGTERM: stop taking new connections, finish the ones in flight, then exit
process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 10000).unref();
});
