'use client'
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

const send = (body: object) => {
  const data = JSON.stringify(body)
  if (!navigator.sendBeacon?.('/api/collect', new Blob([data], { type: 'application/json' })))
    fetch('/api/collect', { method: 'POST', body: data, headers: { 'content-type': 'application/json' }, keepalive: true }).catch(() => {})
}

export function reportError(e: unknown) {
  const err = e as Error
  send({ t: 'error', message: err?.message ?? String(e), stack: err?.stack ?? '', url: location.pathname })
}

/** Counts a page view on every route change and sends browser errors to the server. No cookies, no third parties. */
export function Telemetry() {
  const path = usePathname()
  useEffect(() => {
    send({ t: 'view', path, ref: document.referrer && !document.referrer.startsWith(location.origin) ? document.referrer : '' })
  }, [path])
  useEffect(() => {
    let n = 0
    const err = (e: ErrorEvent) => {
      // Wallet extensions throw their own errors into the page; those are not PURL's.
      if (n++ > 10 || /extension:\/\//.test(e.filename ?? '') || !e.message || e.message === 'Script error.') return
      send({ t: 'error', message: e.message, stack: e.error?.stack ?? `${e.filename}:${e.lineno}:${e.colno}`, url: location.pathname })
    }
    const rej = (e: PromiseRejectionEvent) => {
      const r = e.reason as Error & { code?: number }
      // A user closing their wallet's popup is not a bug.
      if (n++ > 10 || r?.code === 4001 || /user (rejected|denied)|extension:\/\//i.test(`${r?.message} ${r?.stack}`)) return
      reportError(r)
    }
    window.addEventListener('error', err)
    window.addEventListener('unhandledrejection', rej)
    return () => {
      window.removeEventListener('error', err)
      window.removeEventListener('unhandledrejection', rej)
    }
  }, [])
  return null
}
