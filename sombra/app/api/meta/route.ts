import { NextResponse } from "next/server";

// Metadata without storage: the JSON is rebuilt from the URL itself, so the URI that goes
// on chain is the whole record. Used when there is no Pinata key. Metaplex caps a URI at
// 200 characters, which the launch form checks before signing.
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const image = p.get("i") ?? "";
  if (!/^https:\/\//.test(image)) return NextResponse.json({ error: "image must be https" }, { status: 400 });
  return NextResponse.json(
    {
      name: (p.get("n") ?? "").slice(0, 32),
      symbol: (p.get("s") ?? "").slice(0, 10),
      description: (p.get("d") ?? "").slice(0, 200),
      image,
      createdOn: "https://sombra.fun",
    },
    { headers: { "cache-control": "public, max-age=31536000, immutable" } },
  );
}
