// Hollow server: serves the static site and runs the launchpad registry.
//
// The registry lists tokens launched with Hollow. A token can only be listed if
// its on-chain code is exactly the Hollow token contract (immutables aside) and
// it has a PancakeSwap V2 pool against WBNB, so nothing else can be slipped in.
// A poller reads every pool once a minute for price, and the pools' Swap logs
// for volume, and keeps 24 hourly buckets per token.
//
// Data lives in DATA_DIR (default ./data): launches.json, stats.json, img/.
// No npm dependencies: ethers is the same UMD build the browser uses.
import http from 'node:http'
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync, renameSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

// The UMD build fills `exports` when it sees one; this package is ESM, so hand it one.
const E = {}
new Function('exports', 'module', readFileSync(new URL('./assets/ethers.umd.min.js', import.meta.url), 'utf8'))(E, { exports: E })
const ethers = E.ethers || E

const ROOT = resolve('.')
const PORT = Number(process.env.PORT ?? 8080)
const DATA = resolve(process.env.DATA_DIR || './data')
mkdirSync(join(DATA, 'img'), { recursive: true })

/* ---------------- chain ---------------- */
const RPCS = ['https://bsc-dataseed.binance.org', 'https://bsc-rpc.publicnode.com', 'https://bsc-dataseed1.defibit.io']
const ROUTER = '0x10ED43C718714eb63d5aA57B78B54704E256024E'
const FACTORY = '0xcA143Ce32Fe78f1f7019d7d551a6402fC5350c73'
const WBNB = '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c'
const USDT = '0x55d398326f99059fF775485246999027B3197955'
const provider = new ethers.FallbackProvider(
  RPCS.map((u, i) => ({ provider: new ethers.JsonRpcProvider(u, 56, { staticNetwork: true }), priority: i + 1, weight: 1, stallTimeout: 2500 })),
  56, { quorum: 1 })
const router = new ethers.Contract(ROUTER, ['function getAmountsOut(uint256,address[]) view returns (uint256[])'], provider)
const factory = new ethers.Contract(FACTORY, ['function getPair(address,address) view returns (address)'], provider)
const PAIR_ABI = ['function getReserves() view returns (uint112,uint112,uint32)', 'function token0() view returns (address)']
const ERC20_ABI = ['function name() view returns (string)', 'function symbol() view returns (string)', 'function totalSupply() view returns (uint256)']
const SWAP_TOPIC = ethers.id('Swap(address,uint256,uint256,uint256,uint256,address)')
const coder = ethers.AbiCoder.defaultAbiCoder()

const RUNTIME = JSON.parse(readFileSync('./token-runtime.json', 'utf8'))
function masked(hex) {
  let h = hex.toLowerCase().replace(/^0x/, '')
  for (const r of RUNTIME.immutables) h = h.slice(0, r.start * 2) + '0'.repeat(r.length * 2) + h.slice((r.start + r.length) * 2)
  return h
}
const EXPECTED = masked(RUNTIME.runtime)

/* ---------------- storage ---------------- */
function load(name, d) { try { return JSON.parse(readFileSync(join(DATA, name), 'utf8')) } catch { return d } }
function save(name, v) { const f = join(DATA, name); writeFileSync(f + '.tmp', JSON.stringify(v)); renameSync(f + '.tmp', f) }
let launches = load('launches.json', [])
let stats = load('stats.json', { lastBlock: 0, bnbUsd: 0, tokens: {} })

