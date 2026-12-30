import "server-only";
import { NextResponse } from "next/server";
import { config } from "./config";
import { sha256 } from "./crypto";

/** CSRF defence for state-changing requests: the Origin (or Sec-Fetch-Site) must be this site. */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (origin) {
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    try {
      const o = new URL(origin);
      if (o.origin === new URL(config.appUrl).origin) return true;
      if (host && o.host === host) return true;
    } catch {}
    return false;
  }
  const site = req.headers.get("sec-fetch-site");
  return site === "same-origin";
}

/** A one-way hash of the client IP, used only as a rate-limit key in memory. */
export function clientKey(req: Request) {
  let ip = "unknown";
  if (config.trustProxy) {
    // The proxy in front of us sets X-Real-IP and appends the client to
    // X-Forwarded-For. The first X-Forwarded-For entry comes from the client
    // and can be anything, so it is never used.
    const xff = (req.headers.get("x-forwarded-for") || "").split(",").map((s) => s.trim()).filter(Boolean);
    ip = req.headers.get("x-real-ip")?.trim() || xff[xff.length - 1] || ip;
  }
  return sha256(`ip:${ip}`).slice(0, 24);
}

export function json(data: unknown, init: number | ResponseInit = 200) {
  const res = NextResponse.json(data, typeof init === "number" ? { status: init } : init);
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export function forbidden(msg = "Origin not allowed") {
  return json({ error: msg }, 403);
}
