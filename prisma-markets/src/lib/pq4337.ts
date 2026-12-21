// Post-quantum smart account on BSC Testnet, after BNB Chain's open-source ERC-4337 demo
// (github.com/bnb-chain/erc4337-pqc-wallet-demo). The PQ key is made in this browser; the account
// contract checks each UserOperation with BSC's ML-DSA-65 (0x71) or SLH-DSA-SHA2-128s (0x72) precompile.
// Testnet only: the contracts and bundler are BNB Chain's demo deployment, not ours.
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js'
import { slh_dsa_sha2_128s } from '@noble/post-quantum/slh-dsa.js'
import { bytesToHex, concat, createPublicClient, encodeFunctionData, hexToBytes, http, keccak256, parseAbi, type Address, type Hex } from 'viem'
import { bscTestnet } from 'viem/chains'
import { createBundlerClient, toPackedUserOperation, type UserOperation } from 'viem/account-abstraction'

export const PQ_TESTNET = {
  chainId: 97,
  rpc: 'https://bsc-testnet-rpc.publicnode.com',
  bundler: 'https://bsc-megafuel-testnet.nodereal.io/4337/bundler',
  entryPoint: '0x4337084D9E255Ff0702461CF8895CE9E3b5Ff108' as Address,
  factory: '0x51d506c602073A811c1408870837e2092CE1ad1F' as Address,
  explorer: 'https://testnet.bscscan.com',
  faucet: 'https://www.bnbchain.org/en/testnet-faucet',
  source: 'https://github.com/bnb-chain/erc4337-pqc-wallet-demo',
}

export type Scheme = 'ml-dsa-65' | 'slh-dsa-sha2-128s'
export const SCHEMES: Record<Scheme, { id: number; label: string; family: string; precompile: string; pk: number; sig: number }> = {
  'ml-dsa-65': { id: 0, label: 'ML-DSA-65', family: 'lattice-based', precompile: '0x71', pk: 1952, sig: 3309 },
  'slh-dsa-sha2-128s': { id: 1, label: 'SLH-DSA-SHA2-128s', family: 'hash-based', precompile: '0x72', pk: 32, sig: 7856 },
}
const impl = (s: Scheme) => (s === 'ml-dsa-65' ? ml_dsa65 : slh_dsa_sha2_128s)

// A demo key is kept in this browser so a reload does not lose the testnet account. Never use it on mainnet.
export type PQKey = { scheme: Scheme; publicKey: Hex; secretKey: Hex; salt: Hex; created: number }
const KEY = 'rodra-pq4337-testnet'
export const loadKey = (): PQKey | null => { try { const v = localStorage.getItem(KEY); return v ? (JSON.parse(v) as PQKey) : null } catch { return null } }
export const saveKey = (k: PQKey | null) => { try { if (k) localStorage.setItem(KEY, JSON.stringify(k)); else localStorage.removeItem(KEY) } catch { /* private mode */ } }

export function newKey(scheme: Scheme): PQKey {
  const { publicKey, secretKey } = impl(scheme).keygen()
  const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(32)))
  return { scheme, publicKey: bytesToHex(publicKey), secretKey: bytesToHex(secretKey), salt, created: Date.now() }
}

const factoryAbi = parseAbi([
  'function getAddress(uint8 algorithm, bytes32 ownerKeyHash, bytes32 salt) view returns (address)',
  'function createAccount(uint8 algorithm, bytes32 ownerKeyHash, bytes32 salt) returns (address)',
])
const accountAbi = parseAbi(['function execute(address recipient, uint256 amount)'])
const entryPointAbi = parseAbi([
  'struct PackedUserOperation { address sender; uint256 nonce; bytes initCode; bytes callData; bytes32 accountGasLimits; uint256 preVerificationGas; bytes32 gasFees; bytes paymasterAndData; bytes signature; }',
  'function getUserOpHash(PackedUserOperation userOp) view returns (bytes32)',
  'function getNonce(address sender, uint192 key) view returns (uint256)',
])

