'use client'
// Price alerts, followed coins and the notification inbox. All of it lives in this browser
// (localStorage), so nothing needs an account; tabs stay in sync through the storage event.
import { useCallback, useEffect, useState } from 'react'

export type Alert = { id: string; coin: string; symbol: string; dir: 'above' | 'below'; price: number; at: number }
export type InboxItem = { id: string; title: string; body: string; href: string; tone: 'up' | 'down' | 'warn'; at: number }

const KEYS = { alerts: 'purl.alerts', follows: 'purl.follows', inbox: 'purl.inbox' } as const
const EVT = 'purl:store'

function read<T>(k: string, d: T): T {
  if (typeof window === 'undefined') return d
  try {
    return JSON.parse(localStorage.getItem(k) || 'null') ?? d
  } catch {
    return d
  }
}
function write(k: string, v: unknown) {
  localStorage.setItem(k, JSON.stringify(v))
  window.dispatchEvent(new CustomEvent(EVT, { detail: k }))
}

function useStored<T>(k: string, d: T): [T, (f: (v: T) => T) => void] {
  const [v, setV] = useState<T>(d)
  useEffect(() => {
    const load = () => setV(read(k, d))
    load()
    const on = (e: Event) => ((e as StorageEvent).key === k || (e as CustomEvent).detail === k) && load()
    window.addEventListener('storage', on)
    window.addEventListener(EVT, on)
    return () => {
      window.removeEventListener('storage', on)
      window.removeEventListener(EVT, on)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k])
  const update = useCallback((f: (v: T) => T) => write(k, f(read(k, d))), [k, d])
  return [v, update]
}

const NONE: never[] = []
export const useAlerts = () => useStored<Alert[]>(KEYS.alerts, NONE)
export const useFollows = () => useStored<string[]>(KEYS.follows, NONE)
export const useInbox = () => useStored<InboxItem[]>(KEYS.inbox, NONE)

export function pushInbox(item: InboxItem) {
  const list = read<InboxItem[]>(KEYS.inbox, [])
  if (list.some((x) => x.id === item.id)) return
  write(KEYS.inbox, [item, ...list].slice(0, 60))
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
    try {
      new Notification(item.title, { body: item.body, icon: '/icon-192.png', tag: item.id })
    } catch {}
  }
}

/** Ask once for browser notifications, so alerts reach you while PURL is in another tab. */
export function askNotify() {
  if (typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission().catch(() => {})
}
