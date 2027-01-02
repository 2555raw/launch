import { useEffect, useState } from 'react'
import type { Hex } from 'viem'
import { getSite, useSite } from './chain'

type Provider = {
  request(a: { method: string; params?: unknown[] }): Promise<any>
  on?(event: string, f: (a: Hex[]) => void): void
  removeListener?(event: string, f: (a: Hex[]) => void): void
}
const provider = () => (window as unknown as { ethereum?: Provider }).ethereum

export type Tx = { from: Hex; to: Hex; data: Hex; value?: string; gas?: string }
export type Wallet = {
  address: Hex | null
  error: string
  connect(): Promise<void>
  useChain(): Promise<void>
  send(tx: Tx): Promise<Hex>
  clear(): void
}

async function switchChain() {
  const w = provider()!
  const chainId = '0x' + (getSite()?.chainId ?? 4663).toString(16)
  if ((await w.request({ method: 'eth_chainId' })) === chainId) return
  try {
    await w.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] })
  } catch (e: any) {
    if (e?.code !== 4902 && e?.data?.originalError?.code !== 4902) throw e
    await w.request({
      method: 'wallet_addEthereumChain',
      params: [{
        chainId,
        chainName: 'Robinhood Chain',
        nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
        rpcUrls: ['https://rpc.mainnet.chain.robinhood.com'],
        blockExplorerUrls: ['https://robinhoodchain.blockscout.com'],
      }],
    })
  }
  if ((await w.request({ method: 'eth_chainId' })) !== chainId) throw new Error('wrong chain')
}

export function useWallet(): Wallet {
  const { site } = useSite()
  const [address, setAddress] = useState<Hex | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (site === null) return
    const w = provider()
    const pick = (a: Hex[]) => setAddress(a[0] ?? null)
    w?.request({ method: 'eth_accounts' }).then(pick).catch(() => {})
    w?.on?.('accountsChanged', pick)
    return () => w?.removeListener?.('accountsChanged', pick)
  }, [site])
  return {
    address,
    error,
    async connect() {
      setError('')
      const w = provider()
      if (!w) return setError('No wallet found. Open this site in a browser that has a crypto wallet installed.')
      try {
        setAddress((await w.request({ method: 'eth_requestAccounts' }))[0] ?? null)
      } catch {
        return setError('The wallet didn’t connect. Try again and approve the request.')
      }
      try {
        await switchChain()
      } catch {
        setError('Wallet connected. Switch it to Robinhood Chain to continue.')
      }
    },
    useChain: switchChain,
    send: (tx) => provider()!.request({ method: 'eth_sendTransaction', params: [tx] }),
    clear: () => setError(''),
  }
}
