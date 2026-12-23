"use client";

// Launch, buy and sell on Raydium LaunchLab from the browser, with ZEC as the quote token.
// Every transaction is built here, shown as a quote, and only then signed.
import { Connection, Keypair, PublicKey, VersionedTransaction } from "@solana/web3.js";
import {
  Raydium,
  TxVersion,
  LAUNCHPAD_PROGRAM,
  LaunchpadConfig,
  PlatformConfig,
  getPdaLaunchpadPoolId,
} from "@raydium-io/raydium-sdk-v2";
import BN from "bn.js";
import { GRADUATE_AT_ZEC, PLATFORM_ID, SOLD_ON_CURVE, SUPPLY, ZEC_CONFIG_ID, ZEC_DECIMALS, ZEC_MINT } from "./config";

export type SignAll = (txs: VersionedTransaction[]) => Promise<VersionedTransaction[]>;
export type Signer = { publicKey: PublicKey; signAll: SignAll };

export function rpcConnection(): Connection {
  const origin = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
  // Every RPC call goes through Sombra's own proxy, so RPC providers never see your IP.
  // Confirmation is polled (see confirm()), so no websocket is needed.
  return new Connection(`${origin}/api/rpc`, { commitment: "confirmed" });
}

async function load(connection: Connection, s: Signer) {
  const raydium = await Raydium.load({
    connection,
    owner: s.publicKey,
    // The SDK's type covers legacy and versioned transactions; Sombra only builds v0.
    signAllTransactions: s.signAll as never,
    cluster: "mainnet",
    disableFeatureCheck: true,
    disableLoadToken: true,
    blockhashCommitment: "finalized",
    urlConfigs: { BASE_HOST: `${window.location.origin}/api/raydium` },
  });
  // The SDK would fetch Raydium's list of launch configs from the browser. Sombra passes every
  // curve parameter itself, so the list is not needed and no request leaves for Raydium.
  (raydium.api as unknown as { fetchLaunchConfigs: () => Promise<unknown[]> }).fetchLaunchConfigs = async () => [];
  return raydium;
}

function friendly(e: unknown): Error {
  const m = e instanceof Error ? e.message : String(e);
  if (m.includes("cannot found mintB") || m.includes("buy token accounts")) return new Error("This wallet holds no ZEC yet. Fund it from Zcash in Wallet first.");
  if (m.includes("cannot found mintA") || m.includes("sell token accounts")) return new Error("This wallet holds none of this coin.");
  if (/insufficient|0x1\b|Attempt to debit/i.test(m)) return new Error("Not enough SOL for network fees, or not enough ZEC. Top up the wallet first.");
  return e instanceof Error ? e : new Error(m);
}

