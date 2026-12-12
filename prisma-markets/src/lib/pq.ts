// Post-quantum verification of the data the site loads from its own server. Every /api response and data
// file carries an ML-DSA-65 (NIST FIPS 204) signature of its body; this module checks it in the browser
// against the server's published key before the data is used, and keeps a running tally for the UI.
// Data whose signature does not match is rejected. Data with no signature (local development) is used
// and counted as unsigned.
import { useSyncExternalStore } from 'react'
import { pub } from './base'

export type PqState = { alg: string; keyId?: string; verified: number; unsigned: number; failed: number; lastAt?: number; lastUrl?: string; lastMs?: number }

let state: PqState = { alg: 'ML-DSA-65', verified: 0, unsigned: 0, failed: 0 }
const listeners = new Set<() => void>()
const set = (s: Partial<PqState>) => {
  state = { ...state, ...s }
  listeners.forEach((l) => l())
}
export function usePq() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

type Key = { alg: string; keyId: string; publicKey: Uint8Array; since?: string; kem?: { alg: string; publicKey: Uint8Array; x25519: Uint8Array } }
let keyP: Promise<Key> | null = null
const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
function loadKey(fresh = false) {
  if (!keyP || fresh) {
    keyP = fetch(pub('/api/pq/key'), { cache: 'no-cache' })
      .then((r) => r.json())
      .then((k: { alg: string; keyId: string; publicKey: string; since?: string; kem?: { alg: string; publicKey: string; x25519: string } }) => ({ ...k, publicKey: b64(k.publicKey), kem: k.kem && { alg: k.kem.alg, publicKey: b64(k.kem.publicKey), x25519: b64(k.kem.x25519) } }))
    keyP.catch(() => {
      keyP = null
    })
  }
  return keyP
}
export const pqKeyInfo = () => loadKey()

let mlP: Promise<typeof import('@noble/post-quantum/ml-dsa.js')> | null = null
const ml = () => (mlP ??= import('@noble/post-quantum/ml-dsa.js'))

// Reads a response's body, checks its signature, and returns the parsed JSON.
export async function verifiedJson<T>(r: Response, url: string): Promise<T> {
  const body = new Uint8Array(await r.arrayBuffer())
  const sig = r.headers.get('x-pq-sig')
  if (!sig) {
    set({ unsigned: state.unsigned + 1 })
  } else {
    const t0 = performance.now()
    let key = await loadKey()
    // The server may have restarted with a new key: fetch it again once.
    if (r.headers.get('x-pq-key') && r.headers.get('x-pq-key') !== key.keyId) key = await loadKey(true)
    const { ml_dsa65 } = await ml()
    const ok = ml_dsa65.verify(b64(sig), body, key.publicKey)
    if (!ok) {
      set({ failed: state.failed + 1 })
      throw new Error(`${url}: post-quantum signature check failed`)
    }
    set({ verified: state.verified + 1, keyId: key.keyId, lastAt: Date.now(), lastUrl: url, lastMs: Math.round((performance.now() - t0) * 10) / 10 })
  }
  return JSON.parse(new TextDecoder().decode(body)) as T
}
