import { config } from "@/lib/config";
import { ROADMAP } from "@/lib/roadmap";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** RSS feed of shipped roadmap items. */
export function GET() {
  const base = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const items = ROADMAP.filter((i) => i.status === "shipped")
    .map((i) => `<item><title>${esc(i.title)}</title><description>${esc(i.desc)}</description><category>${esc(i.product)}</category><link>${base}/roadmap#changelog</link><guid isPermaLink="false">${esc(`${i.month}:${i.title}`)}</guid>${i.date ? `<pubDate>${new Date(`${i.date}T12:00:00Z`).toUTCString()}</pubDate>` : ""}</item>`)
    .join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(config.appName)} changelog</title><link>${base}/roadmap</link><description>What shipped in ${esc(config.appName)}.</description>${items}</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
