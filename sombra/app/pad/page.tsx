import type { Metadata } from "next";
import CoinList from "@/components/CoinList";
import { BRAND } from "@/lib/config";

export const metadata: Metadata = { title: "Coins" };

export default function CoinsPage() {
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="with-friend"><img className="friend" src="/friend-orange.png" alt="" width={56} height={56} />Coins</h1>
          <p>Every coin launched on {BRAND}, priced in ZEC.</p>
        </div>
      </div>
      <CoinList />
    </>
  );
}
