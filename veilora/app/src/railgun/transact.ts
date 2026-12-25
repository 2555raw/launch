// The three moves, on RAILGUN's audited contracts on BNB Smart Chain:
//   IN      shield: a public transaction from the user's wallet moves tokens into the private pool.
//   INSIDE  private swap: a zero-knowledge proof spends private notes through RAILGUN's Relay Adapt
//           contract, which swaps on 0x and shields the output back. No public address is involved
//           unless the user submits it from their own wallet.
//   OUT     unshield: a proof releases tokens from the pool to any public address.
//
// Proofs are generated here, in the browser, with the user's keys. VEILORA's server only relays 0x
// quotes (to keep the API key off the client) and never sees a key, a note or an amount it could tie
// to an account.
import { keccak256, JsonRpcProvider, type ContractTransaction } from 'ethers';
import {
  gasEstimateForUnprovenCrossContractCalls,
  gasEstimateForUnprovenUnshield,
  gasEstimateForUnprovenUnshieldBaseToken,
  generateCrossContractCallsProof,
  generateUnshieldBaseTokenProof,
  generateUnshieldProof,
  getShieldPrivateKeySignatureMessage,
  populateProvedCrossContractCalls,
  populateProvedUnshield,
  populateProvedUnshieldBaseToken,
  populateShield,
  populateShieldBaseToken,
} from '@railgun-community/wallet';
import {
  NETWORK_CONFIG,
  TXIDVersion,
  EVMGasType,
  getEVMGasTypeForTransaction,
  type RailgunERC20Amount,
  type TransactionGasDetails,
} from '@railgun-community/shared-models';
import { ZeroXV2SwapRecipe, ZeroXConfig, setRailgunFees } from '@railgun-community/cookbook';
import { RAILGUN_NETWORK } from './engine';
import { env } from '../config/env';

export const TXID = TXIDVersion.V2_PoseidonMerkle;
const NET = NETWORK_CONFIG[RAILGUN_NETWORK];
export const RAILGUN_PROXY = NET.proxyContract as `0x${string}`;
export const RELAY_ADAPT = NET.relayAdaptContract as `0x${string}`;
export const WBNB = NET.baseToken.wrappedAddress as `0x${string}`;

export type Progress = (fraction: number, stage: 'quote' | 'estimate' | 'prove' | 'populate') => void;

/** The transaction the user's wallet must sign and send, ready for wagmi's sendTransaction. */
export type PublicTx = { to: `0x${string}`; data: `0x${string}`; value: bigint };

const toPublic = (tx: ContractTransaction): PublicTx => ({
  to: tx.to as `0x${string}`,
  data: tx.data as `0x${string}`,
  value: BigInt(tx.value ?? 0),
});

let rpc: JsonRpcProvider | null = null;
const provider = () => (rpc ??= new JsonRpcProvider(env.bscRpc[0], 56, { staticNetwork: true }));

async function gasDetails(sendWithPublicWallet: boolean, gasEstimate: bigint): Promise<TransactionGasDetails> {
  const fee = await provider().getFeeData();
  const gasPrice = fee.gasPrice ?? 1_000_000_000n;
  const type = getEVMGasTypeForTransaction(RAILGUN_NETWORK, sendWithPublicWallet);
  // BNB Chain prices gas as a legacy transaction; RAILGUN picks Type 0 or 1 for it.
  if (type === EVMGasType.Type0 || type === EVMGasType.Type1) return { evmGasType: type, gasEstimate, gasPrice };
  return { evmGasType: type, gasEstimate, maxFeePerGas: fee.maxFeePerGas ?? gasPrice, maxPriorityFeePerGas: fee.maxPriorityFeePerGas ?? 0n } as TransactionGasDetails;
}

// ------------------------------------------------------------------------------------------- IN

/** RAILGUN's shield key comes from a signature of its own fixed message. */
export async function shieldKey(sign: (m: string) => Promise<string>) {
  return keccak256(await sign(getShieldPrivateKeySignatureMessage()));
}

