'use client'
// Injected wallets only (MetaMask, Rabby, Coinbase Wallet extension, OKX...). Nothing is signed
// without the wallet's own confirmation, and nothing about the wallet leaves the browser.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createWalletClient, custom, numberToHex, type Address, type WalletClient } from 'viem'
import { CHAIN_ID, EXPLORER, RPC_URL, robinhood } from './chain'
import { useLang } from './i18n'

type Eip1193 = { request: (a: { method: string; params?: unknown[] }) => Promise<any>; on?: (e: string, f: (...a: any[]) => void) => void; removeListener?: (e: string, f: (...a: any[]) => void) => void }
declare global {
  interface Window {
    ethereum?: Eip1193
  }
}

type Ctx = {
  address: Address | null
  chainId: number | null
  connecting: boolean
  hasWallet: boolean
  connect: () => Promise<Address | null>
  disconnect: () => void
  ensureChain: () => Promise<void>
  client: () => WalletClient
  error: string | null
  clearError: () => void
}
const WalletCtx = createContext<Ctx | null>(null)
const KEY = 'purl.wallet'

/** A wallet the browser announced through EIP-6963, so several installed wallets can coexist. */
export type WalletInfo = { uuid: string; name: string; icon: string; rdns: string; provider: Eip1193 }
let active: Eip1193 | null = null
/** The provider of the wallet the visitor picked (falls back to window.ethereum). */
export const activeProvider = (): Eip1193 | null => active ?? (typeof window !== 'undefined' ? (window.ethereum ?? null) : null)

