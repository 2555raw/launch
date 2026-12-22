// The launchpad: creates a token on Flap (flap.sh) with one Portal.newTokenV7 call from the user's wallet,
// a no-tax token on Flap's bonding curve paired with BNB. The post-quantum part is a launch certificate: an
// ML-DSA-65 (NIST FIPS 204) signature, made in this browser, over the token's address and terms. The hash of
// its public key goes into the token's own metadata, whose CID the token stores onchain, so nobody can swap
// the key later. It proves who set the terms; the token and its trading use BNB Chain's usual cryptography.
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js'
import { bytesToHex, concatBytes, decodeEventLog, encodeFunctionData, erc20Abi, hexToBytes, keccak256, parseAbi, sha256, toBytes, zeroAddress, type Address, type Hex } from 'viem'
import { FLAP_PORTAL as PORTAL_, FLAP_TOKEN_IMPL } from '../../scripts/perps-addresses.mjs'
import { bscClient, ensureBsc, type TxCtx } from './bsc'

export const FLAP_PORTAL = PORTAL_ as Address
const UPLOAD = 'https://funcs.flap.sh/api/upload'
export const GATEWAYS = ['https://flap.mypinata.cloud/ipfs/', 'https://ipfs.io/ipfs/', 'https://dweb.link/ipfs/']
export const flapUrl = (token: string) => `https://flap.sh/bnb/${token}`

const abi = parseAbi([
  'struct FeeConfig { uint8 feeType; uint16 bps; address marketingAddress; address dividendToken; uint256 minimumShareBalance; }',
  'struct NewTokenV7Params { string name; string symbol; string meta; uint8 dexThresh; bytes32 salt; uint8 migratorType; address quoteToken; uint256 quoteAmt; bytes permitData; bytes32 extensionID; bytes extensionData; uint8 dexId; uint16 buyTaxRate; uint16 sellTaxRate; uint64 taxDuration; uint64 antiFarmerDuration; address commissionReceiver; uint8 tokenVersion; FeeConfig[4] feeConfigs; }',
  'function newTokenV7(NewTokenV7Params params) payable returns (address)',
  'event TokenCreated(uint256 ts, address creator, uint256 nonce, address token, string name, string symbol, string meta)',
])

export type LaunchForm = { name: string; symbol: string; description: string; website: string; x: string; telegram: string; image: File; buy: bigint; quote: QuoteKey; company?: string }