/** Native BNB: RAILGUN's Relay Adapt wraps it and shields WBNB in the same transaction. */
export async function buildShieldBNB(railgunAddress: string, shieldPrivateKey: string, amount: bigint): Promise<PublicTx> {
  const { transaction } = await populateShieldBaseToken(TXID, RAILGUN_NETWORK, railgunAddress, shieldPrivateKey, { tokenAddress: WBNB, amount });
  return toPublic(transaction);
}

/** BEP-20: the user first approves RAILGUN_PROXY for `amount`, then sends this. */
export async function buildShieldToken(railgunAddress: string, shieldPrivateKey: string, token: string, amount: bigint): Promise<PublicTx> {
  const { transaction } = await populateShield(TXID, RAILGUN_NETWORK, shieldPrivateKey, [{ tokenAddress: token, amount, recipientAddress: railgunAddress }], []);
  return toPublic(transaction);
}

/** What RAILGUN keeps from a shield or unshield: its fee, read from the contract at engine start. */
export const railgunFee = (amount: bigint, bps: number) => (amount * BigInt(bps)) / 10_000n;

// --------------------------------------------------------------------------------------- INSIDE

export function configureSwaps(feesBps: { shield: number; unshield: number }) {
  // The cookbook calls our server, which adds the 0x key and forwards to api.0x.org.
  ZeroXConfig.PROXY_API_DOMAIN = new URL(env.apiBase, window.location.origin).toString().replace(/\/$/, '');
  setRailgunFees(RAILGUN_NETWORK, BigInt(feesBps.shield), BigInt(feesBps.unshield));
}

export type SwapPlan = {
  sell: RailgunERC20Amount;
  buyToken: string;
  /** What the swap is expected to shield back, after 0x and RAILGUN fees. */
  expectedOut: bigint;
  minOut: bigint;
  crossContractCalls: ContractTransaction[];
  shieldRecipients: { tokenAddress: string; recipientAddress: string }[];
  minGasLimit: bigint;
};

export async function quotePrivateSwap(
  railgunAddress: string,
  sell: { token: string; decimals: number; amount: bigint },
  buy: { token: string; decimals: number },
  slippageBps: number,
): Promise<SwapPlan> {
  const recipe = new ZeroXV2SwapRecipe(
    { tokenAddress: sell.token, decimals: BigInt(sell.decimals) },
    { tokenAddress: buy.token, decimals: BigInt(buy.decimals) },
    slippageBps,
    RELAY_ADAPT,
  );
  const out = await recipe.getRecipeOutput({
    networkName: RAILGUN_NETWORK,
    railgunAddress,
    erc20Amounts: [{ tokenAddress: sell.token, decimals: BigInt(sell.decimals), amount: sell.amount }],
    nfts: [],
  });
  const final = out.erc20AmountRecipients.find((r) => r.tokenAddress.toLowerCase() === buy.token.toLowerCase());
  const lastStep = out.stepOutputs[out.stepOutputs.length - 1];
  const bought = lastStep?.outputERC20Amounts.find((a) => a.tokenAddress.toLowerCase() === buy.token.toLowerCase());
  return {
    sell: { tokenAddress: sell.token, amount: sell.amount },
    buyToken: buy.token,
    expectedOut: final?.amount ?? bought?.expectedBalance ?? 0n,
    minOut: bought?.minBalance ?? final?.minBalance ?? 0n,
    crossContractCalls: out.crossContractCalls,
    shieldRecipients: out.erc20AmountRecipients.map((r) => ({ tokenAddress: r.tokenAddress, recipientAddress: r.recipient })),
    minGasLimit: out.minGasLimit,
  };
}

/**
 * Proves and builds the private swap. With `sendWithPublicWallet`, the user's own wallet submits it
 * and pays gas: the contents stay private, but that address appears as the sender of a RAILGUN
 * transaction. A broadcaster avoids that; see broadcaster.ts.
 */
