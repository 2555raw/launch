/* Servidor estático de Raíz (sin dependencias).
 * Railway define PORT. Sirve los archivos de esta carpeta, admite URLs limpias
 * (/tienda → tienda.html), comprime con gzip y devuelve 404.html si no existe. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = __dirname;
const PORT = process.env.PORT || 8080;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.xml': 'application/xml'
};
const COMPRESS = new Set(['.html', '.css', '.js', '.json', '.svg', '.txt', '.xml']);
const PRIVATE = /^\/(server\.js|package\.json|README\.md|PENDIENTES\.md|node_modules)/;

function send(req, res, file, status) {
  fs.readFile(file, (err, body) => {
    if (err) {
      if (status === 404) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('404'); }
      return send(req, res, path.join(ROOT, '404.html'), 404);
    }
    const ext = path.extname(file).toLowerCase();
    const headers = {
      'content-type': TYPES[ext] || 'application/octet-stream',
      'cache-control': ext === '.html' ? 'no-cache' : (/\.(webp|woff2|svg|png|jpg)$/.test(ext) ? 'public, max-age=2592000' : 'public, max-age=3600'),
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'x-frame-options': 'SAMEORIGIN',
      'permissions-policy': 'camera=(), microphone=(), geolocation=()'
    };
    if (COMPRESS.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      headers['content-encoding'] = 'gzip'; headers['vary'] = 'Accept-Encoding';
      body = zlib.gzipSync(body);
    }
    res.writeHead(status || 200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  });
}

http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400); return res.end(); }
  if (PRIVATE.test(rel)) return send(req, res, path.join(ROOT, '404.html'), 404);
  if (rel.endsWith('/')) rel += 'index.html';
  else if (!path.extname(rel)) rel += '.html';
  const file = path.join(ROOT, path.normalize(rel));
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end('Forbidden'); }
  send(req, res, file);
}).listen(PORT, () => console.log(`Raíz en :${PORT}`));
