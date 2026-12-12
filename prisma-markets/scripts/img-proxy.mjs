// A small image proxy for token logos whose hosts refuse to be embedded by other sites (Cross-Origin-
// Resource-Policy) or are slow: GET /api/img/<base64url of the https URL>. Only public https URLs are
// fetched, only images up to 2 MB are passed on, and results are kept in memory.
const MAX = 2 * 1024 * 1024
const cache = new Map()
// Only the logo hosts the site routes here (src/lib/img.ts), so this is not an open proxy.
const ALLOWED = /(^|\.)(ipfs\.io|gmgn\.ai|pinata\.cloud|ipfs\.dweb\.link|nftstorage\.link|arweave\.net|cf-ipfs\.com)$/i
const PRIVATE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[?::1\]?|.*\.internal$|.*\.local$)/i

export async function proxyImage(encoded) {
  let url
  try {
    const s = encoded.replace(/-/g, '+').replace(/_/g, '/')
    let raw = Buffer.from(s, 'base64').toString('utf8')
    if (raw.startsWith('ttps://')) raw = 'h' + raw
    if (raw.startsWith('ipfs://')) raw = `https://ipfs.io/ipfs/${raw.slice(7)}`
    url = new URL(raw)
  } catch {
    return { status: 400 }
  }
  if (url.protocol !== 'https:' || PRIVATE.test(url.hostname) || !ALLOWED.test(url.hostname)) return { status: 400 }
  const key = url.href
  const hit = cache.get(key)
  if (hit) return hit
  try {
    const r = await fetch(key, { redirect: 'follow', signal: AbortSignal.timeout(8000), headers: { accept: 'image/*' } })
    const type = r.headers.get('content-type') ?? ''
    if (!r.ok || !/^image\//.test(type)) return { status: 404 }
    const buf = Buffer.from(await r.arrayBuffer())
    if (buf.length > MAX) return { status: 413 }
    const out = { status: 200, type, body: buf }
    if (cache.size > 400) cache.delete(cache.keys().next().value)
    cache.set(key, out)
    return out
  } catch {
    return { status: 502 }
  }
}
