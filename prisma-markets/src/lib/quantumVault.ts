// The Quantum Vault on BNB Chain (contracts/RodraQuantumVault.sol): an account whose funds move only with a
// Lamport signature over keccak256, a hash-based scheme a quantum computer cannot forge. The account's seed
// stays on this device, encrypted (secureStore); the connected wallet only pays gas.
import { encodeDeployData, encodeFunctionData, erc20Abi, type Address, type Hex } from 'viem'
import vaultArtifact from '../../contracts/RodraQuantumVault.json'
import { QUANTUM_VAULT_ADDRESS } from '../../scripts/quantum-vault-address.mjs'
import { BSC_INDEX } from './indexChains'
import { clientFor, ensureChainOn, sendTx, type TxCtx } from './pools'
import { getSecure, setSecure } from './secureStore'
import { NATIVE, accountId, keyAt, message, sign, verify } from './lamport'

export const VAULT_ABI = vaultArtifact.abi
export const VAULT_BYTECODE = vaultArtifact.bytecode as Hex
export const VAULT_ADDRESS = QUANTUM_VAULT_ADDRESS as Address | ''
export const VAULT_CHAIN = BSC_INDEX
export const USDT = BSC_INDEX.quote.address as Address
export const VAULT_TOKENS = [
  { symbol: 'BNB', address: NATIVE as Address, decimals: 18 },
  { symbol: 'USDT', address: USDT, decimals: 18 },
] as const

const client = () => clientFor(VAULT_CHAIN)
const onBsc = (ctx: TxCtx): TxCtx => ({ ...ctx, chain: ctx.chain && ctx.chain.id === VAULT_CHAIN.id ? ctx.chain : ({ id: VAULT_CHAIN.id, key: VAULT_CHAIN.key, name: VAULT_CHAIN.name, chainType: 'EVM', logoURI: '', mainnet: true, metamask: { rpcUrls: VAULT_CHAIN.rpcUrls, blockExplorerUrls: [VAULT_CHAIN.explorer] } } as TxCtx['chain']) })

// ---------- seed on this device ----------

const SEED = 'qv-seed'
export const storedSeed = () => getSecure(SEED) as Hex | null
export const storeSeed = (seed: Hex | null) => setSecure(SEED, seed)

// A key signs one message only. Before a withdrawal is signed it is written down here under its nonce; while
// that nonce is current, only that same withdrawal can be sent again, never a different one with the same key.
type Pending = { token: Address; to: Address; amount: string; nonce: string }
const pendingKey = (id: Hex) => `qv-pending-${id}`
export const pendingOf = (id: Hex): Pending | null => { const v = getSecure(pendingKey(id)); return v ? JSON.parse(v) : null }
const setPending = (id: Hex, p: Pending | null) => setSecure(pendingKey(id), p ? JSON.stringify(p) : null)

// ---------- reads ----------

export type VaultAccount = { id: Hex; opened: boolean; nonce: bigint; pkHash: Hex; balances: Record<string, bigint> }

export async function readAccount(seed: Hex): Promise<VaultAccount> {
  const id = accountId(seed)
  if (!VAULT_ADDRESS) return { id, opened: false, nonce: 0n, pkHash: id, balances: {} }
  const c = client()
  const [pkHash, nonce] = (await c.readContract({ address: VAULT_ADDRESS, abi: VAULT_ABI, functionName: 'accounts', args: [id] })) as [Hex, bigint]
  const opened = pkHash !== '0x0000000000000000000000000000000000000000000000000000000000000000'
  const balances: Record<string, bigint> = {}
  for (const tk of VAULT_TOKENS) balances[tk.symbol] = opened ? ((await c.readContract({ address: VAULT_ADDRESS, abi: VAULT_ABI, functionName: 'balanceOf', args: [id, tk.address] })) as bigint) : 0n
  // A pending withdrawal whose nonce has passed has landed: forget it.
  const p = pendingOf(id)
  if (p && BigInt(p.nonce) < nonce) setPending(id, null)
  return { id, opened, nonce, pkHash, balances }
}

