import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { config } from "@/lib/config";
import { subjectHash } from "@/lib/crypto";
import { clientKey } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { route } from "@/lib/route";
import { createSession, findOrCreateUser } from "@/lib/session";
import { finishAuth, OAUTH_COOKIE } from "@/lib/auth/google";

export const dynamic = "force-dynamic";

export const GET = route("/api/auth/google/callback", async (req) => {
  const u = new URL(req.url);
  const jar = await cookies();
  const cookie = jar.get(OAUTH_COOKIE)?.value;
  jar.delete({ name: OAUTH_COOKIE, path: "/api/auth/google" });
  const fail = (msg: string) => NextResponse.redirect(`${config.appUrl}/?login=error&msg=${encodeURIComponent(msg)}`);
  if (!config.google.enabled) return fail("Google no está configurado en este servidor.");
  if (!rateLimit(`gcb:${clientKey(req)}`, 20, 15 * 60 * 1000).ok) return fail("Demasiados intentos.");
  const code = u.searchParams.get("code");
  const state = u.searchParams.get("state");
  if (!code || !state) return fail("Has cancelado el acceso con Google.");
  try {
    const sub = await finishAuth(code, state, cookie);
    const user = findOrCreateUser("google", subjectHash("google", sub));
    if (!user) return fail("El registro de cuentas nuevas está desactivado.");
    await createSession(user.id);
    return NextResponse.redirect(`${config.appUrl}/chat`);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "No se pudo completar el acceso con Google.");
  }
}, { csrf: false });