/* ---------------- poller ---------------- */
const hourNow = () => Math.floor(Date.now() / 3600000)
function bucket(addr) {
  const t = stats.tokens[addr] ??= { price: 0, hours: {} }
  const h = hourNow()
  t.hours[h] ??= { o: t.price, c: t.price, v: 0 }
  return t.hours[h]
}
let polling = false
async function poll() {
  if (polling) return
  polling = true
  try {
    try {
      const o = await router.getAmountsOut(ethers.parseEther('1'), [WBNB, USDT])
      stats.bnbUsd = Number(ethers.formatUnits(o[1], 18))
    } catch {}
    // prices from reserves
    for (const l of launches) {
      try {
        const pair = new ethers.Contract(l.pair, PAIR_ABI, provider)
        if (l.wbnbIs0 == null) l.wbnbIs0 = (await pair.token0()).toLowerCase() === WBNB.toLowerCase()
        const [r0, r1] = await pair.getReserves()
        const [rb, rt] = l.wbnbIs0 ? [r0, r1] : [r1, r0]
        const price = rt > 0n ? Number(ethers.formatEther(rb)) / Number(ethers.formatEther(rt)) : 0
        const t = stats.tokens[l.address] ??= { price, hours: {} }
        t.price = price
        t.liqBnb = Number(ethers.formatEther(rb))
        const b = bucket(l.address)
        if (!b.o) b.o = price
        b.c = price
      } catch {}
    }
    // volume from Swap logs, in chunks, never more than ~3000 blocks per poll
    if (launches.length) {
      const latest = await provider.getBlockNumber()
      let from = stats.lastBlock ? stats.lastBlock + 1 : latest - 50
      if (latest - from > 3000) from = latest - 3000
      const byPair = new Map(launches.map(l => [l.pair.toLowerCase(), l]))
      const pairs = [...byPair.keys()]
      while (from <= latest) {
        const to = Math.min(from + 499, latest)
        const logs = await provider.getLogs({ address: pairs, topics: [SWAP_TOPIC], fromBlock: from, toBlock: to })
        for (const lg of logs) {
          const l = byPair.get(lg.address.toLowerCase()); if (!l || l.wbnbIs0 == null) continue
          const [a0i, a1i, a0o, a1o] = coder.decode(['uint256', 'uint256', 'uint256', 'uint256'], lg.data)
          const bnb = l.wbnbIs0 ? a0i + a0o : a1i + a1o
          bucket(l.address).v += Number(ethers.formatEther(bnb))
        }
        stats.lastBlock = to
        from = to + 1
      }
    }
    // keep 26 hours
    const cut = hourNow() - 26
    for (const t of Object.values(stats.tokens)) for (const h of Object.keys(t.hours)) if (Number(h) < cut) delete t.hours[h]
    save('stats.json', stats)
    save('launches.json', launches)
  } catch (e) {
    console.error('poll', e.shortMessage || e.message)
  } finally { polling = false }
}
setInterval(poll, 60000)
setTimeout(poll, 2000)

function view() {
  const h = hourNow(), bnbUsd = stats.bnbUsd || 0
  return {
    bnbUsd, updated: Date.now(),
    launches: launches.map(l => {
      const t = stats.tokens[l.address] || { price: 0, hours: {} }
      const bars = []
      let vol = 0, first = null
      for (let i = h - 23; i <= h; i++) {
        const b = t.hours[i]
        if (b && first == null && b.o) first = b.o
        bars.push(b ? { v: b.v, up: b.c >= b.o } : { v: 0, up: true })
        if (b) vol += b.v
      }
      const supply = Number(l.supply)
      return {
        address: l.address, name: l.name, symbol: l.symbol, supply: l.supply, pair: l.pair, createdAt: l.createdAt,
        image: l.image ? `/api/img/${l.address}` : null,
        priceBnb: t.price, priceUsd: t.price * bnbUsd, mcapUsd: t.price * supply * bnbUsd,
        liqUsd: (t.liqBnb || 0) * bnbUsd * 2,
        change24: first ? (t.price / first - 1) * 100 : 0,
        vol24Usd: vol * bnbUsd, bars
      }
    })
  }
}

