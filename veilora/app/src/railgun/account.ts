// A private RAILGUN account derived from one signature of the user's own wallet.
//
// Why a signature: VEILORA never asks for, shows or stores a seed phrase. The user signs a fixed
// message; its hash becomes the entropy of the RAILGUN account and, separately, the key that encrypts
// it in this browser. The same wallet signing the same message gives the same account on any device.
//
// The catch, said plainly in the UI: this only works with wallets whose signatures are deterministic
// (MetaMask, Rabby, Trust, Ledger and most EOAs are). We sign twice and refuse if the two differ, since
// an account that cannot be re-derived would lose its funds with the browser's storage.
import { keccak256, toUtf8Bytes, Mnemonic, getBytes, concat } from 'ethers';
import { createRailgunWallet, loadWalletByID, refreshBalances } from '@railgun-community/wallet';
import { NETWORK_CONFIG } from '@railgun-community/shared-models';
import { RAILGUN_NETWORK, ensureEngine } from './engine';

export const DERIVATION_MESSAGE = [
  'VEILORA private account',
  '',
  'Signing this creates or opens your private RAILGUN account on BNB Smart Chain.',
  'It does not send a transaction, move funds or cost gas.',
  'Anyone who has this signature can spend your private balance: only sign it on the VEILORA app.',
  '',
  'Version: 1',
].join('\n');

/** `encryptionKey` lives in memory only, for this tab; it is re-derived from a signature each visit. */
export type PrivateAccount = { walletId: string; railgunAddress: string; owner: string; encryptionKey: string };

const storeKey = (owner: string) => `veilora:railgun:${owner.toLowerCase()}`;

type Stored = { walletId: string; railgunAddress: string; creationBlock: number };

export class NonDeterministicSignatureError extends Error {
  constructor() {
    super('wallet.nondeterministic');
  }
}

/** Derives (or re-opens) the private account. `sign` is the connected wallet's personal_sign. */
export async function openPrivateAccount(
  owner: string,
  sign: (message: string) => Promise<string>,
  currentBlock: () => Promise<number>,
  /** 'restore' when the user says this wallet has used VEILORA before, on any device. */
  mode: 'new' | 'restore' = 'new',
): Promise<PrivateAccount> {
  await ensureEngine();
  const first = await sign(DERIVATION_MESSAGE);
  const stored = readStored(owner);

  // Re-opening on the same device: one signature is enough, the stored wallet id is checked against it.
  const encryptionKey = keccak256(concat([getBytes(first), toUtf8Bytes('veilora:encryption')])).slice(2);
  if (stored) {
    try {
      const info = await loadWalletByID(encryptionKey, stored.walletId, false);
      return { walletId: info.id, railgunAddress: info.railgunAddress, owner, encryptionKey };
    } catch {
      // Storage was cleared or belongs to another derivation: fall through and derive again.
    }
  }

  const second = await sign(DERIVATION_MESSAGE);
  if (first.toLowerCase() !== second.toLowerCase()) throw new NonDeterministicSignatureError();

  const entropy = getBytes(keccak256(concat([getBytes(first), toUtf8Bytes('veilora:entropy')])));
  const phrase = Mnemonic.fromEntropy(entropy).phrase;
  // A brand-new account starts scanning at the current block, so its first scan is short. A restored
  // one scans from RAILGUN's deployment on BSC: nothing on this device says when it was created, and
  // starting later would hide notes received before that point.
  const creationBlock = stored?.creationBlock ?? (mode === 'restore' ? FULL_RESCAN_BLOCK : await currentBlock());
  const info = await createRailgunWallet(encryptionKey, phrase, { [RAILGUN_NETWORK]: creationBlock });
  writeStored(owner, { walletId: info.id, railgunAddress: info.railgunAddress, creationBlock });
  return { walletId: info.id, railgunAddress: info.railgunAddress, owner, encryptionKey };
}

export const FULL_RESCAN_BLOCK = NETWORK_CONFIG[RAILGUN_NETWORK].deploymentBlock;

export async function refreshPrivateBalances(walletId: string) {
  await refreshBalances(NETWORK_CONFIG[RAILGUN_NETWORK].chain, [walletId]);
}

export function hasStoredAccount(owner: string) {
  return readStored(owner) != null;
}

function readStored(owner: string): Stored | null {
  try {
    const raw = localStorage.getItem(storeKey(owner));
    return raw ? (JSON.parse(raw) as Stored) : null;
  } catch {
    return null;
  }
}

function writeStored(owner: string, s: Stored) {
  localStorage.setItem(storeKey(owner), JSON.stringify(s));
}

/** Derivation used by tests: same inputs, same mnemonic, with no engine involved. */
export function mnemonicFromSignature(signature: string) {
  const entropy = getBytes(keccak256(concat([getBytes(signature), toUtf8Bytes('veilora:entropy')])));
  return Mnemonic.fromEntropy(entropy).phrase;
}
