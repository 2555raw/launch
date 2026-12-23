import { NextResponse } from "next/server";

// Raydium's SDK asks api-v3.raydium.io for token info. It asks here instead (see urlConfigs in
// lib/launchlab.ts), so the browser never contacts Raydium directly.
const ALLOWED = new Set(["mint/ids", "main/version", "main/chain-time", "main/info"]);

export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const p = path.join("/");
  if (!ALLOWED.has(p)) return NextResponse.json({ success: false, msg: "not proxied" }, { status: 404 });
  const qs = new URL(req.url).search;
  const res = await fetch(`https://api-v3.raydium.io/${p}${qs}`, { next: { revalidate: 60 } }).catch(() => null);
  if (!res) return NextResponse.json({ success: false }, { status: 502 });
  return new NextResponse(await res.text(), { status: res.status, headers: { "content-type": "application/json" } });
}