export const chain = createPublicClient({ chain: bscTestnet, transport: http(PQ_TESTNET.rpc) })
const bundler = createBundlerClient({ chain: bscTestnet, client: chain, transport: http(PQ_TESTNET.bundler) })

const factoryArgs = (k: PQKey) => [SCHEMES[k.scheme].id, keccak256(k.publicKey), k.salt] as const

export const accountAddress = (k: PQKey) =>
  chain.readContract({ address: PQ_TESTNET.factory, abi: factoryAbi, functionName: 'getAddress', args: factoryArgs(k) })

export async function accountState(k: PQKey) {
  const address = await accountAddress(k)
  const [balance, code] = await Promise.all([chain.getBalance({ address }), chain.getCode({ address })])
  return { address, balance, deployed: !!code && code !== '0x' }
}

// Signature field = public key || PQ signature over EntryPoint's userOpHash, as the account contract expects.
function sign(k: PQKey, hash: Hex): Hex {
  const sig = impl(k.scheme).sign(hexToBytes(hash), hexToBytes(k.secretKey))
  return concat([k.publicKey, bytesToHex(sig)])
}

async function signed(k: PQKey, op: UserOperation<'0.8'>) {
  const hash = await chain.readContract({ address: PQ_TESTNET.entryPoint, abi: entryPointAbi, functionName: 'getUserOpHash', args: [toPackedUserOperation(op)] })
  return { hash, op: { ...op, signature: sign(k, hash) } }
}

export type Step = 'building' | 'estimating' | 'signing' | 'submitting' | 'waiting'

// Send tBNB from the PQ account. If the account is not deployed yet, the same UserOperation deploys it.
export async function sendFromAccount(k: PQKey, recipient: Address, amount: bigint, onStep: (s: Step) => void) {
  onStep('building')
  const { address: sender, deployed } = await accountState(k)
  const [nonce, gasPrice] = await Promise.all([
    chain.readContract({ address: PQ_TESTNET.entryPoint, abi: entryPointAbi, functionName: 'getNonce', args: [sender, 0n] }),
    chain.getGasPrice(),
  ])
  const base: UserOperation<'0.8'> = {
    sender, nonce,
    callData: encodeFunctionData({ abi: accountAbi, functionName: 'execute', args: [recipient, amount] }),
    maxFeePerGas: gasPrice, maxPriorityFeePerGas: gasPrice,
    callGasLimit: 100_000n, verificationGasLimit: 490_000n, preVerificationGas: 500_000n,
    signature: '0x',
    ...(deployed ? {} : { factory: PQ_TESTNET.factory, factoryData: encodeFunctionData({ abi: factoryAbi, functionName: 'createAccount', args: factoryArgs(k) }) }),
  }
  onStep('estimating')
  const draft = await signed(k, base)
  const est = await bundler.estimateUserOperationGas({ ...draft.op, entryPointAddress: PQ_TESTNET.entryPoint } as never)
  onStep('signing')
  const final = await signed(k, {
    ...base,
    verificationGasLimit: est.verificationGasLimit + 10_000n,
    callGasLimit: est.callGasLimit + 10_000n,
    preVerificationGas: est.preVerificationGas + 16_000n,
  })
  onStep('submitting')
  const opHash = await bundler.sendUserOperation({ ...final.op, entryPointAddress: PQ_TESTNET.entryPoint } as never)
  onStep('waiting')
  const r = await bundler.waitForUserOperationReceipt({ hash: opHash, timeout: 120_000 })
  if (!r.success) throw new Error('The UserOperation was included but failed.')
  return { opHash, txHash: r.receipt.transactionHash, deployedNow: !deployed, sigBytes: (final.op.signature.length - 2) / 2 }
}

// What the account needs to deploy and send once, with room for gas (the demo budgets 0.02 tBNB).
export const GAS_BUDGET = 20_000_000_000_000_000n
