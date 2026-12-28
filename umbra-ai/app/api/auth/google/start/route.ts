import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { route } from "@/lib/route";
import { buildAuthUrl, OAUTH_COOKIE } from "@/lib/auth/google";

export const dynamic = "force-dynamic";

export const GET = route("/api/auth/google/start", async () => {
  if (!config.google.enabled) return NextResponse.redirect(`${config.appUrl}/?login=google-off`);
  const { url, cookie } = await buildAuthUrl();
  const res = NextResponse.redirect(url);
  res.cookies.set(OAUTH_COOKIE, cookie, {
    httpOnly: true,
    secure: config.appUrl.startsWith("https://"),
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: 600,
  });
  return res;
});
