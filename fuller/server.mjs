// Serves the built site: hashed assets with long cache headers, gzip for text, and index.html for client routes.
import http from 'node:http'
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { gzipSync } from 'node:zlib'
import { chat, chatKey } from './chat.mjs'

const ROOT = resolve(import.meta.dirname, 'dist')
const PORT = Number(process.env.PORT ?? 8080)
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.mp4': 'video/mp4' }
const TEXT = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt', '.webmanifest'])
const HEADERS = {
  'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'strict-origin-when-cross-origin', 'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'cross-origin-opener-policy': 'same-origin-allow-popups', 'content-security-policy': "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
}
const PAGES = {
  '/markets': ['市场', '中国公司的实时价格、走势图，买股票代币或发行配对代币。'],
  '/shares': ['买股票代币', '在 BNB Chain 上用 USDT 买入 Ondo 发行的股票代币，存放在您自己的钱包。'],
  '/launch': ['发行平台', '在 Flap 发行与阿里巴巴、腾讯等中国股票配对的代币，并附带任何人都能验证的抗量子证书。'],
  '/about': ['说明', '先拓的对话、兑换与发行如何运作，以及相关风险。'],
  '/xenetra': ['$XENETRA', '先拓的代币 $XENETRA：合约地址、图表与 Flap 链接。'],
  '/swap': ['兑换', '在 BNB Chain 上兑换 BNB、稳定币和股票代币。'],
  '/bridge': ['跨链', '从以太坊、Arbitrum、Base、Optimism 或 Polygon 跨链到 BNB Chain。'],
  '/send': ['发送', '在 BNB Chain 上向任意地址发送 BNB、稳定币或股票代币。'],
  '/chat': ['私密 AI 对话', '与智能体对话，消息在您的设备上用抗量子加密封存。免费，无需账户。'],
  '/docs': ['文档', '分步说明：如何在先拓上买股票代币、兑换和发行代币。'],
  '/terms': ['使用条款', '使用先拓的条款与风险。'],
  '/quantum': ['量子检测', '粘贴任意钱包地址，查看公钥是否已在链上暴露。只读，不签名。'],
  '/privacy': ['隐私', '先拓没有账户、没有追踪、也没有数据库。'],
}
const gz = new Map()
const page = readFileSync(join(ROOT, 'index.html'), 'utf8')
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

function sendPage(req, res, path) {
  const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '')
  const proto = String(req.headers['x-forwarded-proto'] ?? 'http').startsWith('https') ? 'https' : 'http'
  let html = /^[\w.:-]+$/.test(host) ? page.replaceAll('content="/brand/', () => `content="${proto}://${host}/brand/`) : page
  const hit = PAGES[path]
  if (hit) {
    const title = esc(`Xenetra. ${hit[0]}`), d = esc(hit[1])
    html = html.replace(/<title>[^<]*/, `<title>${title}`).replace(/(property="og:title" content=")[^"]*/, `$1${title}`).replace(/((?:name="description"|property="og:description") content=")[^"]*/g, `$1${d}`)
  }
  const zip = /\bgzip\b/.test(req.headers['accept-encoding'] ?? ''), body = zip ? gzipSync(html) : Buffer.from(html)
  res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-cache', vary: 'accept-encoding', 'content-length': body.length, ...(zip && { 'content-encoding': 'gzip' }) })
  res.end(req.method === 'HEAD' ? undefined : body)
}

http.createServer((req, res) => {
  for (const [k, v] of Object.entries(HEADERS)) res.setHeader(k, v)
  if (String(req.headers['x-forwarded-proto'] ?? '').startsWith('https')) res.setHeader('strict-transport-security', 'max-age=31536000')
  if (req.url === '/api/chat/key' && req.method === 'GET') return chatKey(res)
  if (req.url === '/api/chat' && req.method === 'POST') return void chat(req, res).catch(() => { if (!res.headersSent) res.writeHead(500); res.end() })
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end() }
  let path
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch { res.writeHead(400); return res.end() }
  const file = normalize(join(ROOT, path)), ext = extname(file)
  if (!file.startsWith(ROOT + sep) || path.includes('\0')) { res.writeHead(400); return res.end() }
  if (!ext || path === '/index.html') return sendPage(req, res, path)
  if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found') }
  const head = { 'content-type': TYPES[ext] ?? 'application/octet-stream', 'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600' }
  if (TEXT.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
    if (!gz.has(file)) gz.set(file, gzipSync(readFileSync(file)))
    const body = gz.get(file)
    res.writeHead(200, { ...head, 'content-encoding': 'gzip', vary: 'accept-encoding', 'content-length': body.length })
    return res.end(req.method === 'HEAD' ? undefined : body)
  }
  // Byte ranges, which browsers use for video (Safari will not play one without them).
  const size = statSync(file).size, range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''))
  if (range && (range[1] || range[2])) {
    let start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2])), end = range[1] && range[2] ? Number(range[2]) : size - 1
    end = Math.min(end, size - 1)
    if (start > end || start >= size) { res.writeHead(416, { 'content-range': `bytes */${size}` }); return res.end() }
    res.writeHead(206, { ...head, 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1 })
    return req.method === 'HEAD' ? res.end() : createReadStream(file, { start, end }).pipe(res)
  }
  res.writeHead(200, { ...head, 'accept-ranges': 'bytes', 'content-length': size })
  return req.method === 'HEAD' ? res.end() : createReadStream(file).pipe(res)
}).listen(PORT, () => console.log(`xenetra on :${PORT}`))
