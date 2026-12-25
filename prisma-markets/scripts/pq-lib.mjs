// Post-quantum signatures for everything the server publishes. Each /api response and each data file under
// /api/ is signed with ML-DSA-65 (NIST FIPS 204), and the browser verifies the signature before it uses
// the data. The key pair comes from a 32-byte seed so it survives restarts: PQ_SEED (hex) if set, else a
// seed the server makes once and keeps on its persistent volume (readable only by the server process, it
// never leaves the machine), else a fresh one at boot, which still lets every visitor verify against the
// key published at /api/pq/key.
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js'
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js'
import { x25519 } from '@noble/curves/ed25519.js'

const ALG = 'ML-DSA-65'
const seedHex = (process.env.PQ_SEED ?? '').trim()
let seedFrom = 'PQ_SEED'
function storedSeed() {
  const dir = process.env.RAILWAY_VOLUME_MOUNT_PATH || process.env.PQ_SEED_DIR
  if (!dir) return null
  try {
    const file = join(dir, '.assetria', 'pq-seed')
    if (existsSync(file)) {
      const hex = readFileSync(file, 'utf8').trim()
      if (/^[0-9a-f]{64}$/.test(hex)) return Buffer.from(hex, 'hex')
    }
    const fresh = randomBytes(32)
    mkdirSync(join(dir, '.assetria'), { recursive: true, mode: 0o700 })
    writeFileSync(file, fresh.toString('hex'), { mode: 0o600, flag: 'wx' })
    return fresh
  } catch (e) {
    console.log(`[pq] could not use the volume for the seed: ${e.message}`)
    return null
  }
}
const seed = /^[0-9a-fA-F]{64}$/.test(seedHex) ? Buffer.from(seedHex, 'hex') : (seedFrom = 'volume', storedSeed()) ?? ((seedFrom = 'boot'), randomBytes(32))
const { publicKey, secretKey } = ml_dsa65.keygen(new Uint8Array(seed))
const keyId = createHash('sha256').update(publicKey).digest('hex').slice(0, 16)
// Encryption keys for the private channel, derived from the same seed with their own labels.
const sub = (label, n) => new Uint8Array(hkdfSync('sha256', seed, Buffer.alloc(0), `assetria-pq/${label}`, n))
const kem = ml_kem768.keygen(sub('ml-kem-768', 64))
const xSecret = sub('x25519', 32)
const xPublic = x25519.getPublicKey(xSecret)
console.log(seedFrom === 'boot' ? `[pq] no PQ_SEED and no volume: using a key made at boot (${keyId})` : `[pq] key ${keyId} from ${seedFrom}`)

export function pqKey() {
  return { alg: ALG, keyId, publicKey: Buffer.from(publicKey).toString('base64'), fips: 'FIPS 204', since: BOOT, kem: { alg: 'ML-KEM-768 + X25519', fips: 'FIPS 203', publicKey: Buffer.from(kem.publicKey).toString('base64'), x25519: Buffer.from(xPublic).toString('base64') } }
}
const BOOT = new Date().toISOString()

// Signatures are cached by the body's hash: data files and cached API reads are signed once.
const cache = new Map()
export function pqSign(body) {
  const buf = typeof body === 'string' ? Buffer.from(body) : body
  const h = createHash('sha256').update(buf).digest('hex')
  let sig = cache.get(h)
  if (!sig) {
    sig = Buffer.from(ml_dsa65.sign(new Uint8Array(buf), secretKey)).toString('base64')
    if (cache.size > 2000) cache.clear()
    cache.set(h, sig)
  }
  return { 'x-pq-alg': ALG, 'x-pq-key': keyId, 'x-pq-sig': sig, 'access-control-expose-headers': 'x-pq-alg, x-pq-key, x-pq-sig' }
}

// The private channel. The browser encapsulates a secret to our ML-KEM-768 key and runs X25519 with an
// ephemeral key; both secrets go through HKDF-SHA256 into an AES-256-GCM key, so the message stays private
// unless both the lattice and the curve are broken. The reply is sealed under the same key.
const INFO = 'assetria-pq-channel-v1'
const b = (s) => Buffer.from(String(s ?? ''), 'base64')
export function pqOpen(env) {
  if (!env || env.pq !== 1) return null
  try {
    const ct = new Uint8Array(b(env.kem))
    const epk = new Uint8Array(b(env.epk))
    if (ct.length !== 1088 || epk.length !== 32) return null
    const ssK = ml_kem768.decapsulate(ct, kem.secretKey)
    const ssX = x25519.getSharedSecret(xSecret, epk)
    const key = Buffer.from(hkdfSync('sha256', Buffer.concat([Buffer.from(ssK), Buffer.from(ssX)]), Buffer.concat([Buffer.from(ct), Buffer.from(epk)]), INFO, 32))
    const iv = b(env.iv)
    const data = b(env.data)
    const d = createDecipheriv('aes-256-gcm', key, iv)
    d.setAAD(Buffer.from(INFO))
    d.setAuthTag(data.subarray(data.length - 16))
    const plain = Buffer.concat([d.update(data.subarray(0, data.length - 16)), d.final()])
    const seal = (obj) => {
      const iv2 = randomBytes(12)
      const c = createCipheriv('aes-256-gcm', key, iv2)
      c.setAAD(Buffer.from(INFO))
      const out = Buffer.concat([c.update(JSON.stringify(obj)), c.final(), c.getAuthTag()])
      return { pq: 1, iv: iv2.toString('base64'), data: out.toString('base64') }
    }
    return { body: JSON.parse(plain.toString('utf8')), seal }
  } catch {
    return null
  }
}
