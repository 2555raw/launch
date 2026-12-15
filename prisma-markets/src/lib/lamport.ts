// Lamport one-time signatures over keccak256, matching contracts/RodraQuantumVault.sol.
//
// Every key comes from one 32-byte seed: secret s[i][b] of key number k is keccak256(seed ‖ k ‖ i ‖ b).
// Its public key is keccak256 of the 512 hashes keccak256(s[i][b]), in the order [0][0], [0][1], [1][0], …
// To sign a 256-bit message, reveal s[i][bit i] for each i (bit 0 is the most significant) and pass the
// hash of the other secret, so the contract can rebuild the key. A key must sign only one message.
import { concat, encodeAbiParameters, encodePacked, keccak256, type Hex } from 'viem'

export const DOMAIN = keccak256(new TextEncoder().encode('RODRA_QUANTUM_VAULT_V1'))
export const NATIVE = '0x0000000000000000000000000000000000000000' as const

const secret = (seed: Hex, k: number, i: number, b: number) => keccak256(encodePacked(['bytes32', 'uint64', 'uint16', 'uint8'], [seed, BigInt(k), i, b]))

export type Key = { secrets: Hex[]; hashes: Hex[]; pkHash: Hex }

export function keyAt(seed: Hex, k: number): Key {
  const secrets: Hex[] = []
  const hashes: Hex[] = []
  for (let i = 0; i < 256; i++) {
    for (let b = 0; b < 2; b++) {
      const s = secret(seed, k, i, b)
      secrets.push(s)
      hashes.push(keccak256(s))
    }
  }
  return { secrets, hashes, pkHash: keccak256(concat(hashes)) }
}

/** The account id is the hash of its first public key. */
export const accountId = (seed: Hex) => keyAt(seed, 0).pkHash

export function message(chainId: number, vault: Hex, id: Hex, nonce: bigint, token: Hex, to: Hex, amount: bigint, nextPkHash: Hex): Hex {
  return keccak256(
    encodeAbiParameters(
      [{ type: 'bytes32' }, { type: 'uint256' }, { type: 'address' }, { type: 'bytes32' }, { type: 'uint64' }, { type: 'address' }, { type: 'address' }, { type: 'uint256' }, { type: 'bytes32' }],
      [DOMAIN, BigInt(chainId), vault, id, nonce, token, to, amount, nextPkHash],
    ),
  )
}

export function sign(key: Key, m: Hex): { reveal: Hex[]; other: Hex[] } {
  const bits = BigInt(m)
  const reveal: Hex[] = []
  const other: Hex[] = []
  for (let i = 0; i < 256; i++) {
    const bit = Number((bits >> BigInt(255 - i)) & 1n)
    reveal.push(key.secrets[2 * i + bit])
    other.push(key.hashes[2 * i + (1 - bit)])
  }
  return { reveal, other }
}

/** Check a signature the way the contract does. */
export function verify(pkHash: Hex, m: Hex, reveal: Hex[], other: Hex[]): boolean {
  const bits = BigInt(m)
  const slots: Hex[] = []
  for (let i = 0; i < 256; i++) {
    const bit = Number((bits >> BigInt(255 - i)) & 1n)
    const h = keccak256(reveal[i])
    slots.push(bit ? other[i] : h, bit ? h : other[i])
  }
  return keccak256(concat(slots)) === pkHash
}

export function newSeed(): Hex {
  const b = crypto.getRandomValues(new Uint8Array(32))
  return ('0x' + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')) as Hex
}

/** The recovery code shown to the user: the seed in 8 groups of 8 hex digits. */
export const recoveryCode = (seed: Hex) => seed.slice(2).match(/.{8}/g)!.join('-')
export function parseRecoveryCode(code: string): Hex | null {
  const hex = code.toLowerCase().replace(/[^0-9a-f]/g, '')
  return hex.length === 64 ? (('0x' + hex) as Hex) : null
}