export async function provePrivateSwap(walletId: string, encryptionKey: string, plan: SwapPlan, sendWithPublicWallet: boolean, progress: Progress): Promise<{ tx: PublicTx; nullifiers: string[] }> {
  progress(0, 'estimate');
  const original = await gasDetails(sendWithPublicWallet, 0n);
  const { gasEstimate } = await gasEstimateForUnprovenCrossContractCalls(
    TXID, RAILGUN_NETWORK, walletId, encryptionKey,
    [plan.sell], [], plan.shieldRecipients, [], plan.crossContractCalls,
    original, undefined, sendWithPublicWallet, plan.minGasLimit,
  );
  await generateCrossContractCallsProof(
    TXID, RAILGUN_NETWORK, walletId, encryptionKey,
    [plan.sell], [], plan.shieldRecipients, [], plan.crossContractCalls,
    undefined, sendWithPublicWallet, undefined, plan.minGasLimit,
    (p) => progress(p / 100, 'prove'),
  );
  progress(1, 'populate');
  const { transaction, nullifiers } = await populateProvedCrossContractCalls(
    TXID, RAILGUN_NETWORK, walletId,
    [plan.sell], [], plan.shieldRecipients, [], plan.crossContractCalls,
    undefined, sendWithPublicWallet, undefined, await gasDetails(sendWithPublicWallet, gasEstimate),
  );
  return { tx: toPublic(transaction), nullifiers: nullifiers ?? [] };
}

// ------------------------------------------------------------------------------------------ OUT

export async function proveUnshield(
  walletId: string,
  encryptionKey: string,
  to: string,
  token: { address: string; native: boolean },
  amount: bigint,
  sendWithPublicWallet: boolean,
  progress: Progress,
): Promise<{ tx: PublicTx; nullifiers: string[] }> {
  progress(0, 'estimate');
  const original = await gasDetails(sendWithPublicWallet, 0n);
  if (token.native) {
    // Unshields WBNB to the Relay Adapt, which unwraps it and sends native BNB to `to`.
    const wrapped = { tokenAddress: WBNB, amount };
    const { gasEstimate } = await gasEstimateForUnprovenUnshieldBaseToken(TXID, RAILGUN_NETWORK, to, walletId, encryptionKey, wrapped, original, undefined, sendWithPublicWallet);
    await generateUnshieldBaseTokenProof(TXID, RAILGUN_NETWORK, to, walletId, encryptionKey, wrapped, undefined, sendWithPublicWallet, undefined, (p) => progress(p / 100, 'prove'));
    progress(1, 'populate');
    const { transaction, nullifiers } = await populateProvedUnshieldBaseToken(TXID, RAILGUN_NETWORK, to, walletId, wrapped, undefined, sendWithPublicWallet, undefined, await gasDetails(sendWithPublicWallet, gasEstimate));
    return { tx: toPublic(transaction), nullifiers: nullifiers ?? [] };
  }
  const recipients = [{ tokenAddress: token.address, amount, recipientAddress: to }];
  const { gasEstimate } = await gasEstimateForUnprovenUnshield(TXID, RAILGUN_NETWORK, walletId, encryptionKey, recipients, [], original, undefined, sendWithPublicWallet);
  await generateUnshieldProof(TXID, RAILGUN_NETWORK, walletId, encryptionKey, recipients, [], undefined, sendWithPublicWallet, undefined, (p) => progress(p / 100, 'prove'));
  progress(1, 'populate');
  const { transaction, nullifiers } = await populateProvedUnshield(TXID, RAILGUN_NETWORK, walletId, recipients, [], undefined, sendWithPublicWallet, undefined, await gasDetails(sendWithPublicWallet, gasEstimate));
  return { tx: toPublic(transaction), nullifiers: nullifiers ?? [] };
}
