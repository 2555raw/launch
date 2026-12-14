export class ApiError extends Error {
  constructor(public status: number, public errors: string[]) { super(errors.join("; ")); }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api${path}`, { ...init, headers: { "content-type": "application/json", ...init?.headers },
      cache: "no-store" });
  } catch {
    throw new ApiError(0, ["No hay conexión con el backend. ¿Está arrancado en el puerto 8000?"]);
  }
  const body = await r.json().catch(() => null);
  if (!r.ok) {
    const d = body?.detail;
    const errors = Array.isArray(d?.errors) ? d.errors : typeof d === "string" ? [d]
      : Array.isArray(d) ? d.map((x: { msg: string }) => x.msg) : [d?.reason ?? `Error ${r.status}`];
    throw new ApiError(r.status, errors);
  }
  return body as T;
}

export const post = <T,>(path: string, data?: unknown) => api<T>(path, { method: "POST", body: JSON.stringify(data ?? {}) });

export const usd = (v: number | null | undefined, d = 2) =>
  v == null || Number.isNaN(v) ? "—" : v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

export const px = (v: number | null | undefined) => {
  if (v == null) return "—";
  const d = v >= 1000 ? 1 : v >= 1 ? 3 : 5;
  return v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
};

export const pct = (v: number | null | undefined, d = 2) => (v == null ? "—" : `${v >= 0 ? "+" : ""}${v.toFixed(d)} %`);

export const sign = (v: number) => (v > 0 ? "text-up" : v < 0 ? "text-down" : "text-mut");
