// Xenetra Chat, browser side. Every message is sealed here before it leaves: a one-time hybrid post-quantum key
// exchange with the server (ML-KEM-768 + X25519), then AES-256-GCM. The answer comes back sealed to keys that only this
// page holds, and ends with a receipt the server signed with ML-DSA-65, checked here.
import { ml_kem768_x25519 as XWING } from '@noble/post-quantum/hybrid.js'
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js'

const VERSION = 'xenetra-chat-v1'
export type ServerKey = { v: string; kid: string; kem: string; pk: string; sig: string; sigPk: string; ready: boolean }
export type Msg = { role: 'user' | 'assistant'; content: string }
export type Receipt = { v: string; kid: string; agent: string; model: string; at: string; request: string; answer: string; check?: { model: string; text: string } }
export type Piece = { t: 'text'; d: string } | { t: 'tool'; name: string; input: unknown } | { t: 'check'; d: string } | { t: 'note'; d: string } | { t: 'error'; d: string } | { t: 'done'; receipt: Receipt; sig: string }

const enc = new TextEncoder(), dec = new TextDecoder()
const b64 = (u: Uint8Array) => { let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s) }
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const buf = (u: Uint8Array) => u.slice().buffer as ArrayBuffer

export async function serverKey(): Promise<ServerKey> {
  const r = await fetch('/api/chat/key', { cache: 'no-store' })
  if (!r.ok) throw new Error('key')
  return r.json()
}

export type SealedRun = { pieces: AsyncGenerator<Piece>; verify: (r: Receipt, sig: string, answer: string, check: string) => Promise<boolean> }

export async function send(key: ServerKey, agent: string, messages: Msg[], opts: { model: string; deep: boolean; check: boolean }, signal?: AbortSignal): Promise<SealedRun> {
  const { cipherText, sharedSecret } = XWING.encapsulate(unb64(key.pk))
  const ikm = await crypto.subtle.importKey('raw', buf(sharedSecret), 'HKDF', false, ['deriveBits'])
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: buf(cipherText.subarray(0, 32)), info: enc.encode(VERSION) }, ikm, 512))
  sharedSecret.fill(0)
  const kReq = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt'])
  const kRes = await crypto.subtle.importKey('raw', bits.slice(32), 'AES-GCM', false, ['decrypt'])
  bits.fill(0)
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(`${VERSION}|req|${key.kid}`) }, kReq, enc.encode(JSON.stringify({ agent, messages, ...opts }))))
  const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kid: key.kid, ct: b64(cipherText), iv: b64(iv), data: b64(data) }), signal })
  if (!r.ok || !r.body) { const e = await r.json().catch(() => ({})); throw new Error(e.error ?? `http-${r.status}`) }
  const reader = r.body.getReader()
  async function* pieces(): AsyncGenerator<Piece> {
    let rest = '', want = 0
    for (;;) {
      const { value, done } = await reader.read()
      if (value) rest += dec.decode(value, { stream: true })
      let i
      while ((i = rest.indexOf('\n')) >= 0) {
        const line = rest.slice(0, i); rest = rest.slice(i + 1)
        if (!line.trim()) continue
        const p = JSON.parse(line) as { n: number; iv: string; c: string }
        if (p.n !== want) throw new Error('out-of-order')
        const open = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(p.iv), additionalData: enc.encode(`${VERSION}|res|${key.kid}|${want}`) }, kRes, unb64(p.c))
        want++
        yield JSON.parse(dec.decode(open)) as Piece
      }
      if (done) return
    }
  }
  const verify = async (rc: Receipt, sig: string, answer: string, check: string) => {
    const mine = hex(await crypto.subtle.digest('SHA-256', new Uint8Array([...cipherText, ...data])))
    const said = hex(await crypto.subtle.digest('SHA-256', enc.encode(answer)))
    if (check ? rc.check?.text !== hex(await crypto.subtle.digest('SHA-256', enc.encode(check))) : rc.check) return false
    if (rc.request !== mine || rc.answer !== said || rc.kid !== key.kid) return false
    try { return ml_dsa65.verify(unb64(sig), enc.encode(JSON.stringify(rc)), unb64(key.sigPk)) } catch { return false }
  }
  return { pieces: pieces(), verify }
}
