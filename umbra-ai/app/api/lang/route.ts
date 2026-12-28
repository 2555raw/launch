import { z } from "zod";
import { json } from "@/lib/http";
import { route } from "@/lib/route";
import { LANG_COOKIE } from "@/lib/i18n";
import { config } from "@/lib/config";

export const dynamic = "force-dynamic";
const Body = z.object({ lang: z.enum(["en", "zh"]) });

/** Stores the interface language as a preference cookie. Holds only "en" or "zh". */
export const POST = route("/api/lang", async (req) => {
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Invalid request" }, 400);
  const res = json({ ok: true, lang: p.data.lang });
  const secure = config.appUrl.startsWith("https://");
  res.headers.append(
    "set-cookie",
    `${LANG_COOKIE}=${p.data.lang}; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly${secure ? "; Secure" : ""}`,
  );
  return res;
});
