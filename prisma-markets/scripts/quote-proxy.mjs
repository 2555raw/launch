// Signed transaction previews. The browser asks us for a route instead of asking LI.FI directly; we fetch
// the quote and attach a preview of exactly what the wallet will be asked to sign: chain, contract, value,
// a SHA-256 of the calldata, the token spender, amounts and an expiry. The response body, preview
// included, is signed with ML-DSA-65 by the caller (server.mjs), and the browser checks both the
// signature and that the transaction it is about to send matches the preview byte for byte.
import { createHash } from 'node:crypto'

const LIFI = 'https://li.quest/v1/quote'
const KEY = process.env.LIFI_API_KEY || process.env.VITE_LIFI_API_KEY || ''
const PARAMS = ['fromChain', 'toChain', 'fromToken', 'toToken', 'fromAmount', 'fromAddress', 'toAddress', 'integrator', 'slippage', 'order', 'fee']
// LI.FI's router (the LiFiDiamond), deployed at the same address on most EVM chains.
const ROUTERS = new Set(['0x1231deb6f5749ef6ce6943a275a1d3e7486f4eae', '0x341e94069f53234fe6dabef707ad424830525715'])
const TTL = 120_000

// A small per-IP budget, so the proxy cannot be used to spend our LI.FI allowance.
const hits = new Map()
function allowed(ip) {
  const now = Date.now()
  const h = hits.get(ip)
  if (!h || now - h.t > 60_000) {
    if (hits.size > 5000) hits.clear()
    hits.set(ip, { t: now, n: 1 })
    return true
  }
  return ++h.n <= 40
}

const addr = (s) => /^0x[0-9a-fA-F]{40}$/.test(s) || /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)
function valid(q) {
  for (const k of ['fromChain', 'toChain']) if (!/^\d{1,12}$/.test(q.get(k) ?? '')) return false
  if (!/^\d{1,78}$/.test(q.get('fromAmount') ?? '')) return false
  for (const k of ['fromToken', 'toToken', 'fromAddress']) if (!addr(q.get(k) ?? '')) return false
  if (q.get('toAddress') && !addr(q.get('toAddress'))) return false
  return true
}

export async function signedQuote(search, ip) {
  if (!allowed(ip)) return { status: 429, body: JSON.stringify({ message: 'Too many quote requests, try again in a minute.' }) }
  const inQ = new URLSearchParams(search)
  if (!valid(inQ)) return { status: 400, body: JSON.stringify({ message: 'Invalid quote request.' }) }
  const q = new URLSearchParams()
  for (const k of PARAMS) if (inQ.get(k)) q.set(k, inQ.get(k))
  let r
  try {
    r = await fetch(`${LIFI}?${q}`, { headers: KEY ? { 'x-lifi-api-key': KEY } : {}, signal: AbortSignal.timeout(20_000) })
  } catch {
    return { status: 502, body: JSON.stringify({ message: 'Route provider unreachable.' }) }
  }
  const text = await r.text()
  if (!r.ok) return { status: r.status === 429 ? 503 : r.status, body: text, passthrough: true }
  let quote
  try { quote = JSON.parse(text) } catch { return { status: 502, body: JSON.stringify({ message: 'Bad response from route provider.' }) } }
  const tx = quote.transactionRequest
  const preview = tx
    ? {
        v: 1,
        chainId: Number(tx.chainId),
        to: String(tx.to).toLowerCase(),
        value: BigInt(tx.value ?? '0').toString(),
        dataSha256: createHash('sha256').update(String(tx.data).toLowerCase()).digest('hex'),
        spender: String(quote.estimate?.approvalAddress ?? '').toLowerCase(),
        fromToken: String(quote.action?.fromToken?.address ?? '').toLowerCase(),
        toToken: String(quote.action?.toToken?.address ?? '').toLowerCase(),
        fromAmount: String(quote.action?.fromAmount ?? ''),
        toAmountMin: String(quote.estimate?.toAmountMin ?? ''),
        from: String(quote.action?.fromAddress ?? '').toLowerCase(),
        to_: String(quote.action?.toAddress ?? '').toLowerCase(),
        knownRouter: ROUTERS.has(String(tx.to).toLowerCase()),
        issuedAt: Date.now(),
        expiresAt: Date.now() + TTL,
      }
    : null
  return { status: 200, body: JSON.stringify({ quote, preview }) }
}
