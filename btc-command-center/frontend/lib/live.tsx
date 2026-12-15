"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { Account, Alert, Coin } from "./types";

type Toast = Alert & { id: number; ts: number };

type Live = {
  connected: boolean;          // WebSocket abierto
  stale: boolean;              // sin tick en más de 8 s
  reason: string | null;       // motivo si el backend no tiene datos
  price: { last: number; mark: number; price_ok: boolean } | null;
  prevLast: number | null;
  account: Account | null;
  markets: Coin[];
  marketsAt: number | null;    // cuándo llegaron los últimos precios (ms)
  toasts: Toast[];
  history: Toast[];
  dismiss: (id: number) => void;
  notify: (a: Alert) => void;
};

const Ctx = createContext<Live | null>(null);

function wsUrl() {
  if (process.env.NEXT_PUBLIC_WS_URL) return process.env.NEXT_PUBLIC_WS_URL;
  const { protocol, hostname, host, port } = window.location;
  const wsProto = protocol === "https:" ? "wss" : "ws";
  // en desarrollo (Next en :3000) el backend está en :8000; publicada, todo va por el mismo dominio
  return port === "3000" ? `${wsProto}://${hostname}:8000/ws` : `${wsProto}://${host}/ws`;
}

export function LiveProvider({ children }: { children: React.ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [lastTick, setLastTick] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [reason, setReason] = useState<string | null>(null);
  const [price, setPrice] = useState<Live["price"]>(null);
  const [prevLast, setPrevLast] = useState<number | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [markets, setMarkets] = useState<Coin[]>([]);
  const [marketsAt, setMarketsAt] = useState<number | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [history, setHistory] = useState<Toast[]>([]);
  const seq = useRef(0);

  const notify = useCallback((a: Alert) => {
    const t = { ...a, id: ++seq.current, ts: Date.now() };
    setHistory((h) => [t, ...h].slice(0, 50));
    if (a.level !== "info" || a.kind === "limit_filled") {
      setToasts((x) => [t, ...x].slice(0, 4));
      setTimeout(() => setToasts((x) => x.filter((y) => y.id !== t.id)), 9000);
    }
  }, []);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let retry: ReturnType<typeof setTimeout>;
    let alive = true;
    const open = () => {
      ws = new WebSocket(wsUrl());
      ws.onopen = () => setConnected(true);
      ws.onclose = () => {
        setConnected(false);
        if (alive) retry = setTimeout(open, 2000);
      };
      ws.onmessage = (ev) => {
        const m = JSON.parse(ev.data);
        if (m.type === "hq") { // eventos del AI Headquarters: los recoge HQProvider
          window.dispatchEvent(new CustomEvent("hq", { detail: m }));
          return;
        }
        if (m.type === "status") {
          setReason(m.reason);
          return;
        }
        if (m.type !== "tick") return;
        setReason(null);
        setLastTick(Date.now());
        setPrice((p) => {
          if (p) setPrevLast(p.last);
          return m.price;
        });
        setAccount(m.account);
        if (m.markets) { setMarkets(m.markets); setMarketsAt(Date.now()); }
        for (const a of m.alerts as Alert[]) notify(a);
      };
    };
    open();
    // precios de las criptos al instante, sin esperar al primer envío del WebSocket
    fetch("/api/markets").then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (d && alive) setMarkets((m) => { if (m.length) return m; setMarketsAt(Date.now() - (d.age_s ?? 0) * 1000); return d.coins; });
    }).catch(() => {});
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      alive = false;
      clearTimeout(retry);
      clearInterval(t);
      ws?.close();
    };
  }, [notify]);

  const stale = !lastTick || now - lastTick > 8000;
  return (
    <Ctx.Provider value={{ connected, stale, reason, price, prevLast, account, markets, marketsAt, toasts, history, notify,
      dismiss: (id) => setToasts((x) => x.filter((y) => y.id !== id)) }}>
      {children}
    </Ctx.Provider>
  );
}

export function useLive() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLive fuera de LiveProvider");
  return v;
}

/** Carga periódica de un endpoint REST, con estado de error explícito. */
export function usePoll<T>(path: string, ms: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    try {
      const { api } = await import("./api");
      setData(await api<T>(path));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    load();
    const t = setInterval(load, ms);
    return () => clearInterval(t);
  }, [load, ms]);
  return { data, error, loading, reload: load };
}
