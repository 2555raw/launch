'use client'
import { numberToHex } from 'viem'
import { CHAIN_ID, EXPLORER, RPC_URL } from './chain'
import { activeProvider } from './wallet'

export const ADD_CHAIN_PARAMS = {
  chainId: numberToHex(CHAIN_ID),
  chainName: 'Robinhood Chain',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: [RPC_URL],
  blockExplorerUrls: [EXPLORER],
}

/** Adds Robinhood Chain to the browser wallet (or switches to it if it is already there). */
export async function addRobinhoodChain(): Promise<'added' | 'no-wallet' | 'declined'> {
  const eth = activeProvider()
  if (!eth) return 'no-wallet'
  try {
    await eth.request({ method: 'wallet_addEthereumChain', params: [ADD_CHAIN_PARAMS] })
    return 'added'
  } catch (e: any) {
    if (e?.code === 4001) return 'declined'
    try {
      await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: ADD_CHAIN_PARAMS.chainId }] })
      return 'added'
    } catch {
      return 'declined'
    }
  }
}
