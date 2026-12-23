"use client";

import { BaseWalletMultiButton } from "@solana/wallet-adapter-react-ui";

const LABELS = {
  "change-wallet": "Change wallet",
  connecting: "Connecting…",
  "copy-address": "Copy address",
  copied: "Copied",
  disconnect: "Disconnect",
  "has-wallet": "Connect",
  "no-wallet": "Connect wallet",
} as const;

// The wallet adapter's button with Zelly's wording.
export default function ConnectButton() {
  return <BaseWalletMultiButton labels={LABELS} />;
}
