import type { Metadata } from "next";
import Terminal from "@/components/Terminal";

export const metadata: Metadata = { title: "Terminal" };

export default async function TerminalPage({ searchParams }: { searchParams: Promise<{ mint?: string }> }) {
  const { mint } = await searchParams;
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="with-friend"><img className="friend" src="/friend-green.png" alt="" width={56} height={56} />Terminal</h1>
          <p>Any token Jupiter routes, with ZEC or SOL. For coins that have graduated to their own pool.</p>
        </div>
      </div>
      <Terminal mint={mint && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint) ? mint : undefined} />
    </>
  );
}
