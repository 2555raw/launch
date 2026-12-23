import { NextResponse } from "next/server";
import { ASSET_SOL, ASSET_ZEC_SOLANA, ASSET_ZEC_ZCASH, INTENTS_API } from "@/lib/config";

// Asks NEAR Intents 1Click for a one-time deposit address. With NEAR_INTENTS_JWT set the
// swap settles confidentially (on NEAR's private shard); without it, publicly.
const ROUTES = {
  "zcash-to-zec": { origin: ASSET_ZEC_ZCASH, dest: ASSET_ZEC_SOLANA },
  "zcash-to-sol": { origin: ASSET_ZEC_ZCASH, dest: ASSET_SOL },
  "zec-to-zcash": { origin: ASSET_ZEC_SOLANA, dest: ASSET_ZEC_ZCASH },
  "sol-to-zcash": { origin: ASSET_SOL, dest: ASSET_ZEC_ZCASH },
} as const;
type Route = keyof typeof ROUTES;

const SOLANA = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const ZCASH = /^(t1|t3|u1)[0-9A-Za-z]{30,}$/;

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as {
    route?: Route; amount?: string; recipient?: string; refundTo?: string; dry?: boolean;
  } | null;
  if (!b || !b.route || !(b.route in ROUTES)) return NextResponse.json({ error: "unknown route" }, { status: 400 });
  if (!b.amount || !/^\d+$/.test(b.amount)) return NextResponse.json({ error: "amount in base units" }, { status: 400 });

  const toZcash = b.route.endsWith("zcash");
  const recipientOk = toZcash ? ZCASH.test(b.recipient ?? "") : SOLANA.test(b.recipient ?? "");
  const refundOk = toZcash ? SOLANA.test(b.refundTo ?? "") : ZCASH.test(b.refundTo ?? "");
  if (!recipientOk) return NextResponse.json({ error: toZcash ? "Enter a Zcash address (t1…, t3… or u1…)." : "bad Solana address" }, { status: 400 });
  if (!refundOk) return NextResponse.json({ error: toZcash ? "bad Solana refund address" : "Enter a Zcash refund address (t1…, t3… or u1…)." }, { status: 400 });

  const jwt = process.env.NEAR_INTENTS_JWT;
  const { origin, dest } = ROUTES[b.route];
  const body = {
    dry: !!b.dry,
    swapType: "EXACT_INPUT",
    slippageTolerance: 100,
    originAsset: origin,
    depositType: "ORIGIN_CHAIN",
    destinationAsset: dest,
    amount: b.amount,
    refundTo: b.refundTo,
    refundType: "ORIGIN_CHAIN",
    recipient: b.recipient,
    recipientType: "DESTINATION_CHAIN",
    deadline: new Date(Date.now() + 2 * 3600_000).toISOString(),
    ...(jwt ? { confidentiality: "basic" } : {}),
  };
  const res = await fetch(`${INTENTS_API}/quote`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}) },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) return NextResponse.json({ error: j?.message ?? `NEAR Intents ${res.status}` }, { status: 502 });
  const q = j.quote ?? {};
  return NextResponse.json({
    depositAddress: q.depositAddress ?? null,
    amountIn: q.amountInFormatted,
    amountOut: q.amountOutFormatted,
    minAmountOut: q.minAmountOut,
    amountOutUsd: q.amountOutUsd,
    timeEstimate: q.timeEstimate,
    deadline: q.deadline ?? body.deadline,
    confidential: !!jwt,
  });
}
