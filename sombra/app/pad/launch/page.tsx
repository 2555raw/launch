import type { Metadata } from "next";
import LaunchForm from "@/components/LaunchForm";

export const metadata: Metadata = { title: "Launch" };

export default function LaunchPage() {
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="lp-title">Launch a token</h1>
          <p className="lp-lead">Name it, give it a picture, and sign once. Your token trades against ZEC from its first block on Raydium LaunchLab:
          793.1M of the 1B supply is sold on a bonding curve, and at 12 ZEC raised it moves to its own Raydium pool with the liquidity locked.</p>
        </div>
      </div>
      <LaunchForm hasPinata={!!process.env.PINATA_JWT} />
    </>
  );
}
