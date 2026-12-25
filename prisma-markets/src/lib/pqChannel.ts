// The private channel to our server. Requests that carry anything personal (the wallets you follow for
// alerts, gift claims) are sealed in the browser before they leave it: a secret is encapsulated to the
// server's ML-KEM-768 key (NIST FIPS 203) and combined with an X25519 exchange through HKDF-SHA256 into an
// AES-256-GCM key. The message stays private unless both the lattice and the curve are broken, and the
// reply comes back sealed under the same key.
import { pqKeyInfo } from './pq'

const INFO = new TextEncoder().encode('assetria-pq-channel-v1')
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const cat = (...a: Uint8Array[]) => {
  const out = new Uint8Array(a.reduce((n, x) => n + x.length, 0))
  let o = 0
  for (const x of a) {
    out.set(x, o)
    o += x.length
  }
  return out
}
const buf = (u: Uint8Array) => u.slice().buffer as ArrayBuffer

let stats = { sealed: 0, lastMs: 0 }
export const channelStats = () => stats

export type Envelope = { pq: 1; kem: string; epk: string; iv: string; data: string }

async function seal(obj: unknown) {
  const t0 = performance.now()
  const key = await pqKeyInfo()
  if (!key.kem) throw new Error('server has no post-quantum channel key')
  const [{ ml_kem768 }, { x25519 }] = await Promise.all([import('@noble/post-quantum/ml-kem.js'), import('@noble/curves/ed25519.js')])
  const { cipherText, sharedSecret } = ml_kem768.encapsulate(key.kem.publicKey)
  const eph = crypto.getRandomValues(new Uint8Array(32))
  const epk = x25519.getPublicKey(eph)
  const ssX = x25519.getSharedSecret(eph, key.kem.x25519)
  const ikm = await crypto.subtle.importKey('raw', buf(cat(sharedSecret, ssX)), 'HKDF', false, ['deriveKey'])
  const aes = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: buf(cat(cipherText, epk)), info: INFO }, ikm, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: INFO }, aes, new TextEncoder().encode(JSON.stringify(obj))))
  eph.fill(0)
  stats = { sealed: stats.sealed + 1, lastMs: Math.round((performance.now() - t0) * 10) / 10 }
  const env: Envelope = { pq: 1, kem: b64(cipherText), epk: b64(epk), iv: b64(iv), data: b64(data) }
  return { env, aes }
}

async function open<T>(aes: CryptoKey, reply: { pq?: number; iv?: string; data?: string }): Promise<T> {
  if (reply.pq !== 1 || !reply.iv || !reply.data) return reply as T
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(reply.iv), additionalData: INFO }, aes, unb64(reply.data))
  return JSON.parse(new TextDecoder().decode(plain)) as T
}

// POSTs `body` through the private channel and returns the opened reply, with the HTTP status.
export async function pqPost<T>(url: string, body: unknown): Promise<{ status: number; ok: boolean; data: T }> {
  const { env, aes } = await seal(body)
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(env) })
  const raw = await r.json().catch(() => ({}))
  return { status: r.status, ok: r.ok, data: await open<T>(aes, raw) }
}
