import { NextResponse } from "next/server";
import { fetchCoin } from "@/lib/raydium-api";

export async function GET(_req: Request, { params }: { params: Promise<{ mint: string }> }) {
  const { mint } = await params;
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint)) {
    return NextResponse.json({ error: "bad mint" }, { status: 400 });
  }
  const coin = await fetchCoin(mint);
  if (!coin) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ coin });
}
