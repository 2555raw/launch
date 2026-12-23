"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ConnectionProvider, WalletProvider, useWallet } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { Keypair, type VersionedTransaction } from "@solana/web3.js";
import bs58 from "bs58";
import type { Signer } from "@/lib/launchlab";
// The adapter's stylesheet, minus its Google Fonts import, so no request leaves for Google.
import "./wallet-adapter.css";

// A burner wallet: a keypair made in this browser and kept only in its localStorage.
// It signs without pop-ups and is never tied to the user's own wallet unless they fund it from there.
const KEY = "sombra.burner.v1";
const MODE = "sombra.mode.v1";
type Mode = "burner" | "wallet";

type Ctx = {
  mode: Mode;
  setMode: (m: Mode) => void;
  burner: Keypair | null;
  newBurner: () => void;
  burnBurner: () => void;
  exportBurner: () => string | null;
  importBurner: (secret: string) => void;
  signer: Signer | null;
};

const SignerCtx = createContext<Ctx | null>(null);

function SignerProvider({ children }: { children: ReactNode }) {
  const wallet = useWallet();
  const [burner, setBurner] = useState<Keypair | null>(null);
  const [mode, setModeState] = useState<Mode>("burner");

  useEffect(() => {
    try {
      const s = localStorage.getItem(KEY);
      if (s) setBurner(Keypair.fromSecretKey(bs58.decode(s)));
      const m = localStorage.getItem(MODE);
      if (m === "wallet" || m === "burner") setModeState(m);
    } catch {
      /* a broken entry just means no burner */
    }
  }, []);

  const setMode = useCallback((m: Mode) => {
    setModeState(m);
    localStorage.setItem(MODE, m);
  }, []);

  const newBurner = useCallback(() => {
    const kp = Keypair.generate();
    localStorage.setItem(KEY, bs58.encode(kp.secretKey));
    setBurner(kp);
    setMode("burner");
  }, [setMode]);

  const burnBurner = useCallback(() => {
    localStorage.removeItem(KEY);
    setBurner(null);
  }, []);

  const exportBurner = useCallback(() => (burner ? bs58.encode(burner.secretKey) : null), [burner]);

  const importBurner = useCallback((secret: string) => {
    const kp = Keypair.fromSecretKey(bs58.decode(secret.trim()));
    localStorage.setItem(KEY, bs58.encode(kp.secretKey));
    setBurner(kp);
    setMode("burner");
  }, [setMode]);

  const signer = useMemo<Signer | null>(() => {
    if (mode === "burner" && burner) {
      return {
        publicKey: burner.publicKey,
        signAll: async (txs: VersionedTransaction[]) => {
          for (const tx of txs) tx.sign([burner]);
          return txs;
        },
      };
    }
    if (mode === "wallet" && wallet.publicKey && wallet.signAllTransactions) {
      const signAll = wallet.signAllTransactions;
      return { publicKey: wallet.publicKey, signAll: (txs) => signAll(txs) };
    }
    return null;
  }, [mode, burner, wallet.publicKey, wallet.signAllTransactions]);

  const value = { mode, setMode, burner, newBurner, burnBurner, exportBurner, importBurner, signer };
  return <SignerCtx.Provider value={value}>{children}</SignerCtx.Provider>;
}

// Outside the provider (static prerendering, e.g. the 404 page) there is simply no wallet.
const NO_SIGNER: Ctx = {
  mode: "burner",
  setMode: () => {},
  burner: null,
  newBurner: () => {},
  burnBurner: () => {},
  exportBurner: () => null,
  importBurner: () => {},
  signer: null,
};

export function useSigner(): Ctx {
  return useContext(SignerCtx) ?? NO_SIGNER;
}

export default function Providers({ children }: { children: ReactNode }) {
  // The connection here is only used by the wallet adapter itself; Sombra's own calls go
  // through rpcConnection() in lib/launchlab.ts.
  const endpoint = typeof window === "undefined" ? "http://localhost:3000/api/rpc" : `${window.location.origin}/api/rpc`;
  return (
    <ConnectionProvider endpoint={endpoint}>
      {/* Wallets that follow the Wallet Standard (Phantom, Solflare, Backpack…) are found on their own. */}
      <WalletProvider wallets={[]} autoConnect={false}>
        <WalletModalProvider>
          <SignerProvider>{children}</SignerProvider>
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
