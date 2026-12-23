import { NextResponse } from "next/server";

// Stores a coin's image and its metadata JSON on IPFS through Pinata, when PINATA_JWT is set.
export async function POST(req: Request) {
  const jwt = process.env.PINATA_JWT;
  if (!jwt) return NextResponse.json({ error: "no-pinata" }, { status: 501 });

  const form = await req.formData();
  const file = form.get("image");
  const name = String(form.get("name") ?? "").slice(0, 32);
  const symbol = String(form.get("symbol") ?? "").slice(0, 10);
  const description = String(form.get("description") ?? "").slice(0, 500);
  const website = String(form.get("website") ?? "").slice(0, 120);
  const twitter = String(form.get("twitter") ?? "").slice(0, 120);
  const telegram = String(form.get("telegram") ?? "").slice(0, 120);

  if (!(file instanceof Blob) || file.size === 0) return NextResponse.json({ error: "no image" }, { status: 400 });
  if (file.size > 4 * 1024 * 1024) return NextResponse.json({ error: "image over 4 MB" }, { status: 400 });
  if (!/^image\/(png|jpe?g|gif|webp)$/.test(file.type)) return NextResponse.json({ error: "png, jpg, gif or webp" }, { status: 400 });

  const up = new FormData();
  up.append("file", file, `${symbol || "coin"}.${file.type.split("/")[1]}`);
  const imgRes = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
    method: "POST",
    headers: { Authorization: `Bearer ${jwt}` },
    body: up,
  });
  if (!imgRes.ok) return NextResponse.json({ error: "image upload failed" }, { status: 502 });
  const image = `https://gateway.pinata.cloud/ipfs/${(await imgRes.json()).IpfsHash}`;

  const meta = {
    name,
    symbol,
    description,
    image,
    createdOn: "https://sombra.fun",
    ...(website && { website }),
    ...(twitter && { twitter }),
    ...(telegram && { telegram }),
  };
  const metaRes = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
    method: "POST",
    headers: { Authorization: `Bearer ${jwt}`, "content-type": "application/json" },
    body: JSON.stringify({ pinataContent: meta, pinataMetadata: { name: `${symbol}.json` } }),
  });
  if (!metaRes.ok) return NextResponse.json({ error: "metadata upload failed" }, { status: 502 });
  const uri = `https://gateway.pinata.cloud/ipfs/${(await metaRes.json()).IpfsHash}`;
  return NextResponse.json({ uri, image });
}
