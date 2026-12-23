import { NextResponse } from "next/server";

const BASE = "https://launch-history-v1.raydium.io";

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const kind = p.get("kind");
  const poolId = p.get("poolId") ?? "";
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(poolId)) return NextResponse.json({ rows: [] }, { status: 400 });
  const url =
    kind === "kline"
      ? `${BASE}/kline?poolId=${poolId}&interval=15m&limit=200`
      : `${BASE}/trade?poolId=${poolId}&limit=30`;
  const res = await fetch(url, { next: { revalidate: 10 } }).catch(() => null);
  const j = res && res.ok ? await res.json().catch(() => ({})) : {};
  return NextResponse.json({ rows: j?.data?.rows ?? [] });
}
