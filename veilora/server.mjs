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
import { randomBytes } from 'node:crypto'
import { ml_dsa65, slh_dsa_sha2_128s, sha3_256 } from './pq.mjs'

// The UMD build fills `exports` when it sees one; this package is ESM, so hand it one.
const E = {}
new Function('exports', 'module', readFileSync(new URL('./assets/ethers.umd.min.js', import.meta.url), 'utf8'))(E, { exports: E })
const ethers = E.ethers || E

const ROOT = resolve('.')
const PORT = Number(process.env.PORT ?? 8080)
const DATA = resolve(process.env.DATA_DIR || './data')
mkdirSync(join(DATA, 'img'), { recursive: true })

/* ---------------- chain ---------------- */
// RPC_URL (one or more, comma separated) replaces the public nodes, e.g. with a paid one
const RPCS = process.env.RPC_URL ? process.env.RPC_URL.split(',').map(x => x.trim()).filter(Boolean) : ['https://bsc-dataseed.binance.org', 'https://bsc-rpc.publicnode.com', 'https://bsc-dataseed1.defibit.io']
const ROUTER = '0x10ED43C718714eb63d5aA57B78B54704E256024E'
const FACTORY = '0xcA143Ce32Fe78f1f7019d7d551a6402fC5350c73'
const WBNB = '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c'
const USDT = '0x55d398326f99059fF775485246999027B3197955'
function multiRpc(urls, chainId) {
  // One provider over several RPCs: each request tries them in turn, starting
  // with the last one that answered. Unlike FallbackProvider it never stays
  // broken after every RPC failed once.
  class MultiRpc extends ethers.JsonRpcProvider {
    constructor() { super(urls[0], chainId, { staticNetwork: true }); this._i = 0; }
    async _send(payload) {
      let last;
      for (let k = 0; k < urls.length; k++) {
        const i = (this._i + k) % urls.length;
        try {
          const req = new ethers.FetchRequest(urls[i]);
          req.body = JSON.stringify(payload); req.setHeader('content-type', 'application/json'); req.timeout = 10000;
          const res = await req.send(); res.assertOk();
          const out = res.bodyJson;
          this._i = i;
          return Array.isArray(out) ? out : [out];
        } catch (e) { last = e; }
      }
      throw last;
    }
  }
  return new MultiRpc();
}
const provider = multiRpc(RPCS, 56)
const router = new ethers.Contract(ROUTER, ['function getAmountsOut(uint256,address[]) view returns (uint256[])'], provider)
const factory = new ethers.Contract(FACTORY, ['function getPair(address,address) view returns (address)'], provider)
const PAIR_ABI = ['function getReserves() view returns (uint112,uint112,uint32)', 'function token0() view returns (address)']
const ERC20_ABI = ['function name() view returns (string)', 'function symbol() view returns (string)', 'function totalSupply() view returns (uint256)']
const SWAP_TOPIC = ethers.id('Swap(address,uint256,uint256,uint256,uint256,address)')
const TRANSFER_TOPIC = ethers.id('Transfer(address,address,uint256)')
const DEAD = '0x000000000000000000000000000000000000dead'
const ZERO = '0x0000000000000000000000000000000000000000'
const BLOCK_MS = 750 // BNB Chain block time, only used to guess old block numbers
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
// trades, minute candles and holder balances per token, kept apart from stats
let detail = load('detail.json', {})
const det = a => (detail[a] ??= { trades: [], mins: {}, bal: {} })

