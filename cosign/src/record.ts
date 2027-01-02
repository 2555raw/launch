import { hexToString, sha256, stringToBytes, toHex, type Hex } from 'viem'
import { getLive, rpc, settled } from './chain'
import { byWeight, type Basket } from './data'
import type { Tx, Wallet } from './wallet'

// A record is a basket written as plain text inside a transaction. Nobody can edit or delete it afterward.
export type Rec = { v: 1; basket: string; name: string; date: string; holdings: [string, number][] }

/** No contract lives here and nobody holds its key; the record is the transaction's data, and no money is sent. */
const NOWHERE: Hex = '0x000000000000000000000000000000000000dEaD'

export function makeRecord(b: Basket, date = new Date()) {
  const rec: Rec = { v: 1, basket: b.id, name: b.name, date: date.toISOString().slice(0, 10), holdings: byWeight(b).map((h) => [h.s, h.w]) }
  return pack(JSON.stringify(rec), rec)
}
function pack(text: string, rec: Rec) {
  const bytes = stringToBytes(text)
  return { rec, text, bytes, hash: sha256(bytes) }
}
export type Packed = ReturnType<typeof pack>

const recordTx = (from: Hex, p: Packed): Tx => ({ from, to: NOWHERE, data: toHex(p.bytes) })

/** What the network would charge now, in dollars. */
export async function recordCost(from: Hex, p: Packed) {
  const [gas, price] = await Promise.all([rpc('eth_estimateGas', [recordTx(from, p)]), rpc('eth_gasPrice', [])])
  const eth = getLive()?.prices.ETH
  return eth ? (Number(gas) * Number(price) * eth) / 1e18 : null
}

export async function saveRecord(w: Wallet, p: Packed, say: (m: string) => void): Promise<Hex> {
  say('Getting ready')
  await w.useChain()
  const tx = recordTx(w.address!, p)
  const gas = Number(await rpc('eth_estimateGas', [tx]))
  say('Confirm in your wallet')
  const hash = await w.send({ ...tx, gas: '0x' + Math.ceil(gas * 1.5).toString(16) })
  say('Writing it to the chain')
  return settled(hash)
}

const isRecord = (x: any): x is Rec =>
  x?.v === 1 && [x.basket, x.name, x.date].every((s) => typeof s === 'string') && Array.isArray(x.holdings) && x.holdings.length > 0 &&
  x.holdings.every((h: unknown) => Array.isArray(h) && typeof h[0] === 'string' && typeof h[1] === 'number')

export type Found = Packed & { from: Hex; savedAt: Date }
/** Reads a record back from the chain. Null when the transaction isn't there or holds something else. */
export async function readRecord(hash: Hex): Promise<Found | null> {
  const tx = await rpc('eth_getTransactionByHash', [hash])
  if (!tx?.blockNumber || !tx.input || tx.input === '0x') return null
  let text: string
  let rec: unknown
  try {
    text = hexToString(tx.input)
    rec = JSON.parse(text)
  } catch {
    return null
  }
  if (!isRecord(rec)) return null
  const block = await rpc('eth_getBlockByNumber', [tx.blockNumber, false])
  return { ...pack(text, rec), from: tx.from, savedAt: new Date(Number(block.timestamp) * 1000) }
}