export async function confirm(connection: Connection, sig: string, timeoutMs = 75_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const { value } = await connection.getSignatureStatuses([sig]);
    const st = value[0];
    if (st?.err) throw new Error(`Transaction failed on chain: ${JSON.stringify(st.err)}`);
    if (st && (st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized")) return;
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error("Not confirmed in time. Check the transaction on Solscan before trying again.");
}

const zec = (n: number) => new BN(Math.round(n * 10 ** ZEC_DECIMALS).toString());
const ZEC = new PublicKey(ZEC_MINT);

async function platformFeeRate(connection: Connection, platformId: PublicKey): Promise<BN> {
  const info = await connection.getAccountInfo(platformId);
  if (!info) throw new Error("Platform account not found");
  return PlatformConfig.decode(info.data).feeRate;
}

export type LaunchInput = { name: string; symbol: string; uri: string; firstBuyZec: number };
export type LaunchPlan = {
  mint: string;
  txCount: number;
  firstBuyTokens: number | null;
  execute: () => Promise<string[]>;
};

/** Builds a launch: a new mint, its LaunchLab pool paired with ZEC, and an optional first buy. */
async function planLaunchRaw(s: Signer, input: LaunchInput): Promise<LaunchPlan> {
  const connection = rpcConnection();
  const raydium = await load(connection, s);
  const mintKp = Keypair.generate();
  const configId = new PublicKey(ZEC_CONFIG_ID);
  const cfgAcc = await connection.getAccountInfo(configId);
  if (!cfgAcc) throw new Error("LaunchLab ZEC config not found");
  const configInfo = LaunchpadConfig.decode(cfgAcc.data);

  const buying = input.firstBuyZec > 0;
  const built = await raydium.launchpad.createLaunchpad({
    programId: LAUNCHPAD_PROGRAM,
    platformId: new PublicKey(PLATFORM_ID),
    mintA: mintKp.publicKey,
    decimals: 6,
    mintBDecimals: ZEC_DECIMALS,
    name: input.name,
    symbol: input.symbol,
    uri: input.uri,
    migrateType: "cpmm",
    configId,
    configInfo,
    supply: new BN(SUPPLY).mul(new BN(1e6)),
    totalSellA: new BN(SOLD_ON_CURVE).mul(new BN(1e6)),
    totalFundRaisingB: zec(GRADUATE_AT_ZEC),
    totalLockedAmount: new BN(0),
    cliffPeriod: new BN(0),
    unlockPeriod: new BN(0),
    txVersion: TxVersion.V0,
    slippage: new BN(100), // 1%
    buyAmount: buying ? zec(input.firstBuyZec) : new BN(1),
    createOnly: !buying,
    extraSigners: [mintKp],
    computeBudgetConfig: { units: 600_000, microLamports: 50_000 },
  });

  const ext = built.extInfo as { swapInfo?: { decimalOutAmount?: { toNumber(): number } } };
  return {
    mint: mintKp.publicKey.toBase58(),
    txCount: built.transactions.length,
    firstBuyTokens: buying ? ext.swapInfo?.decimalOutAmount?.toNumber() ?? null : null,
    execute: async () => {
      const { txIds } = await built.execute({ sequentially: true, sendAndConfirm: false });
      for (const id of txIds) await confirm(connection, id);
      return txIds;
    },
  };
}

export type TradePlan = {
  side: "buy" | "sell";
  out: number; // tokens for a buy, ZEC for a sell
  minOut: number;
  execute: () => Promise<string>;
};

async function poolFor(raydium: Awaited<ReturnType<typeof load>>, mint: PublicKey) {
  const poolId = getPdaLaunchpadPoolId(LAUNCHPAD_PROGRAM, mint, ZEC).publicKey;
  return raydium.launchpad.getRpcPoolInfo({ poolId });
}

const GRADUATED = "This coin has graduated to its own Raydium pool: trade it in the Terminal.";

/** Buys a coin on its bonding curve with ZEC. */
async function planBuyRaw(s: Signer, mint: string, zecIn: number, slippageBps: number): Promise<TradePlan> {
  const connection = rpcConnection();
  const raydium = await load(connection, s);
  const mintA = new PublicKey(mint);
  const poolInfo = await poolFor(raydium, mintA);
  if (poolInfo.status !== 0) throw new Error(GRADUATED);
  const built = await raydium.launchpad.buyToken({
    programId: LAUNCHPAD_PROGRAM,
    mintA,
    mintB: ZEC,
    poolInfo,
    configInfo: poolInfo.configInfo,
    platformFeeRate: await platformFeeRate(connection, poolInfo.platformId),
    txVersion: TxVersion.V0,
    buyAmount: zec(zecIn),
    slippage: new BN(slippageBps),
    computeBudgetConfig: { units: 400_000, microLamports: 50_000 },
  });
  return {
    side: "buy",
    out: built.extInfo.decimalOutAmount.toNumber(),
    minOut: built.extInfo.minDecimalOutAmount.toNumber(),
    execute: async () => {
      const { txId } = await built.execute({ sendAndConfirm: false });
      await confirm(connection, txId);
      return txId;
    },
  };
}

/** Sells a coin back into its bonding curve for ZEC. */
async function planSellRaw(s: Signer, mint: string, tokensIn: number, slippageBps: number): Promise<TradePlan> {
  const connection = rpcConnection();
  const raydium = await load(connection, s);
  const mintA = new PublicKey(mint);
  const poolInfo = await poolFor(raydium, mintA);
  if (poolInfo.status !== 0) throw new Error(GRADUATED);
  const built = await raydium.launchpad.sellToken({
    programId: LAUNCHPAD_PROGRAM,
    mintA,
    mintB: ZEC,
    poolInfo,
    configInfo: poolInfo.configInfo,
    platformFeeRate: await platformFeeRate(connection, poolInfo.platformId),
    txVersion: TxVersion.V0,
    sellAmount: new BN(Math.floor(tokensIn * 1e6).toString()),
    slippage: new BN(slippageBps),
    computeBudgetConfig: { units: 400_000, microLamports: 50_000 },
  });
  const out = Number(built.extInfo.outAmount.toString()) / 10 ** ZEC_DECIMALS;
  return {
    side: "sell",
    out,
    minOut: out * (1 - slippageBps / 10_000),
    execute: async () => {
      const { txId } = await built.execute({ sendAndConfirm: false });
      await confirm(connection, txId);
      return txId;
    },
  };
}

async function tokenBalance(connection: Connection, owner: PublicKey, mint: string): Promise<number> {
  const accs = await connection.getParsedTokenAccountsByOwner(owner, { mint: new PublicKey(mint) });
  return accs.value.reduce((t, a) => t + Number(a.account.data.parsed?.info?.tokenAmount?.uiAmount ?? 0), 0);
}

export async function balances(owner: PublicKey, mint?: string): Promise<{ sol: number; zec: number; tokens: number }> {
  const connection = rpcConnection();
  const [lamports, z, t] = await Promise.all([
    connection.getBalance(owner),
    tokenBalance(connection, owner, ZEC_MINT),
    mint ? tokenBalance(connection, owner, mint) : Promise.resolve(0),
  ]);
  return { sol: lamports / 1e9, zec: z, tokens: t };
}

// Public entry points: the same plans, with the SDK's errors turned into plain sentences.
function guard<P extends { execute: () => Promise<R> }, R>(plan: P): P {
  const run = plan.execute;
  return { ...plan, execute: () => run().catch((e) => { throw friendly(e); }) };
}
export const planLaunch = (s: Signer, input: LaunchInput) => planLaunchRaw(s, input).then(guard, (e) => { throw friendly(e); });
export const planBuy = (s: Signer, mint: string, zecIn: number, slippageBps: number) =>
  planBuyRaw(s, mint, zecIn, slippageBps).then(guard, (e) => { throw friendly(e); });
export const planSell = (s: Signer, mint: string, tokensIn: number, slippageBps: number) =>
  planSellRaw(s, mint, tokensIn, slippageBps).then(guard, (e) => { throw friendly(e); });
