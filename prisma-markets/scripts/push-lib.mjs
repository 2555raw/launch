// Web push for Baoqi: a browser subscribes with the wallets it follows, so a notification can be sent to the
// people it concerns. Subscriptions live on this server (a file in the temp dir); the app re-sends its
// subscription every time it opens, so a redeploy only pauses pushes until each phone opens the app once.
import { readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import webpush from 'web-push'

const keys = (() => {
  if (process.env.VAPID_PUBLIC && process.env.VAPID_PRIVATE) return { publicKey: process.env.VAPID_PUBLIC, privateKey: process.env.VAPID_PRIVATE }
  try { return JSON.parse(readFileSync(new URL('../vapid.json', import.meta.url), 'utf8')) } catch { return null }
})()
// The VAPID subject is the site's own address: SITE_URL, or the domain Railway assigns.
const SUBJECT = process.env.SITE_URL || (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : 'https://localhost')
if (keys) webpush.setVapidDetails(SUBJECT, keys.publicKey, keys.privateKey)
export const pushKey = () => keys?.publicKey ?? null

const FILE = join(tmpdir(), 'rodra-push.json')
const subs = new Map() // endpoint -> { sub, addrs: string[] }
try { for (const s of JSON.parse(readFileSync(FILE, 'utf8'))) subs.set(s.sub.endpoint, s) } catch { /* none yet */ }
const save = () => { try { writeFileSync(FILE, JSON.stringify([...subs.values()])) } catch { /* best effort */ } }
const MAX_SUBS = 20_000
export function subscribe(body) {
  const sub = body?.subscription
  const addrs = (Array.isArray(body?.addresses) ? body.addresses : []).filter((a) => /^0x[0-9a-fA-F]{40}$/.test(a)).slice(0, 5).map((a) => a.toLowerCase())
  if (!sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) return { ok: false, error: 'bad subscription' }
  if (!subs.has(sub.endpoint) && subs.size >= MAX_SUBS) return { ok: false, error: 'full' }
  subs.set(sub.endpoint, { sub: { endpoint: sub.endpoint, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) } }, addrs })
  save()
  return { ok: true }
}
export function unsubscribe(body) { subs.delete(String(body?.endpoint ?? '')); save(); return { ok: true } }
export async function sendTo(addr, payload) {
  const a = addr.toLowerCase()
  for (const [ep, s] of subs) {
    if (!s.addrs.includes(a)) continue
    try { await webpush.sendNotification(s.sub, JSON.stringify(payload), { TTL: 6 * 3600 }) } catch (e) { if (e.statusCode === 404 || e.statusCode === 410) { subs.delete(ep); save() } }
  }
}
export async function test(body) {
  const s = subs.get(String(body?.endpoint ?? ''))
  if (!s) return { ok: false, error: 'not subscribed' }
  await webpush.sendNotification(s.sub, JSON.stringify({ title: 'Baoqi', body: 'Notifications are on. You will hear from us when something runs.', url: '/notifications' })).catch(() => null)
  return { ok: true }
}
