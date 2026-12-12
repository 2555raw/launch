// Post-quantum signatures for everything the server publishes. Each /api response and each data file under
// /api/ is signed with ML-DSA-65 (NIST FIPS 204), and the browser verifies the signature before it uses
// the data. The key pair comes from PQ_SEED (32 bytes, hex) so it survives restarts; without it a fresh
// pair is made at boot, which still lets every visitor verify against the key published at /api/pq/key.
import { createHash, randomBytes } from 'node:crypto'
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js'

const ALG = 'ML-DSA-65'
const seedHex = (process.env.PQ_SEED ?? '').trim()
const seed = /^[0-9a-fA-F]{64}$/.test(seedHex) ? Buffer.from(seedHex, 'hex') : randomBytes(32)
const { publicKey, secretKey } = ml_dsa65.keygen(new Uint8Array(seed))
const keyId = createHash('sha256').update(publicKey).digest('hex').slice(0, 16)
if (!/^[0-9a-fA-F]{64}$/.test(seedHex)) console.log(`[pq] no PQ_SEED: using a key made at boot (${keyId})`)

export function pqKey() {
  return { alg: ALG, keyId, publicKey: Buffer.from(publicKey).toString('base64'), fips: 'FIPS 204', since: BOOT }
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
