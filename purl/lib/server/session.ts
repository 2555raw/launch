import 'server-only'
import { createHash, createHmac, timingSafeEqual } from 'crypto'
import { cookies } from 'next/headers'

const COOKIE = 'purl_session'
const TTL = 30 * 24 * 3600
// The signing key is derived from the database URL (which holds the database password), so no extra secret is needed.
const key = () => createHash('sha256').update('purl-session:' + (process.env.SESSION_SECRET || process.env.DATABASE_URL || '')).digest()
const mac = (s: string) => createHmac('sha256', key()).update(s).digest('base64url')

export function signInMessage(address: string, host: string, issued: number) {
  return `${host} wants you to sign in to PURL Community with your wallet.\n\nThis is not a transaction and costs no gas.\n\nWallet: ${address.toLowerCase()}\nChain: Robinhood Chain (4663)\nIssued: ${new Date(issued).toISOString()}`
}

export async function setSession(address: string) {
  const exp = Math.floor(Date.now() / 1000) + TTL
  const v = `${address.toLowerCase()}.${exp}`
  const jar = await cookies()
  jar.set(COOKIE, `${v}.${mac(v)}`, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: TTL, path: '/' })
}

export async function clearSession() {
  const jar = await cookies()
  jar.set(COOKIE, '', { maxAge: 0, path: '/' })
}

export async function sessionAddress(): Promise<string | null> {
  const c = (await cookies()).get(COOKIE)?.value
  if (!c) return null
  const [addr, exp, sig] = c.split('.')
  if (!addr || !exp || !sig) return null
  const good = mac(`${addr}.${exp}`)
  if (good.length !== sig.length || !timingSafeEqual(Buffer.from(good), Buffer.from(sig))) return null
  if (Number(exp) < Date.now() / 1000) return null
  return addr
}