// ---------- writes ----------

export async function deployVault(ctx0: TxCtx) {
  const ctx = onBsc(ctx0)
  await ensureChainOn(ctx, VAULT_CHAIN)
  ctx.onPhase('confirming')
  const hash = await ctx.walletClient.sendTransaction({ account: ctx.account.address, chain: null, data: encodeDeployData({ abi: VAULT_ABI, bytecode: VAULT_BYTECODE }) })
  ctx.onPhase('pending')
  const receipt = await client().waitForTransactionReceipt({ hash, timeout: 180_000 })
  ctx.onPhase('done')
  return { hash, address: receipt.contractAddress as Address }
}

export async function openAccount(ctx0: TxCtx, seed: Hex) {
  const ctx = onBsc(ctx0)
  await ensureChainOn(ctx, VAULT_CHAIN)
  return sendTx(ctx, VAULT_ADDRESS as Address, encodeFunctionData({ abi: VAULT_ABI, functionName: 'open', args: [accountId(seed)] }))
}

export async function deposit(ctx0: TxCtx, seed: Hex, token: Address, amount: bigint) {
  const ctx = onBsc(ctx0)
  await ensureChainOn(ctx, VAULT_CHAIN)
  const id = accountId(seed)
  if (token === NATIVE) return sendTx(ctx, VAULT_ADDRESS as Address, encodeFunctionData({ abi: VAULT_ABI, functionName: 'depositNative', args: [id] }), amount)
  const allowance = await client().readContract({ address: token, abi: erc20Abi, functionName: 'allowance', args: [ctx.account.address, VAULT_ADDRESS as Address] })
  if (allowance < amount) {
    await sendTx({ ...ctx, onPhase: () => ctx.onPhase('approving') }, token, encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [VAULT_ADDRESS as Address, amount] }))
  }
  return sendTx(ctx, VAULT_ADDRESS as Address, encodeFunctionData({ abi: VAULT_ABI, functionName: 'deposit', args: [id, token, amount] }))
}

export class KeyInUse extends Error {
  constructor(public pending: Pending) {
    super('A different withdrawal was already signed with this one-time key. Send that one first, or wait for it to land.')
  }
}

/** Sign with the account's current one-time key and send. The account moves to the next key. */
export async function withdraw(ctx0: TxCtx, seed: Hex, token: Address, to: Address, amount: bigint) {
  const ctx = onBsc(ctx0)
  const acc = await readAccount(seed)
  const n = Number(acc.nonce)
  const key = keyAt(seed, n)
  if (key.pkHash !== acc.pkHash) throw new Error('This device’s key does not match the account on chain. Check the recovery code.')
  const p = pendingOf(acc.id)
  if (p && BigInt(p.nonce) === acc.nonce && (p.token.toLowerCase() !== token.toLowerCase() || p.to.toLowerCase() !== to.toLowerCase() || p.amount !== amount.toString())) throw new KeyInUse(p)
  const next = keyAt(seed, n + 1).pkHash
  const m = message(VAULT_CHAIN.id, VAULT_ADDRESS as Hex, acc.id, acc.nonce, token, to, amount, next)
  const sig = sign(key, m)
  if (!verify(acc.pkHash, m, sig.reveal, sig.other)) throw new Error('The signature did not check out on this device.')
  setPending(acc.id, { token, to, amount: amount.toString(), nonce: acc.nonce.toString() })
  try {
    await ensureChainOn(ctx, VAULT_CHAIN)
    const hash = await sendTx(ctx, VAULT_ADDRESS as Address, encodeFunctionData({ abi: VAULT_ABI, functionName: 'withdraw', args: [acc.id, token, to, amount, next, sig.reveal, sig.other] }))
    setPending(acc.id, null)
    return hash
  } catch (e) {
    // Declined in the wallet: nothing was broadcast, so the key is still unused.
    if ((e as { code?: number }).code === 4001 || /rejected|denied/i.test(String((e as Error).message))) setPending(acc.id, null)
    throw e
  }
}
