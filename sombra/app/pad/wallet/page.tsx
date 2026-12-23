import type { Metadata } from "next";
import WalletManager from "@/components/WalletManager";

export const metadata: Metadata = { title: "Wallet" };

export default function WalletPage() {
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="with-friend"><img className="friend" src="/friend-purple.png" alt="" width={56} height={56} />Wallet</h1>
          <p>A burner that only exists in this browser. Fund it from Zcash, send it home to Zcash.</p>
        </div>
      </div>
      <WalletManager />
    </>
  );
}
