"use client";

import { PublicKey, SystemProgram, TransactionMessage, VersionedTransaction, ComputeBudgetProgram } from "@solana/web3.js";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { ZEC_DECIMALS, ZEC_MINT } from "./config";
import { confirm, rpcConnection, type Signer } from "./launchlab";

export type Route = "zcash-to-zec" | "zcash-to-sol" | "zec-to-zcash" | "sol-to-zcash";
export type Quote = {
  depositAddress: string | null;
  amountIn: string;
  amountOut: string;
  amountOutUsd: string;
  timeEstimate: number;
  deadline: string;
  confidential: boolean;
};

export async function quote(route: Route, amountBase: bigint, recipient: string, refundTo: string, dry = false): Promise<Quote> {
  const res = await fetch("/api/intents/quote", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ route, amount: amountBase.toString(), recipient, refundTo, dry }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error ?? "Quote failed");
  return j as Quote;
}

export async function status(depositAddress: string): Promise<string> {
  const res = await fetch(`/api/intents/status?depositAddress=${encodeURIComponent(depositAddress)}`);
  const j = await res.json().catch(() => ({}));
  return j.status ?? "UNKNOWN";
}

export const toBase = (n: number, decimals: number) => BigInt(Math.round(n * 10 ** decimals));

/** Sends ZEC (SPL) or SOL from the signer to a NEAR Intents deposit address on Solana. */
export async function sendToDeposit(s: Signer, asset: "zec" | "sol", amount: number, depositAddress: string): Promise<string> {
  const connection = rpcConnection();
  const to = new PublicKey(depositAddress);
  const ixs = [ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 50_000 })];
  if (asset === "sol") {
    ixs.push(SystemProgram.transfer({ fromPubkey: s.publicKey, toPubkey: to, lamports: Math.round(amount * 1e9) }));
  } else {
    const mint = new PublicKey(ZEC_MINT);
    const fromAta = getAssociatedTokenAddressSync(mint, s.publicKey);
    const toAta = getAssociatedTokenAddressSync(mint, to, true);
    ixs.push(
      createAssociatedTokenAccountIdempotentInstruction(s.publicKey, toAta, to, mint),
      createTransferCheckedInstruction(fromAta, mint, toAta, s.publicKey, toBase(amount, ZEC_DECIMALS), ZEC_DECIMALS),
    );
  }
  const { blockhash } = await connection.getLatestBlockhash("finalized");
  const msg = new TransactionMessage({ payerKey: s.publicKey, recentBlockhash: blockhash, instructions: ixs }).compileToV0Message();
  const [signed] = await s.signAll([new VersionedTransaction(msg)]);
  const sig = await connection.sendRawTransaction(signed.serialize(), { skipPreflight: false, maxRetries: 3 });
  await confirm(connection, sig);
  return sig;
}
