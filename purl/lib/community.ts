'use client'
// Community client: wallet sign-in (a message signature, never a transaction), profiles, the global feed.
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { useWallet } from './wallet'

export type CommunityProfile = { address: string; name: string; handle: string | null; bio: string; avatar: string | null; header: string | null }
export type CommunityPost = {
  id: number
  address: string
  kind: 'post' | 'trade'
  body: string
  coin: string | null
  side: 'buy' | 'sell' | null
  amount: number | null
  paid: number | null
  paySym: string | null
  price: number | null
  tx: string | null
  at: number
  name: string | null
  handle: string | null
  avatar: string | null
  hidden?: boolean
  reports?: number
}

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { ...init, headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) } })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || String(r.status))
  return j as T
}
export const api = {
  get: <T>(u: string) => json<T>(u),
  send: <T>(u: string, method: string, body: unknown) => json<T>(u, { method, body: JSON.stringify(body) }),
}

export function useMe() {
  return useQuery({ queryKey: ['me'], queryFn: () => api.get<{ address: string | null; profile: CommunityProfile | null; admin?: boolean; enabled: boolean }>('/api/auth/me'), staleTime: 30_000 })
}

/** Connect the wallet if needed, then sign the sign-in message. */
export function useSignIn() {
  const w = useWallet()
  const qc = useQueryClient()
  return useCallback(async () => {
    let account = w.address
    if (!account) account = await w.connect()
    if (!account) return null
    const { message } = await api.get<{ message: string }>(`/api/auth/nonce?address=${account}`)
    const signature = await w.client().signMessage({ account, message })
    await api.send('/api/auth/verify', 'POST', { address: account, message, signature })
    await qc.invalidateQueries({ queryKey: ['me'] })
    return account
  }, [w, qc])
}

export function useFeed(o: { kind?: string; address?: string; coin?: string; limit?: number; reported?: string }, refetch = 5000) {
  const qs = new URLSearchParams(Object.entries(o).filter(([, v]) => v != null && v !== '') as [string, string][]).toString()
  return useQuery({
    queryKey: ['feed', qs],
    queryFn: () => api.get<{ posts: CommunityPost[]; enabled: boolean }>(`/api/feed?${qs}`),
    refetchInterval: refetch,
    placeholderData: (p) => p,
  })
}

export const displayName = (p: { name?: string | null; handle?: string | null; address: string }) =>
  p.name?.trim() || (p.handle ? '@' + p.handle : `${p.address.slice(0, 6)}…${p.address.slice(-4)}`)

/** Resize an image file in the browser to a compact WebP data URL. */
export async function shrinkImage(file: File, w: number, h: number, quality = 0.82): Promise<string> {
  const bmp = await createImageBitmap(file)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const x = c.getContext('2d')!
  const s = Math.max(w / bmp.width, h / bmp.height)
  const dw = bmp.width * s, dh = bmp.height * s
  x.drawImage(bmp, (w - dw) / 2, (h - dh) / 2, dw, dh)
  return c.toDataURL('image/webp', quality)
}
