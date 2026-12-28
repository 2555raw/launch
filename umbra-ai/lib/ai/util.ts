import "server-only";

/** True when the URL points at this machine or a private network address. */
export function isPrivateHost(url: string) {
  try {
    const h = new URL(url).hostname.replace(/^\[|\]$/g, "");
    if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".internal") || h.endsWith(".local")) return true;
    if (h === "::1" || h.startsWith("fc") || h.startsWith("fd")) return true;
    const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
    if (!m) return false;
    const [a, b] = [Number(m[1]), Number(m[2])];
    return a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  } catch {
    return false;
  }
}

/** Fetch with a timeout that also honours an outer abort signal. */
export async function fetchT(url: string, init: RequestInit & { timeoutMs?: number } = {}) {
  const ctrl = new AbortController();
  const outer = init.signal;
  const onAbort = () => ctrl.abort();
  outer?.addEventListener("abort", onAbort);
  const t = init.timeoutMs ? setTimeout(() => ctrl.abort(), init.timeoutMs) : null;
  try {
    return await fetch(url, { ...init, signal: ctrl.signal, cache: "no-store" });
  } finally {
    if (t) clearTimeout(t);
    outer?.removeEventListener("abort", onAbort);
  }
}

/** Reads a fetch body line by line. */
export async function* lines(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).replace(/\r$/, "");
        buf = buf.slice(i + 1);
        yield line;
      }
    }
    if (buf) yield buf;
  } finally {
    reader.releaseLock();
  }
}

/** Turns a push-style callback API into an async iterator. */
export function pushQueue<T>() {
  const items: T[] = [];
  let waiting: ((v: IteratorResult<T>) => void) | null = null;
  let finished = false;
  let failure: unknown = null;
  return {
    push(v: T) {
      if (waiting) {
        const w = waiting;
        waiting = null;
        w({ value: v, done: false });
      } else items.push(v);
    },
    end(err?: unknown) {
      finished = true;
      failure = err ?? null;
      if (waiting) {
        const w = waiting;
        waiting = null;
        if (failure) (w as any)(Promise.reject(failure));
        else w({ value: undefined as any, done: true });
      }
    },
    async *iterate(): AsyncGenerator<T> {
      while (true) {
        if (items.length) {
          yield items.shift()!;
          continue;
        }
        if (finished) {
          if (failure) throw failure;
          return;
        }
        const r = await new Promise<IteratorResult<T>>((res) => (waiting = res));
        if (r.done) return;
        yield r.value;
      }
    },
  };
}
