import { NextResponse, type NextRequest } from "next/server";

/**
 * Security headers for every response, with a per-request nonce so the
 * Content-Security-Policy can forbid inline scripts that we did not emit.
 */
export function middleware(req: NextRequest) {
  // With a custom domain in APP_URL, send visitors of the default
  // *.up.railway.app address there, so sign-in always runs on one origin.
  // The health check path is left alone.
  const canonical = process.env.APP_URL ? new URL(process.env.APP_URL) : null;
  const host = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").split(":")[0];
  if (
    canonical &&
    !canonical.hostname.endsWith(".up.railway.app") &&
    host.endsWith(".up.railway.app") &&
    req.nextUrl.pathname !== "/api/auth/methods"
  ) {
    return NextResponse.redirect(new URL(req.nextUrl.pathname + req.nextUrl.search, canonical.origin), 308);
  }

  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV !== "production";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws:" : ""}`,
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");

  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);

  // Cheap gate for private pages; the page itself checks the session in the database.
  const isPrivate = req.nextUrl.pathname.startsWith("/chat");
  const hasCookie = req.cookies.has("umbra_sid") || req.cookies.has("__Host-umbra_sid");
  const res =
    isPrivate && !hasCookie
      ? NextResponse.redirect(new URL("/?login=1", req.url))
      : NextResponse.next({ request: { headers } });

  res.headers.set("Content-Security-Policy", csp);
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  res.headers.set("Cross-Origin-Resource-Policy", "same-origin");
  res.headers.set("Permissions-Policy", "camera=(), geolocation=(), payment=(), usb=(), microphone=(self), interest-cohort=()");
  if (!dev) res.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  if (isPrivate) res.headers.set("Cache-Control", "no-store");
  return res;
}

export const config = {
  matcher: [{ source: "/((?!_next/static|_next/image|favicon.ico|icon.svg).*)" }],
};