const INSTALL = [
  { name: 'MetaMask', url: 'https://metamask.io/download/', rdns: 'io.metamask' },
  { name: 'Rabby', url: 'https://rabby.io/', rdns: 'io.rabby' },
  { name: 'Coinbase Wallet', url: 'https://www.coinbase.com/wallet/downloads', rdns: 'com.coinbase.wallet' },
  { name: 'Phantom', url: 'https://phantom.com/download', rdns: 'app.phantom' },
]

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<Address | null>(null)
  const [chainId, setChainId] = useState<number | null>(null)
  const [connecting, setConnecting] = useState(false)
  const [wallets, setWallets] = useState<WalletInfo[]>([])
  const [provider, setProvider] = useState<Eip1193 | null>(null)
  const [picker, setPicker] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pending = useRef<((a: Address | null) => void) | null>(null)
  const { L } = useLang()

  // Discover every installed wallet (EIP-6963). A lone legacy window.ethereum shows up as "Browser wallet".
  useEffect(() => {
    const seen = new Map<string, WalletInfo>()
    const onAnnounce = (e: Event) => {
      const d = (e as CustomEvent).detail
      if (!d?.info?.uuid || !d.provider || seen.has(d.info.rdns || d.info.uuid)) return
      seen.set(d.info.rdns || d.info.uuid, { uuid: d.info.uuid, name: d.info.name, icon: d.info.icon, rdns: d.info.rdns || d.info.uuid, provider: d.provider })
      setWallets([...seen.values()])
    }
    window.addEventListener('eip6963:announceProvider', onAnnounce)
    window.dispatchEvent(new Event('eip6963:requestProvider'))
    const t = setTimeout(() => {
      if (!seen.size && window.ethereum) {
        seen.set('injected', { uuid: 'injected', name: 'Browser wallet', icon: '', rdns: 'injected', provider: window.ethereum })
        setWallets([...seen.values()])
      }
    }, 400)
    return () => {
      window.removeEventListener('eip6963:announceProvider', onAnnounce)
      clearTimeout(t)
    }
  }, [])

  // Reconnect silently to the wallet picked last time, and only that one.
  const restored = useRef(false)
  useEffect(() => {
    if (restored.current) return
    const saved = localStorage.getItem(KEY)
    if (!saved) return
    const w = wallets.find((x) => x.rdns === saved)
    if (!w) return
    restored.current = true
    active = w.provider
    setProvider(w.provider)
    w.provider.request({ method: 'eth_accounts' }).then((a: string[]) => setAddress((a[0] as Address) ?? null)).catch(() => {})
    w.provider.request({ method: 'eth_chainId' }).then((c: string) => setChainId(parseInt(c, 16))).catch(() => {})
  }, [wallets])

  useEffect(() => {
    if (!provider) return
    const onAccounts = (a: string[]) => {
      setAddress((a[0] as Address) ?? null)
      if (!a[0]) localStorage.removeItem(KEY)
    }
    const onChain = (c: string) => setChainId(parseInt(c, 16))
    provider.on?.('accountsChanged', onAccounts)
    provider.on?.('chainChanged', onChain)
    return () => {
      provider.removeListener?.('accountsChanged', onAccounts)
      provider.removeListener?.('chainChanged', onChain)
    }
  }, [provider])

  /** Opens the wallet picker; resolves with the address once one is connected, or null if closed. */
  const connect = useCallback(async () => {
    pending.current?.(null)
    setPicker(true)
    return new Promise<Address | null>((res) => (pending.current = res))
  }, [])

  const choose = useCallback(async (w: WalletInfo) => {
    setConnecting(true)
    setError(null)
    try {
      const accts: string[] = await w.provider.request({ method: 'eth_requestAccounts' })
      const c = await w.provider.request({ method: 'eth_chainId' })
      active = w.provider
      setProvider(w.provider)
      setChainId(parseInt(c, 16))
      const a = (accts[0] as Address) ?? null
      setAddress(a)
      localStorage.setItem(KEY, w.rdns)
      setPicker(false)
      pending.current?.(a)
      pending.current = null
    } catch (e: any) {
      if (e?.code !== 4001) setError(e?.message ?? 'connect failed')
    } finally {
      setConnecting(false)
    }
  }, [])

  const closePicker = useCallback(() => {
    setPicker(false)
    setError(null)
    pending.current?.(null)
    pending.current = null
  }, [])

  const disconnect = useCallback(() => {
    setAddress(null)
    localStorage.removeItem(KEY)
    provider?.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] }).catch(() => {})
    active = null
    setProvider(null)
  }, [provider])

  const ensureChain = useCallback(async () => {
    const eth = provider
    if (!eth) throw new Error('no wallet')
    const c = parseInt(await eth.request({ method: 'eth_chainId' }), 16)
    if (c === CHAIN_ID) return
    try {
      await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: numberToHex(CHAIN_ID) }] })
    } catch (e: any) {
      if (e?.code === 4902 || /unrecognized|not added|unknown chain/i.test(e?.message ?? '')) {
        await eth.request({
          method: 'wallet_addEthereumChain',
          params: [
            {
              chainId: numberToHex(CHAIN_ID),
              chainName: 'Robinhood Chain',
              nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
              rpcUrls: [RPC_URL],
              blockExplorerUrls: [EXPLORER],
            },
          ],
        })
      } else throw e
    }
    setChainId(CHAIN_ID)
  }, [provider])

  const client = useCallback(() => {
    if (!provider) throw new Error('no wallet')
    return createWalletClient({ chain: robinhood, transport: custom(provider), account: address ?? undefined })
  }, [address, provider])

  const hasWallet = wallets.length > 0
  const value = useMemo(
    () => ({ address, chainId, connecting, hasWallet, connect, disconnect, ensureChain, client, error, clearError: () => setError(null) }),
    [address, chainId, connecting, hasWallet, connect, disconnect, ensureChain, client, error],
  )
  const installed = new Set(wallets.map((w) => w.rdns))
  return (
    <WalletCtx.Provider value={value}>
      {children}
      {picker && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onClick={closePicker}>
          <div role="dialog" aria-modal="true" aria-label={L('Connect a wallet', '连接钱包')} className="w-full max-w-[380px] overflow-hidden rounded-2xl border border-white/10 bg-[rgb(var(--ink2))] shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <h2 className="text-[15px] font-semibold text-cream">{L('Connect a wallet', '连接钱包')}</h2>
              <button onClick={closePicker} aria-label="Close" className="text-mute hover:text-cream">
                ✕
              </button>
            </div>
            <div className="p-2">
              {wallets.length === 0 && <p className="px-3 py-4 text-[12.5px] text-mute">{L('No wallet found in this browser. Install one below, then reload the page.', '此浏览器中未找到钱包。请在下方安装一个，然后刷新页面。')}</p>}
              {wallets.map((w) => (
                <button key={w.uuid} onClick={() => choose(w)} disabled={connecting} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/[0.05] disabled:opacity-50">
                  {w.icon ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={w.icon} alt="" width={32} height={32} className="h-8 w-8 rounded-lg" />
                  ) : (
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/[0.08] text-[13px]">◎</span>
                  )}
                  <span className="flex-1 text-[14px] font-semibold text-cream">{w.name}</span>
                  {localStorageSafe() === w.rdns && <span className="text-[11px] text-mute">{L('Last used', '上次使用')}</span>}
                  <span className="text-[11px] text-[#4ade80]">{L('Installed', '已安装')}</span>
                </button>
              ))}
              {INSTALL.filter((i) => !installed.has(i.rdns)).length > 0 && (
                <>
                  <div className="px-3 pb-1 pt-3 text-[10.5px] font-medium uppercase tracking-[0.1em] text-mute">{L('Get a wallet', '获取钱包')}</div>
                  {INSTALL.filter((i) => !installed.has(i.rdns)).map((i) => (
                    <a key={i.rdns} href={i.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] text-mute transition-colors hover:bg-white/[0.04] hover:text-cream">
                      <span className="flex-1">{i.name}</span>
                      <span>↗</span>
                    </a>
                  ))}
                </>
              )}
            </div>
            {connecting && <p className="border-t border-white/10 px-5 py-3 text-[12px] text-mute">{L('Confirm in your wallet…', '请在钱包中确认…')}</p>}
            {error && <p className="border-t border-white/10 px-5 py-3 text-[12px] text-ember-soft">{error}</p>}
          </div>
        </div>
      )}
    </WalletCtx.Provider>
  )
}

const localStorageSafe = () => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function useWallet() {
  const c = useContext(WalletCtx)
  if (!c) throw new Error('WalletProvider missing')
  return c
}

/** A user-facing message for a failed wallet call. */
export function txError(e: any, L: (en: string, zh: string) => string): string {
  if (e?.code === 4001 || /user rejected|denied/i.test(e?.message ?? '') || e?.name === 'UserRejectedRequestError')
    return L('You declined in your wallet.', '你在钱包中拒绝了此操作。')
  const m = e?.shortMessage || e?.details || e?.message || ''
  if (/insufficient funds/i.test(m)) return L('Not enough ETH for this transaction and its gas.', 'ETH 不足以支付该交易及其 gas。')
  return m.slice(0, 220) || L('The transaction failed.', '交易失败。')
}
