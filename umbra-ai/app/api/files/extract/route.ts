import { json } from "@/lib/http";
import { route } from "@/lib/route";
import { getSessionUser } from "@/lib/session";
import { rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
const MAX = 15 * 1024 * 1024;

/**
 * Extracts the text of a PDF in memory and returns it. The file is never
 * written to disk; its bytes are dropped when this function returns.
 */
export const POST = route("/api/files/extract", async (req) => {
  const user = await getSessionUser();
  if (!user) return json({ error: "No autorizado" }, 401);
  if (!rateLimit(`pdf:${user.id}`, 30, 3600_000).ok) return json({ error: "Demasiados archivos. Espera un poco." }, 429);
  const len = Number(req.headers.get("content-length") || 0);
  if (len > MAX) return json({ error: "El PDF supera 15 MB." }, 413);
  const buf = new Uint8Array(await req.arrayBuffer());
  if (buf.length > MAX) return json({ error: "El PDF supera 15 MB." }, 413);
  if (!(buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46)) return json({ error: "No es un PDF válido." }, 400);
  try {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(buf);
    const { totalPages, text } = await extractText(pdf, { mergePages: true });
    await (pdf as unknown as { destroy?: () => Promise<void> }).destroy?.();
    buf.fill(0);
    return json({ pages: totalPages, text: String(text).slice(0, 400_000) });
  } catch {
    return json({ error: "No se pudo leer el PDF." }, 422);
  }
});