/* ---------------- poller ---------------- */
const hourNow = () => Math.floor(Date.now() / 3600000)
function bucket(addr) {
  const t = stats.tokens[addr] ??= { price: 0, hours: {} }
  const h = hourNow()
  t.hours[h] ??= { o: t.price, c: t.price, v: 0 }
  return t.hours[h]
}
// Reads Swap logs (pairs) and Transfer logs (tokens) for [from, to] and records
// volume, trades, minute candles and balances. `only` limits it to some tokens.
async function scan(from, to, only, countVolume) {
  const list = only || launches
  if (!list.length || from > to) return
  const byPair = new Map(list.map(l => [l.pair.toLowerCase(), l]))
  const byTok = new Map(list.map(l => [l.address.toLowerCase(), l]))
  while (from <= to) {
    const end = Math.min(from + 499, to)
    const logs = await provider.getLogs({ address: [...byPair.keys(), ...byTok.keys()], topics: [[SWAP_TOPIC, TRANSFER_TOPIC]], fromBlock: from, toBlock: end })
    let t0 = 0, t1 = 0
    if (logs.length) {
      const [b0, b1] = await Promise.all([provider.getBlock(from), provider.getBlock(end)])
      t0 = b0.timestamp * 1000; t1 = b1.timestamp * 1000
    }
    const when = n => end === from ? t1 : Math.round(t0 + (t1 - t0) * (n - from) / (end - from))
    for (const lg of logs) {
      const a = lg.address.toLowerCase()
      if (lg.topics[0] === TRANSFER_TOPIC) {
        const l = byTok.get(a); if (!l) continue
        const d = det(l.address), v = BigInt(lg.data)
        const f = '0x' + lg.topics[1].slice(26), r = '0x' + lg.topics[2].slice(26)
        if (f !== ZERO) d.bal[f] = (BigInt(d.bal[f] || 0) - v).toString()
        d.bal[r] = (BigInt(d.bal[r] || 0) + v).toString()
        if (d.bal[f] === '0') delete d.bal[f]
        continue
      }
      const l = byPair.get(a); if (!l || l.wbnbIs0 == null) continue
      const [a0i, a1i, a0o, a1o] = coder.decode(['uint256', 'uint256', 'uint256', 'uint256'], lg.data)
      const [bi, ti, bo, to_] = l.wbnbIs0 ? [a0i, a1i, a0o, a1o] : [a1i, a0i, a1o, a0o]
      const buy = bi > 0n
      const bnb = Number(ethers.formatEther(buy ? bi : bo)), tok = Number(ethers.formatEther(buy ? to_ : ti))
      if (countVolume) bucket(l.address).v += bnb
      if (!bnb || !tok) continue
      const ts = when(lg.blockNumber), price = bnb / tok, d = det(l.address)
      d.trades.unshift({ ts, buy, bnb, tok, price, tx: lg.transactionHash, who: buy ? '0x' + lg.topics[2].slice(26) : null })
      if (d.trades.length > 150) d.trades.length = 150
      const m = Math.floor(ts / 60000), c = d.mins[m]
      if (!c) d.mins[m] = [price, price, price, price, bnb]
      else { c[1] = Math.max(c[1], price); c[2] = Math.min(c[2], price); c[3] = price; c[4] += bnb }
    }
    from = end + 1
  }
}
// New listings: read their history from roughly the launch time up to where
// the shared scan already is, so holders and trades start complete.
async function backfill(upto) {
  for (const l of launches.filter(x => !x.filled)) {
    try {
      let start = l.block ? l.block - 20 : upto - Math.ceil((Date.now() - l.createdAt) / BLOCK_MS) - 400
      if (upto - start > 300000) start = upto - 300000
      if (start < 0) start = 0
      detail[l.address] = { trades: [], mins: {}, bal: {} }
      await scan(start, upto, [l], false)
      // the trades scan runs oldest first, so put newest first again
      detail[l.address].trades.sort((a, b) => b.ts - a.ts)
      l.filled = true
    } catch (e) { console.error('backfill', l.address, e.shortMessage || e.message) }
  }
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
    // volume, trades, candles and holders from logs, never more than ~3000 blocks per poll
    if (launches.length) {
      const latest = await provider.getBlockNumber()
      if (!stats.lastBlock) stats.lastBlock = Math.max(0, latest - 50)
      await backfill(stats.lastBlock)
      let from = stats.lastBlock ? stats.lastBlock + 1 : latest - 50
      if (latest - from > 3000) from = latest - 3000
      if (from < 0) from = 0
      await scan(from, latest, null, true)
      stats.lastBlock = latest
    }
    // keep 26 hours
    const cut = hourNow() - 26
    for (const t of Object.values(stats.tokens)) for (const h of Object.keys(t.hours)) if (Number(h) < cut) delete t.hours[h]
    const week = Math.floor(Date.now() / 60000) - 7 * 1440
    for (const d of Object.values(detail)) for (const m of Object.keys(d.mins)) if (Number(m) < week) delete d.mins[m]
    save('stats.json', stats)
    save('detail.json', detail)
    save('launches.json', launches)
  } catch (e) {
    console.error('poll', e.shortMessage || e.message)
  } finally { polling = false }
}
setInterval(poll, 60000)
setTimeout(poll, 2000)

