// Post-quantum trade receipts. Each wallet gets one ML-DSA-65 key (NIST FIPS 204), kept encrypted in this browser.
// The wallet links it once with a free signature, and every long, short or close that fills is signed with it.
// A receipt proves who recorded the trade and that nobody changed it since; the order itself still runs on Aster
// and BNB Chain with their usual signatures.
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js'
import { bytesToHex, hexToBytes, sha256, toBytes, type Address, type Hex, type WalletClient } from 'viem'
import { getSecure, setSecure } from './secureStore'
import { bscClient } from './bsc'

type Stored = { seed: Hex; link?: Hex }
const slot = (u: Address) => `fuller-pq-${u.toLowerCase()}`
const keysOf = (seed: Hex) => ml_dsa65.keygen(hexToBytes(seed))

function stored(user: Address): Stored {
  const v = getSecure(slot(user))
  if (v) return JSON.parse(v) as Stored
  const s: Stored = { seed: bytesToHex(crypto.getRandomValues(new Uint8Array(32))) }
  setSecure(slot(user), JSON.stringify(s))
  return s
}
export const pqPublicKey = (user: Address) => bytesToHex(keysOf(stored(user).seed).publicKey)
export const pqFingerprint = (publicKey: Hex) => sha256(publicKey).slice(2, 18)
export const pqLinked = (user: Address) => !!stored(user).link

export const linkMessage = (user: Address, publicKey: Hex) =>
  `Xenetra post-quantum trade key\n\nWallet: ${user}\nML-DSA-65 key sha256: ${sha256(publicKey).slice(2)}\n\nThis signature is free and sends no transaction.`

// One free wallet signature that ties this browser's post-quantum key to the wallet.
export async function linkPqKey(walletClient: WalletClient, user: Address) {
  const s = stored(user)
  if (s.link) return
  const link = await walletClient.signMessage({ account: user, message: linkMessage(user, pqPublicKey(user)) })
  setSecure(slot(user), JSON.stringify({ ...s, link }))
}

export type TradeTerms = { v: 1; kind: 'trade'; chainId: 56; venue: 'Aster'; user: Address; symbol: string; action: 'open' | 'close'; side: 'LONG' | 'SHORT'; qty: string; price: string; orderId: string; time: number }
export type TradeCertificate = { terms: TradeTerms; publicKey: Hex; signature: Hex; algorithm: 'ML-DSA-65'; link: Hex | null }
const termBytes = (x: TradeTerms) => toBytes(`fuller-trade-v1\n${JSON.stringify([x.v, x.kind, x.chainId, x.venue, x.user, x.symbol, x.action, x.side, x.qty, x.price, x.orderId, x.time])}`)

const listKey = (u: Address) => `fuller-trades-${u.toLowerCase()}`
export const loadTradeCerts = (user?: Address): TradeCertificate[] => { if (!user) return []; try { return JSON.parse(localStorage.getItem(listKey(user)) ?? '[]') as TradeCertificate[] } catch { return [] } }

export function certifyTrade(t: Omit<TradeTerms, 'v' | 'kind' | 'chainId' | 'venue' | 'time'>): TradeCertificate {
  const s = stored(t.user)
  const { publicKey, secretKey } = keysOf(s.seed)
  const terms: TradeTerms = { v: 1, kind: 'trade', chainId: 56, venue: 'Aster', ...t, time: Date.now() }
  const c: TradeCertificate = { terms, publicKey: bytesToHex(publicKey), signature: bytesToHex(ml_dsa65.sign(termBytes(terms), secretKey)), algorithm: 'ML-DSA-65', link: s.link ?? null }
  try { localStorage.setItem(listKey(t.user), JSON.stringify([c, ...loadTradeCerts(t.user)].slice(0, 300))) } catch { /* private mode */ }
  return c
}

export const isTradeCertificate = (x: unknown): x is TradeCertificate => {
  const c = x as TradeCertificate
  return c?.algorithm === 'ML-DSA-65' && c.terms?.kind === 'trade' && /^0x[0-9a-f]+$/i.test(c.publicKey ?? '') && /^0x[0-9a-f]+$/i.test(c.signature ?? '')
}
export type TradeVerdict = { signature: boolean; link: boolean | null; terms: TradeTerms }
// Two checks: the ML-DSA-65 signature matches the terms, and the wallet named in them signed this key (smart wallets too).
export async function verifyTrade(c: TradeCertificate): Promise<TradeVerdict> {
  let signature = false
  try { signature = ml_dsa65.verify(hexToBytes(c.signature), termBytes(c.terms), hexToBytes(c.publicKey)) } catch { /* malformed */ }
  let link: boolean | null = null
  if (c.link) try { link = await bscClient().verifyMessage({ address: c.terms.user, message: linkMessage(c.terms.user, c.publicKey), signature: c.link }) } catch { link = false }
  return { signature, link, terms: c.terms }
}

export function downloadTradeCert(c: TradeCertificate) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(c, null, 2)], { type: 'application/json' }))
  a.download = `${c.terms.symbol}-${c.terms.action}-${c.terms.orderId}-certificate.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
