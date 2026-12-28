import "server-only";
import { NextResponse } from "next/server";
import { newRequestId, techLog } from "./log";
import { forbidden, sameOrigin } from "./http";

type Handler = (req: Request, ctx: { rid: string }) => Promise<Response>;

/** Wraps a route: CSRF check for writes, error handling, and one content-free log line. */
export function route(name: string, handler: Handler, opts: { csrf?: boolean } = {}) {
  return async (req: Request) => {
    const rid = newRequestId();
    const t0 = Date.now();
    let res: Response;
    if ((opts.csrf ?? req.method !== "GET") && !sameOrigin(req)) {
      res = forbidden();
    } else {
      try {
        res = await handler(req, { rid });
      } catch (e) {
        console.error(`[${name}] rid=${rid}`, e instanceof Error ? e.name : "error");
        res = NextResponse.json({ error: "Internal error" }, { status: 500 });
      }
    }
    res.headers.set("X-Request-Id", rid);
    if (!res.headers.has("Cache-Control")) res.headers.set("Cache-Control", "no-store");
    const len = Number(req.headers.get("content-length") || 0) || undefined;
    // Streaming responses log themselves when they finish.
    if (!res.headers.get("x-umbra-stream")) techLog({ rid, method: req.method, route: name, status: res.status, ms: Date.now() - t0, inBytes: len });
    return res;
  };
}
