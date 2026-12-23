"use client";

import Link from "next/link";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useSigner } from "./Providers";
import { short } from "@/lib/format";

// Shows whichever wallet signs right now: the burner, or a connected Phantom / Solflare.
export default function WalletPill() {
  const { mode, burner } = useSigner();
  if (mode === "burner") {
    return burner ? (
      <Link href="/pad/wallet" className="nav-chip nav-wallet" title="Burner wallet">
        <span className="dot" aria-hidden /> Burner {short(burner.publicKey.toBase58())}
      </Link>
    ) : (
      <Link href="/pad/wallet" className="nav-chip nav-wallet">Connect wallet</Link>
    );
  }
  return <WalletMultiButton />;
}
