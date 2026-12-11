// Browser wallet discovery (EIP-6963, with window.ethereum as fallback) and the calls the swap needs.
import { useCallback, useEffect, useState } from "react";
import { decodeFunctionResult, encodeFunctionData, erc20Abi, type Hex } from "viem";

export type Eip1193 = {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
  on?(event: string, cb: (...a: unknown[]) => void): void;
  removeListener?(event: string, cb: (...a: unknown[]) => void): void;
};
export type WalletInfo = { uuid: string; name: string; icon: string; rdns: string };
export type DiscoveredWallet = { info: WalletInfo; provider: Eip1193 };

declare global {
  interface Window {
    ethereum?: Eip1193;
  }
}

/** Every wallet extension that announces itself, plus window.ethereum if none does. */
export function useDiscoveredWallets() {
  const [wallets, setWallets] = useState<DiscoveredWallet[]>([]);
  useEffect(() => {
    const onAnnounce = (e: Event) => {
      const detail = (e as CustomEvent<DiscoveredWallet>).detail;
      setWallets((prev) => (prev.some((w) => w.info.uuid === detail.info.uuid) ? prev : [...prev, detail]));
    };
    window.addEventListener("eip6963:announceProvider", onAnnounce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    const fallback = window.setTimeout(() => {
      setWallets((prev) =>
        prev.length || !window.ethereum
          ? prev
          : [{ info: { uuid: "injected", name: "Browser wallet", icon: "", rdns: "injected" }, provider: window.ethereum }],
      );
    }, 400);
    return () => {
      window.removeEventListener("eip6963:announceProvider", onAnnounce);
      window.clearTimeout(fallback);
    };
  }, []);
  return wallets;
}

const toHex = (n: number | bigint) => `0x${n.toString(16)}`;

/** Connected account, current chain and helpers bound to the chosen wallet. */
export function useWallet() {
  const [wallet, setWallet] = useState<DiscoveredWallet | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);

  useEffect(() => {
    const p = wallet?.provider;
    if (!p?.on) return;
    const onAccounts = (a: unknown) => setAccount((a as string[])[0] ?? null);
    const onChain = (c: unknown) => setChainId(Number(c));
    p.on("accountsChanged", onAccounts);
    p.on("chainChanged", onChain);
    return () => {
      p.removeListener?.("accountsChanged", onAccounts);
      p.removeListener?.("chainChanged", onChain);
    };
  }, [wallet]);

  const connect = useCallback(async (w: DiscoveredWallet) => {
    const accounts = (await w.provider.request({ method: "eth_requestAccounts" })) as string[];
    const chain = (await w.provider.request({ method: "eth_chainId" })) as string;
    setWallet(w);
    setAccount(accounts[0] ?? null);
    setChainId(Number(chain));
  }, []);

  const disconnect = useCallback(() => {
    setWallet(null);
    setAccount(null);
    setChainId(null);
  }, []);

  const switchChain = useCallback(
    async (id: number) => {
      if (!wallet || chainId === id) return;
      await wallet.provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: toHex(id) }] });
      setChainId(id);
    },
    [wallet, chainId],
  );

  const call = useCallback(
    async (to: string, data: Hex) =>
      (await wallet!.provider.request({ method: "eth_call", params: [{ to, data }, "latest"] })) as Hex,
    [wallet],
  );

  /** Balance of a token (or the native coin) for the connected account, on the wallet's current chain. */
  const balanceOf = useCallback(
    async (token: string, native: boolean): Promise<bigint> => {
      if (!wallet || !account) return 0n;
      if (native) return BigInt((await wallet.provider.request({ method: "eth_getBalance", params: [account, "latest"] })) as string);
      const data = encodeFunctionData({ abi: erc20Abi, functionName: "balanceOf", args: [account as Hex] });
      return decodeFunctionResult({ abi: erc20Abi, functionName: "balanceOf", data: await call(token, data) });
    },
    [wallet, account, call],
  );

  const allowance = useCallback(
    async (token: string, spender: string): Promise<bigint> => {
      const data = encodeFunctionData({ abi: erc20Abi, functionName: "allowance", args: [account as Hex, spender as Hex] });
      return decodeFunctionResult({ abi: erc20Abi, functionName: "allowance", data: await call(token, data) });
    },
    [account, call],
  );

  const sendTransaction = useCallback(
    async (tx: { to: string; data: string; value?: string; gas?: string }) =>
      (await wallet!.provider.request({
        method: "eth_sendTransaction",
        params: [{ from: account, to: tx.to, data: tx.data, value: tx.value ?? "0x0", ...(tx.gas ? { gas: tx.gas } : {}) }],
      })) as string,
    [wallet, account],
  );

  const approve = useCallback(
    (token: string, spender: string, amount: bigint) =>
      sendTransaction({ to: token, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [spender as Hex, amount] }) }),
    [sendTransaction],
  );

  const waitForReceipt = useCallback(
    async (hash: string) => {
      for (let i = 0; i < 120; i++) {
        const r = (await wallet!.provider.request({ method: "eth_getTransactionReceipt", params: [hash] })) as { status: string } | null;
        if (r) {
          if (r.status !== "0x1") throw new Error("The transaction was reverted.");
          return;
        }
        await new Promise((res) => setTimeout(res, 2500));
      }
      throw new Error("Timed out waiting for confirmation.");
    },
    [wallet],
  );

  return { wallet, account, chainId, connect, disconnect, switchChain, balanceOf, allowance, approve, sendTransaction, waitForReceipt };
}