// What a token can be paired with. Flap's Portal accepts only these on BNB Chain (checked against the contract:
// share tokens such as TSLAon are refused with QuoteTokenNotAllowed). All three have 18 decimals here.
export type QuoteKey = 'BNB' | 'USDT' | 'USDC'
export const QUOTES: Record<QuoteKey, Address> = { BNB: zeroAddress, USDT: '0x55d398326f99059fF775485246999027B3197955', USDC: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d' }
export const quoteOf = (a?: string): QuoteKey => (Object.entries(QUOTES).find(([, v]) => v.toLowerCase() === (a ?? zeroAddress).toLowerCase())?.[0] as QuoteKey) ?? 'BNB'
// The company a launch is linked to, written into the token's own metadata next to the launch key.
export const COMPANY_TAG = 'Linked company:'
export const PAIR_TAG = 'Pair:'

// ---------- token address ----------

// Flap deploys a CREATE2 clone and wants the address to end in 8888: about 65,000 hashes, in slices so the page stays responsive.
export async function mineSalt(): Promise<{ salt: Hex; token: Address }> {
  const init = hexToBytes(keccak256(`0x3d602d80600a3d3981f3363d3d373d3d3d363d73${FLAP_TOKEN_IMPL.slice(2).toLowerCase()}5af43d82803e903d91602b57fd5bf3`))
  const buf = concatBytes([new Uint8Array([0xff]), hexToBytes(FLAP_PORTAL), new Uint8Array(32), init])
  let salt = keccak256(crypto.getRandomValues(new Uint8Array(32)), 'bytes')
  for (let i = 1; i < 3_000_000; i++) {
    buf.set(salt, 21)
    const h = keccak256(buf, 'bytes')
    if (h[30] === 0x88 && h[31] === 0x88) return { salt: bytesToHex(salt), token: bytesToHex(h.slice(12)) }
    salt = keccak256(salt, 'bytes')
    if (i % 2000 === 0) await new Promise((r) => setTimeout(r))
  }
  throw new Error('Could not find a token address. Try again.')
}

// ---------- certificate ----------

export const PQ_TAG = 'ML-DSA-65 launch key sha256:'
export type Terms = { v: 1; chainId: 56; portal: Address; token: Address; creator: Address; name: string; symbol: string; meta: string; openingBuyWei: string; buyTax: 0; sellTax: 0; quote?: Address }
export type Certificate = { terms: Terms; publicKey: Hex; signature: Hex; algorithm: 'ML-DSA-65' }
// Fixed field order, so the same terms always give the same bytes whatever order a JSON file lists them in.
// A BNB-paired launch signs exactly what it always did; a USDT or USDC pair adds the quote token at the end.
const termBytes = (x: Terms) => toBytes(`fuller-launch-v1\n${JSON.stringify([x.v, x.chainId, x.portal, x.token, x.creator, x.name, x.symbol, x.meta, x.openingBuyWei, x.buyTax, x.sellTax, ...(x.quote ? [x.quote] : [])])}`)

export type Step = 'address' | 'upload' | 'switch' | 'approve' | 'simulate' | 'confirm' | 'pending'
export type Launched = { token: Address; hash: Hex; cert: Certificate }

async function upload(f: LaunchForm, creator: Address, fingerprint: string) {
  const form = new FormData()
  const tags = [f.quote !== 'BNB' && `${PAIR_TAG} ${f.quote}`, f.company && `${COMPANY_TAG} ${f.company}`].filter(Boolean).join('\n')
  const description = [f.description.trim(), tags, `${PQ_TAG}${fingerprint}`].filter(Boolean).join('\n\n')
  form.append('operations', JSON.stringify({ query: 'mutation Create($file: Upload!, $meta: MetadataInput!) { create(file: $file, meta: $meta) }', variables: { file: null, meta: { website: f.website, twitter: f.x, telegram: f.telegram, description, creator } } }))
  form.append('map', JSON.stringify({ '0': ['variables.file'] }))
  form.append('0', f.image, f.image.name || 'token.png')
  const r = await fetch(UPLOAD, { method: 'POST', body: form }).catch(() => null)
  const cid = ((await r?.json().catch(() => null)) as { data?: { create?: string } } | null)?.data?.create
  if (!cid || !/^[a-z0-9]{46,100}$/i.test(cid)) throw new Error('Flap did not accept the image. Try again in a moment, or use a smaller PNG or JPG.')
  return cid
}

const noFee = { feeType: 0, bps: 0, marketingAddress: zeroAddress, dividendToken: zeroAddress, minimumShareBalance: 0n } as const
// A no-tax token still needs a split that adds up to 100% (paid in BNB); with both taxes at zero it never takes anything.
// Flap requires the (unused) dividend token to be the quote token.
const params = (f: LaunchForm, meta: string, salt: Hex) => ({
  name: f.name.trim(), symbol: f.symbol.trim(), meta, dexThresh: 1, salt, migratorType: 3, quoteToken: QUOTES[f.quote], quoteAmt: f.buy, permitData: '0x', extensionID: `0x${'0'.repeat(64)}`, extensionData: '0x',
  dexId: 0, buyTaxRate: 0, sellTaxRate: 0, taxDuration: 0n, antiFarmerDuration: 2_592_000n, commissionReceiver: zeroAddress, tokenVersion: 7,
  feeConfigs: [{ feeType: 2, bps: 10_000, marketingAddress: zeroAddress, dividendToken: QUOTES[f.quote], minimumShareBalance: 10_000n * 10n ** 18n }, { ...noFee, dividendToken: QUOTES[f.quote] }, { ...noFee, dividendToken: QUOTES[f.quote] }, { ...noFee, dividendToken: QUOTES[f.quote] }],
} as const)

const client = bscClient

// The network fee before anything is signed: gas measured on a simulated launch, at the current gas price.
export const LAUNCH_GAS = 2_600_000n
export const launchFee = async () => (await client().getGasPrice()) * LAUNCH_GAS

export async function launch(ctx: TxCtx, f: LaunchForm, onStep: (s: Step) => void): Promise<Launched> {
  const creator = ctx.account.address
  onStep('address')
  const { publicKey, secretKey } = ml_dsa65.keygen()
  const { salt, token } = await mineSalt()
  onStep('upload')
  const meta = await upload(f, creator, sha256(publicKey).slice(2))
  const args = [params(f, meta, salt)] as const
  const quote = QUOTES[f.quote], native = f.quote === 'BNB', value = native ? f.buy : 0n
  onStep('switch')
  await ensureBsc(ctx)
  // A USDT or USDC first buy: the Portal pulls exactly that amount, so it is approved for exactly that amount.
  if (!native && f.buy > 0n) {
    if ((await client().readContract({ address: quote, abi: erc20Abi, functionName: 'balanceOf', args: [creator] })) < f.buy) throw new Error(`Your wallet does not hold enough ${f.quote} for the first buy.`)
    if ((await client().readContract({ address: quote, abi: erc20Abi, functionName: 'allowance', args: [creator, FLAP_PORTAL] })) < f.buy) {
      onStep('approve')
      const ah = await ctx.walletClient.sendTransaction({ account: creator, chain: null, to: quote, data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [FLAP_PORTAL, f.buy] }) })
      if ((await client().waitForTransactionReceipt({ hash: ah, timeout: 180_000 })).status !== 'success') throw new Error(`The ${f.quote} approval failed. Nothing was launched.`)
    }
  }
  onStep('simulate')
  const sim = await client().simulateContract({ address: FLAP_PORTAL, abi, functionName: 'newTokenV7', args, value, account: creator })
  if (sim.result.toLowerCase() !== token.toLowerCase()) throw new Error('Flap would create the token at a different address than expected. Nothing was sent.')
  const terms: Terms = { v: 1, chainId: 56, portal: FLAP_PORTAL, token, creator, name: f.name.trim(), symbol: f.symbol.trim(), meta, openingBuyWei: f.buy.toString(), buyTax: 0, sellTax: 0, ...(native ? {} : { quote }) }
  const cert: Certificate = { terms, publicKey: bytesToHex(publicKey), signature: bytesToHex(ml_dsa65.sign(termBytes(terms), secretKey)), algorithm: 'ML-DSA-65' }
  secretKey.fill(0) // one key, one launch
  onStep('confirm')
  const hash = await ctx.walletClient.sendTransaction({ account: creator, chain: null, to: FLAP_PORTAL, data: encodeFunctionData({ abi, functionName: 'newTokenV7', args }), value })
  // Saved before waiting: if the tab closes now, the certificate is not lost with it.
  saveLaunch({ token, hash, cert })
  onStep('pending')
  const receipt = await client().waitForTransactionReceipt({ hash, timeout: 180_000 })
  if (receipt.status !== 'success') { dropLaunch(token); throw new Error('The transaction failed onchain. No token was created.') }
  return { token, hash, cert }
}

