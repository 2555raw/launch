import { NextResponse } from "next/server";
import { INTENTS_API } from "@/lib/config";

export async function GET(req: Request) {
  const addr = new URL(req.url).searchParams.get("depositAddress") ?? "";
  if (!/^[0-9A-Za-z]{25,100}$/.test(addr)) return NextResponse.json({ error: "bad address" }, { status: 400 });
  const jwt = process.env.NEAR_INTENTS_JWT;
  const res = await fetch(`${INTENTS_API}/status?depositAddress=${addr}`, {
    headers: jwt ? { Authorization: `Bearer ${jwt}` } : {},
    cache: "no-store",
  });
  const j = await res.json().catch(() => ({}));
  return NextResponse.json({ status: j?.status ?? "UNKNOWN" }, { status: res.ok ? 200 : 502 });
}
