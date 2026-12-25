// Serves the static site. No dependencies; gzip for text files.
import http from 'node:http'
import { readFileSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

const ROOT = resolve('.')
const PORT = Number(process.env.PORT ?? 8080)
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' }
const ALLOWED = /^\/(index\.html|styles\.css|app\.js|art\.js|i18n\.js|assets\/[\w.-]+)$/
const cache = new Map()

http.createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  if (path === '/api/health') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"ok":true}') }
  if (path === '/') path = '/index.html'
  if (!ALLOWED.test(path)) path = '/index.html'
  const file = normalize(join(ROOT, path))
  try {
    if (!file.startsWith(ROOT) || !statSync(file).isFile()) throw 0
    const ext = extname(file)
    let entry = cache.get(file)
    if (!entry) { const raw = readFileSync(file); entry = { raw, gz: gzipSync(raw) }; cache.set(file, entry) }
    const gzip = /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')
    const body = gzip ? entry.gz : entry.raw
    res.writeHead(200, {
      'content-type': TYPES[ext] ?? 'application/octet-stream',
      'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
      'x-content-type-options': 'nosniff',
      ...(gzip ? { 'content-encoding': 'gzip', vary: 'accept-encoding' } : {}),
      'content-length': body.length
    })
    res.end(req.method === 'HEAD' ? undefined : body)
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found')
  }
}).listen(PORT, () => console.log('hollow on :' + PORT))
