import "server-only";
import { verifyMessage, getAddress, isAddress } from "viem";
import { ed25519 } from "@noble/curves/ed25519.js";
import bs58 from "bs58";
import { randomToken } from "../crypto";
import { config } from "../config";
import { ROBINHOOD_CHAIN } from "../chain";

/**
 * Sign-in with a wallet. The server issues a one-time message (EIP-4361 /
 * "Sign-In with Ethereum" format, or its Solana equivalent); the wallet signs
 * it; we verify the signature. No transaction, no gas, no approval. Only an
 * HMAC of the address is stored.
 */

type Challenge = { chain: "evm" | "solana"; address: string; message: string; exp: number };
const challenges = new Map<string, Challenge>();

export function normalizeAddress(chain: "evm" | "solana", address: string) {
  if (chain === "evm") {
    if (!isAddress(address, { strict: false })) return null;
    return getAddress(address);
  }
  try {
    const bytes = bs58.decode(address);
    return bytes.length === 32 ? address : null;
  } catch {
    return null;
  }
}

export function createChallenge(chain: "evm" | "solana", address: string) {
  const nonce = randomToken(12).replace(/[^a-zA-Z0-9]/g, "").slice(0, 16).padEnd(8, "0");
  const url = new URL(config.appUrl);
  const issued = new Date();
  const exp = new Date(issued.getTime() + 5 * 60 * 1000);
  const message =
    chain === "evm"
      ? `${url.host} wants you to sign in with your Ethereum account:
${address}

Sign in to ${config.appName} on ${ROBINHOOD_CHAIN.name}. This signature sends no transaction and costs no gas.

URI: ${url.origin}
Version: 1
Chain ID: ${ROBINHOOD_CHAIN.id}
Nonce: ${nonce}
Issued At: ${issued.toISOString()}
Expiration Time: ${exp.toISOString()}`
      : `${url.host} wants you to sign in with your Solana account:
${address}

Sign in to ${config.appName}. This signature sends no transaction and costs no fees.

URI: ${url.origin}
Nonce: ${nonce}
Issued At: ${issued.toISOString()}
Expiration Time: ${exp.toISOString()}`;
  challenges.set(nonce, { chain, address, message, exp: exp.getTime() });
  return { nonce, message };
}

export async function verifyChallenge(nonce: string, signature: string) {
  const ch = challenges.get(nonce);
  challenges.delete(nonce); // single use
  if (!ch || ch.exp < Date.now()) return null;
  try {
    if (ch.chain === "evm") {
      if (!/^0x[0-9a-fA-F]+$/.test(signature)) return null;
      const ok = await verifyMessage({ address: ch.address as `0x${string}`, message: ch.message, signature: signature as `0x${string}` });
      return ok ? ch : null;
    }
    const sig = signature.startsWith("b64:") ? Buffer.from(signature.slice(4), "base64") : bs58.decode(signature);
    const ok = ed25519.verify(sig, new TextEncoder().encode(ch.message), bs58.decode(ch.address));
    return ok ? ch : null;
  } catch {
    return null;
  }
}

const sweep = setInterval(() => {
  const now = Date.now();
  for (const [k, v] of challenges) if (v.exp < now) challenges.delete(k);
}, 60_000);
sweep.unref?.();