// ---------- launches made on this device ----------

const KEY = 'fuller-launches'
export const loadLaunches = (): Launched[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Launched[] } catch { return [] } }
const store = (l: Launched[]) => { try { localStorage.setItem(KEY, JSON.stringify(l)) } catch { /* private mode */ } }
const saveLaunch = (l: Launched) => store([l, ...loadLaunches().filter((x) => x.token !== l.token)])
const dropLaunch = (token: Address) => store(loadLaunches().filter((x) => x.token !== token))

// ---------- verification ----------

export type Verdict = { signature: boolean; onchain: boolean | null; key: boolean | null; terms: Terms }
export function parseCertificate(text: string): Certificate {
  const c = JSON.parse(text) as Certificate
  if (c?.algorithm !== 'ML-DSA-65' || !c.terms?.token || !/^0x[0-9a-f]+$/i.test(c.publicKey ?? '') || !/^0x[0-9a-f]+$/i.test(c.signature ?? '')) throw new Error('This is not a launch certificate.')
  return c
}
export function checkSignature(c: Certificate) {
  try { return ml_dsa65.verify(hexToBytes(c.signature), termBytes(c.terms), hexToBytes(c.publicKey)) } catch { return false }
}
// Three checks: the signature is valid; the launch transaction really created that token on those terms; and the
// token's metadata names this key. A null means the chain or IPFS could not be read, which is not a failure.
export async function verifyCertificate(c: Certificate, hash?: Hex): Promise<Verdict> {
  const x = c.terms
  let onchain: boolean | null = null
  try {
    if (hash) {
      const r = await client().getTransactionReceipt({ hash })
      onchain = r.status === 'success' && r.logs.some((l) => {
        if (l.address.toLowerCase() !== FLAP_PORTAL.toLowerCase()) return false
        try {
          const e = decodeEventLog({ abi, eventName: 'TokenCreated', data: l.data, topics: l.topics }).args
          return e.token.toLowerCase() === x.token.toLowerCase() && e.creator.toLowerCase() === x.creator.toLowerCase() && e.name === x.name && e.symbol === x.symbol && e.meta === x.meta
        } catch { return false }
      })
    } else {
      const read = parseAbi(['function name() view returns (string)', 'function symbol() view returns (string)', 'function metaURI() view returns (string)'])
      const [name, symbol, meta] = await Promise.all((['name', 'symbol', 'metaURI'] as const).map((functionName) => client().readContract({ address: x.token, abi: read, functionName })))
      onchain = name === x.name && symbol === x.symbol && meta.endsWith(x.meta)
    }
  } catch { /* not readable now */ }
  let key: boolean | null = null
  if (/^[a-z0-9]{46,100}$/i.test(x.meta)) for (const g of GATEWAYS) {
    try {
      const r = await fetch(g + x.meta, { signal: AbortSignal.timeout(8000) })
      if (!r.ok) continue
      key = ((await r.json()) as { description?: string }).description?.includes(PQ_TAG + sha256(c.publicKey).slice(2)) ?? false
      break
    } catch { /* next gateway */ }
  }
  return { signature: checkSignature(c), onchain, key, terms: x }
}