function holders(l) {
  const d = detail[l.address]; if (!d) return { count: 0, top: [] }
  const pair = l.pair.toLowerCase(), supply = Number(l.supply) || 1
  const all = Object.entries(d.bal).filter(([a, v]) => v !== '0' && a !== ZERO && !v.startsWith('-'))
  const top = all.map(([a, v]) => ({ a, amt: Number(ethers.formatEther(v)) })).sort((x, y) => y.amt - x.amt).slice(0, 25)
    .map(h => ({ ...h, pct: h.amt / supply * 100, tag: h.a === pair ? 'pool' : h.a === DEAD ? 'burn' : null }))
  return { count: all.filter(([a]) => a !== pair && a !== DEAD).length, top }
}
function pub(l) {
  return { desc: l.desc || '', x: l.x || '', tg: l.tg || '', web: l.web || '', cat: l.cat || 'meme' }
}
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
        address: l.address, name: l.name, symbol: l.symbol, supply: l.supply, pair: l.pair, createdAt: l.createdAt, ...pub(l),
        holders: holders(l).count, trades24: (detail[l.address]?.trades || []).filter(x => x.ts > Date.now() - 864e5).length,
        image: l.image ? `/api/img/${l.address}` : null,
        priceBnb: t.price, priceUsd: t.price * bnbUsd, mcapUsd: t.price * supply * bnbUsd,
        liqUsd: (t.liqBnb || 0) * bnbUsd * 2,
        change24: first ? (t.price / first - 1) * 100 : 0,
        vol24Usd: vol * bnbUsd, bars, pq: !!sigs[l.address]
      }
    })
  }
}

const lpCache = new Map()
async function lpBurned(l) {
  const c = lpCache.get(l.address)
  if (c && Date.now() - c.t < 300000) return c.v
  try {
    const p = new ethers.Contract(l.pair, ['function totalSupply() view returns (uint256)', 'function balanceOf(address) view returns (uint256)'], provider)
    const [tot, dead, zero] = await Promise.all([p.totalSupply(), p.balanceOf(DEAD), p.balanceOf(ZERO)])
    const v = tot > 0n ? Number((dead + zero) * 10000n / tot) / 100 : 0
    lpCache.set(l.address, { t: Date.now(), v }); return v
  } catch { return c ? c.v : null }
}
async function token(addr) {
  const v = view().launches.find(x => x.address.toLowerCase() === addr.toLowerCase())
  if (!v) return null
  const l = launches.find(x => x.address === v.address), d = detail[l.address] || { trades: [], mins: {} }
  const mins = Object.entries(d.mins).map(([m, c]) => [Number(m), ...c]).sort((a, b) => a[0] - b[0])
  return { ...v, bnbUsd: stats.bnbUsd || 0, lpBurned: await lpBurned(l), holderList: holders(l), trades: d.trades.slice(0, 100), mins, filled: !!l.filled, pq: sigs[l.address] || null }
}

/* ---------------- post-quantum attestation ---------------- */
// Each listed launch's public facts are signed with two NIST post-quantum
// schemes: ML-DSA-65 (FIPS 204) and SLH-DSA-SHA2-128s (FIPS 205). Browsers check
// both signatures themselves and compare the record with BNB Chain. Nothing
// about the creator is in it. The key seeds live in DATA_DIR/pq-key.json.
const hex = b => Buffer.from(b).toString('hex')
const unhex = h => new Uint8Array(Buffer.from(h, 'hex'))
const CODE_HASH = ethers.keccak256('0x' + EXPECTED)
const PQ = (() => {
  let k = load('pq-key.json', null)
  if (!k) { k = { mldsa: hex(randomBytes(32)), slh: hex(randomBytes(48)), createdAt: Date.now() }; writeFileSync(join(DATA, 'pq-key.json'), JSON.stringify(k), { mode: 0o600 }) }
  const a = ml_dsa65.keygen(unhex(k.mldsa)), b = slh_dsa_sha2_128s.keygen(unhex(k.slh))
  const fp = hex(sha3_256(new Uint8Array([...a.publicKey, ...b.publicKey]))).slice(0, 16)
  return { a, b, fp, pub: { v: 1, fp, mldsa: hex(a.publicKey), slh: hex(b.publicKey), codeHash: CODE_HASH, immutables: RUNTIME.immutables, since: k.createdAt } }
})()
const sigs = load('pq-sigs.json', {})
const pqMsg = l => ['Hollow launch attestation v1', 'chain: 56', 'token: ' + l.address.toLowerCase(), 'pair: ' + l.pair.toLowerCase(),
  'code: ' + CODE_HASH, 'supply: ' + ethers.parseEther(String(l.supply)).toString(), 'listed: ' + l.createdAt, 'key: ' + PQ.fp].join('\n')
function pqSign(l) {
  const msg = pqMsg(l)
  if (sigs[l.address]?.msg === msg) return
  const d = sha3_256(new TextEncoder().encode(msg))
  sigs[l.address] = { msg, digest: hex(d), mldsa: hex(ml_dsa65.sign(d, PQ.a.secretKey)), slh: hex(slh_dsa_sha2_128s.sign(d, PQ.b.secretKey)), signedAt: Date.now() }
  save('pq-sigs.json', sigs)
}
// sign older listings one at a time so the server stays responsive
;(async () => { for (const l of launches) { try { pqSign(l) } catch (e) { console.log('pq sign', l.address, e.message) } await new Promise(r => setImmediate(r)) } })()

