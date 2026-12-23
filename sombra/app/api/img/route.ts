// Coin images are fetched by Sombra's server, so opening a page never sends your IP
// to an IPFS gateway or a coin creator's host.
const MAX = 3 * 1024 * 1024;

function allowed(u: URL): boolean {
  if (u.protocol !== "https:") return false;
  const h = u.hostname;
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) return false;
  if (/^[\d.]+$/.test(h) || h.includes(":")) return false; // no IP literals
  return true;
}

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("u") ?? "";
  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return new Response("bad url", { status: 400 });
  }
  if (!allowed(target)) return new Response("not allowed", { status: 400 });
  const res = await fetch(target, { redirect: "follow", next: { revalidate: 86400 } }).catch(() => null);
  if (!res || !res.ok) return new Response("not found", { status: 404 });
  const type = res.headers.get("content-type") ?? "";
  if (!/^image\/(png|jpe?g|gif|webp|avif|svg\+xml)/.test(type)) return new Response("not an image", { status: 415 });
  const buf = await res.arrayBuffer();
  if (buf.byteLength > MAX) return new Response("too large", { status: 413 });
  return new Response(buf, {
    headers: {
      "content-type": type,
      "cache-control": "public, max-age=86400, s-maxage=604800",
      // An SVG served from here must not run scripts.
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}
