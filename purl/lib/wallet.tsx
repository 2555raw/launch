'use client'
// Injected wallets only (MetaMask, Rabby, Coinbase Wallet extension, OKX...). Nothing is signed
// without the wallet's own confirmation, and nothing about the wallet leaves the browser.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createWalletClient, custom, numberToHex, type Address, type WalletClient } from 'viem'
import { CHAIN_ID, EXPLORER, RPC_URL, robinhood } from './chain'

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

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<Address | null>(null)
  const [chainId, setChainId] = useState<number | null>(null)
  const [connecting, setConnecting] = useState(false)
  const [hasWallet, setHasWallet] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const eth = window.ethereum
    setHasWallet(!!eth)
    if (!eth) return
    const onAccounts = (a: string[]) => {
      setAddress((a[0] as Address) ?? null)
      if (!a[0]) localStorage.removeItem(KEY)
    }
    const onChain = (c: string) => setChainId(parseInt(c, 16))
    eth.on?.('accountsChanged', onAccounts)
    eth.on?.('chainChanged', onChain)
    if (localStorage.getItem(KEY)) {
      eth.request({ method: 'eth_accounts' }).then(onAccounts).catch(() => {})
      eth.request({ method: 'eth_chainId' }).then(onChain).catch(() => {})
    }
    return () => {
      eth.removeListener?.('accountsChanged', onAccounts)
      eth.removeListener?.('chainChanged', onChain)
    }
  }, [])

  const connect = useCallback(async () => {
    const eth = window.ethereum
    if (!eth) {
      setError('no-wallet')
      return null
    }
    setConnecting(true)
    try {
      const accts: string[] = await eth.request({ method: 'eth_requestAccounts' })
      const c = await eth.request({ method: 'eth_chainId' })
      setChainId(parseInt(c, 16))
      setAddress((accts[0] as Address) ?? null)
      localStorage.setItem(KEY, '1')
      return (accts[0] as Address) ?? null
    } catch (e: any) {
      if (e?.code !== 4001) setError(e?.message ?? 'connect failed')
      return null
    } finally {
      setConnecting(false)
    }
  }, [])

  const disconnect = useCallback(() => {
    setAddress(null)
    localStorage.removeItem(KEY)
    window.ethereum?.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] }).catch(() => {})
  }, [])

  const ensureChain = useCallback(async () => {
    const eth = window.ethereum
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
  }, [])

  const client = useCallback(() => {
    if (!window.ethereum) throw new Error('no wallet')
    return createWalletClient({ chain: robinhood, transport: custom(window.ethereum), account: address ?? undefined })
  }, [address])

  const value = useMemo(
    () => ({ address, chainId, connecting, hasWallet, connect, disconnect, ensureChain, client, error, clearError: () => setError(null) }),
    [address, chainId, connecting, hasWallet, connect, disconnect, ensureChain, client, error],
  )
  return <WalletCtx.Provider value={value}>{children}</WalletCtx.Provider>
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