/* ---------------- listing ---------------- */
const CATS = ['meme', 'ai', 'animal', 'community', 'game', 'other']
const hits = new Map()
function limited(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 3600000)
  list.push(now); hits.set(ip, list)
  return list.length > 30
}
// One listing per address at a time, so two requests for the same token can't both add it.
const listing = new Map()
function list(body) {
  let address
  try { address = ethers.getAddress(String(body.address || '').toLowerCase()) } catch { return Promise.reject(new Error('Bad address')) }
  if (!listing.has(address)) listing.set(address, listOne(address, body).finally(() => listing.delete(address)))
  return listing.get(address)
}
async function listOne(address, body) {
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
  const url = (v, hosts) => {
    try { const u = new URL(String(v || '').trim()); if (u.protocol !== 'https:' || (hosts && !hosts.includes(u.hostname.replace(/^www\./, '')))) return ''; return u.href.slice(0, 200) } catch { return '' }
  }
  const handle = (v, hosts) => {
    const s = String(v || '').trim(); if (!s) return ''
    const m = s.match(/^@?([A-Za-z0-9_]{1,32})$/); if (m) return `https://${hosts[0]}/${m[1]}`
    return url(s, hosts)
  }
  let block = null
  try { block = await provider.getBlockNumber() } catch {}
  const l = { address, name: String(name).slice(0, 60), symbol: String(symbol).slice(0, 20), supply: ethers.formatEther(total).replace(/\.0$/, ''), pair, createdAt: Date.now(), image,
    desc: String(body.desc || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 280),
    cat: CATS.includes(body.cat) ? body.cat : 'meme',
    x: handle(body.x, ['x.com', 'twitter.com']), tg: handle(body.tg, ['t.me', 'telegram.me']), web: url(body.web), block: block ? block - 2400 : null }
  launches.unshift(l)
  save('launches.json', launches)
  try { pqSign(l) } catch (e) { console.log('pq sign', e.message) }
  poll()
  return l
}

/* ---------------- http ---------------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.tgz': 'application/gzip' }
const ALLOWED = /^\/(index\.html|styles\.css|app\.js|art\.js|i18n\.js|docs\.js|assets\/[\w.-]+|dl\/quanta-key\.tgz)$/
const cache = new Map()
function json(res, status, v) {
  const b = JSON.stringify(v)
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-length': Buffer.byteLength(b) })
  res.end(b)
}

// What the page may load or talk to. Keys live in this browser, so no outside
// scripts, no framing, and connections only to the RPC nodes and token list.
const CSP = ["default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com", "img-src 'self' data: blob: https://tokens.pancakeswap.finance",
  "connect-src 'self' https://bsc-dataseed.binance.org https://bsc-rpc.publicnode.com https://bsc-dataseed1.defibit.io https://bsc-testnet-rpc.publicnode.com https://data-seed-prebsc-1-s1.bnbchain.org https://tokens.pancakeswap.finance https://four.meme",
  "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'"].join('; ')
const SEC = { 'content-security-policy': CSP, 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff', 'permissions-policy': 'camera=(), microphone=(), geolocation=()' }
// Behind Railway's proxy the last X-Forwarded-For entry is the one it added; earlier ones come from the client.
const clientIp = req => process.env.TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean).pop() || req.socket.remoteAddress : req.socket.remoteAddress
setInterval(() => { const now = Date.now(); for (const [ip, l] of hits) if (!l.some(t => now - t < 3600000)) hits.delete(ip) }, 600000).unref()

http.createServer((req, res) => {
  let path0
  try { path0 = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch { res.writeHead(400, { 'content-type': 'text/plain' }); return res.end('Bad request') }
  if (path0 === '/api/health') return json(res, 200, { ok: true })
  if (path0 === '/api/launches' && req.method === 'GET') return json(res, 200, view())
  if (path0 === '/api/pq') return json(res, 200, PQ.pub)
  const tm = path0.match(/^\/api\/token\/(0x[0-9a-fA-F]{40})$/)
  if (tm) { token(tm[1]).then(v => v ? json(res, 200, v) : json(res, 404, { error: 'Not listed' }), e => json(res, 500, { error: String(e.message) })); return }
  if (path0 === '/api/launches' && req.method === 'POST') {
    const ip = clientIp(req)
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
      ...SEC,
      ...(gzip ? { 'content-encoding': 'gzip', vary: 'accept-encoding' } : {}),
      'content-length': body.length
    })
    res.end(req.method === 'HEAD' ? undefined : body)
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found')
  }
}).listen(PORT, () => console.log('hollow on :' + PORT + ', data in ' + DATA))
