import { NextResponse } from "next/server";
import { fetchCoins, SORTS, type Sort } from "@/lib/raydium-api";

export const revalidate = 15;

export async function GET(req: Request) {
  const s = new URL(req.url).searchParams.get("sort") as Sort | null;
  const sort: Sort = s && SORTS.includes(s) ? s : "lastTrade";
  try {
    const coins = await fetchCoins(sort, 60);
    return NextResponse.json({ coins });
  } catch (e) {
    return NextResponse.json({ coins: [], error: String(e) }, { status: 502 });
  }
}
