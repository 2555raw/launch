import type { Metadata } from "next";
import LaunchForm from "@/components/LaunchForm";

export const metadata: Metadata = { title: "Launch" };

export default function LaunchPage() {
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="with-friend"><img className="friend" src="/friend-pink.png" alt="" width={56} height={56} />Launch a coin</h1>
          <p>Name it, give it a picture, and sign once. It trades in ZEC from its first block.</p>
        </div>
      </div>
      <LaunchForm hasPinata={!!process.env.PINATA_JWT} />
    </>
  );
}
