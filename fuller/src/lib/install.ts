// Installing Xenetra as an app. Chrome, Edge and Android hand over an install prompt, which is kept here from page load;
// Safari has none, so the bottom bar shows the steps instead.
import { useSyncExternalStore } from 'react'

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
let deferred: Prompt | null = null
let installed = typeof window !== 'undefined' && (matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

if (typeof window !== 'undefined') {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as Prompt; emit() })
  addEventListener('appinstalled', () => { installed = true; deferred = null; emit() })
}

export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const useInstall = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => (installed ? 'installed' : deferred ? 'ready' : 'manual'))

// Shows the browser's own install dialog; false when there is none to show.
export async function install() {
  if (!deferred) return false
  const p = deferred
  deferred = null
  await p.prompt()
  const { outcome } = await p.userChoice
  if (outcome === 'accepted') installed = true
  emit()
  return true
}