/* ---------------- listing ---------------- */
const hits = new Map()
function limited(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 3600000)
  list.push(now); hits.set(ip, list)
  return list.length > 30
}
async function list(body) {
  const address = ethers.getAddress(String(body.address || '').toLowerCase())
  const existing = launches.find(l => l.address === address)
  if (existing) return existing
  const code = await provider.getCode(address)
  if (masked(code) !== EXPECTED) throw new Error('Not a Hollow token')
  const pair = await factory.getPair(address, WBNB)
  if (pair === ethers.ZeroAddress) throw new Error('No PancakeSwap pool yet')
  const t = new ethers.Contract(address, ERC20_ABI, provider)
  const [name, symbol, total] = await Promise.all([t.name(), t.symbol(), t.totalSupply()])
  let image = false
  const m = typeof body.image === 'string' && body.image.match(/^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/)
  if (m) {
    const buf = Buffer.from(m[2], 'base64')
    if (buf.length <= 300000) { writeFileSync(join(DATA, 'img', address.toLowerCase()), buf); writeFileSync(join(DATA, 'img', address.toLowerCase() + '.type'), 'image/' + m[1]); image = true }
  }
  const l = { address, name: String(name).slice(0, 60), symbol: String(symbol).slice(0, 20), supply: ethers.formatEther(total).replace(/\.0$/, ''), pair, createdAt: Date.now(), image }
  launches.unshift(l)
  save('launches.json', launches)
  poll()
  return l
}

/* ---------------- http ---------------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.tgz': 'application/gzip' }
const ALLOWED = /^\/(index\.html|styles\.css|app\.js|art\.js|i18n\.js|assets\/[\w.-]+|dl\/hollow-key\.tgz)$/
const cache = new Map()
function json(res, status, v) {
  const b = JSON.stringify(v)
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-length': Buffer.byteLength(b) })
  res.end(b)
}

http.createServer((req, res) => {
  const path0 = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  if (path0 === '/api/health') return json(res, 200, { ok: true })
  if (path0 === '/api/launches' && req.method === 'GET') return json(res, 200, view())
  if (path0 === '/api/launches' && req.method === 'POST') {
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim()
    if (limited(ip)) return json(res, 429, { error: 'Too many requests' })
    let size = 0; const chunks = []
    req.on('data', c => { size += c.length; if (size > 450000) req.destroy(); else chunks.push(c) })
    req.on('end', async () => {
      try { json(res, 200, { ok: true, launch: await list(JSON.parse(Buffer.concat(chunks).toString())) }) }
      catch (e) { json(res, 400, { error: e.shortMessage || e.message }) }
    })
    return
  }
  const im = path0.match(/^\/api\/img\/(0x[0-9a-fA-F]{40})$/)
  if (im) {
    const f = join(DATA, 'img', im[1].toLowerCase())
    if (!existsSync(f)) { res.writeHead(404); return res.end() }
    res.writeHead(200, { 'content-type': readFileSync(f + '.type', 'utf8'), 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff' })
    return res.end(readFileSync(f))
  }

  let path = path0 === '/' ? '/index.html' : path0
  if (!ALLOWED.test(path)) path = '/index.html'
  const file = normalize(join(ROOT, path))
  try {
    if (!file.startsWith(ROOT) || !statSync(file).isFile()) throw 0
    const ext = extname(file)
    let entry = cache.get(file)
    if (!entry) { const raw = readFileSync(file); entry = { raw, gz: gzipSync(raw) }; cache.set(file, entry) }
    const gzip = ext !== '.tgz' && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')
    const body = gzip ? entry.gz : entry.raw
    res.writeHead(200, {
      'content-type': TYPES[ext] ?? 'application/octet-stream',
      'cache-control': path.startsWith('/assets/') ? 'public, max-age=3600' : 'no-cache', // html/css/js revalidate, so a deploy never mixes old and new files
      'x-content-type-options': 'nosniff',
      ...(gzip ? { 'content-encoding': 'gzip', vary: 'accept-encoding' } : {}),
      'content-length': body.length
    })
    res.end(req.method === 'HEAD' ? undefined : body)
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found')
  }
}).listen(PORT, () => console.log('hollow on :' + PORT + ', data in ' + DATA))
