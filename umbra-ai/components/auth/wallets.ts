"use client";
import bs58 from "bs58";

/** Browser-side wallet helpers. Signing a text message only: never a transaction. */

export type Eip1193 = { request: (a: { method: string; params?: unknown[] }) => Promise<unknown> };
export type WalletOption = { id: string; name: string; icon?: string; provider: Eip1193 };

/** EIP-6963: every installed EVM wallet announces itself; we list them all. */
export function discoverEvmWallets(timeoutMs = 400): Promise<WalletOption[]> {
  return new Promise((resolve) => {
    const found = new Map<string, WalletOption>();
    const onAnnounce = (e: Event) => {
      const d = (e as CustomEvent).detail as { info: { uuid: string; name: string; icon: string; rdns: string }; provider: Eip1193 };
      if (d?.info && d.provider) found.set(d.info.rdns || d.info.uuid, { id: d.info.rdns || d.info.uuid, name: d.info.name, icon: d.info.icon, provider: d.provider });
    };
    window.addEventListener("eip6963:announceProvider", onAnnounce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    setTimeout(() => {
      window.removeEventListener("eip6963:announceProvider", onAnnounce);
      const legacy = (window as unknown as { ethereum?: Eip1193 }).ethereum;
      if (!found.size && legacy) found.set("injected", { id: "injected", name: "Wallet del navegador", provider: legacy });
      resolve([...found.values()]);
    }, timeoutMs);
  });
}

async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Error ${r.status}`);
  return j as T;
}

function toHex(s: string) {
  return "0x" + Array.from(new TextEncoder().encode(s), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function signInEvm(provider: Eip1193) {
  const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
  const address = accounts?.[0];
  if (!address) throw new Error("La wallet no ha compartido ninguna cuenta.");
  const chainHex = (await provider.request({ method: "eth_chainId" }).catch(() => "0x1")) as string;
  const { nonce, message } = await post<{ nonce: string; message: string }>("/api/auth/wallet/challenge", {
    chain: "evm",
    address,
    chainId: Number.parseInt(chainHex, 16) || 1,
  });
  const signature = (await provider.request({ method: "personal_sign", params: [toHex(message), address] })) as string;
  await post("/api/auth/wallet/verify", { nonce, signature });
}

type SolanaProvider = {
  connect: () => Promise<{ publicKey: { toString(): string } }>;
  signMessage: (m: Uint8Array, enc?: string) => Promise<{ signature: Uint8Array } | Uint8Array>;
  publicKey?: { toString(): string };
};

export function findSolana(): SolanaProvider | null {
  const w = window as unknown as { phantom?: { solana?: SolanaProvider }; solflare?: SolanaProvider; backpack?: SolanaProvider; solana?: SolanaProvider };
  return w.phantom?.solana || w.solflare || w.backpack || w.solana || null;
}

export async function signInSolana(p: SolanaProvider) {
  const res = await p.connect();
  const address = (res?.publicKey || p.publicKey)?.toString();
  if (!address) throw new Error("La wallet no ha compartido su clave pública.");
  const { nonce, message } = await post<{ nonce: string; message: string }>("/api/auth/wallet/challenge", { chain: "solana", address });
  const signed = await p.signMessage(new TextEncoder().encode(message), "utf8");
  const sig = signed instanceof Uint8Array ? signed : signed.signature;
  await post("/api/auth/wallet/verify", { nonce, signature: bs58.encode(sig) });
}

export { post };
