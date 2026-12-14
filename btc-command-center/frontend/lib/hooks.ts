"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { useLive } from "./live";
import type { Signal } from "./types";

/** Señal de BARK: se pide al backend (motor de reglas), nunca se inventa en el navegador. */
export function useBarkSignal(autoMs = 0) {
  const [signal, setSignal] = useState<Signal | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ask = useCallback(async () => {
    setLoading(true);
    try {
      setSignal(await api<Signal>("/bark/signal"));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (!autoMs) return;
    ask();
    const t = setInterval(ask, autoMs);
    return () => clearInterval(t);
  }, [ask, autoMs]);
  return { signal, loading, error, ask };
}

/** Historial corto del precio en vivo (para pantallas y sparklines). */
export function usePriceHistory(max = 90) {
  const { price } = useLive();
  const ref = useRef<number[]>([]);
  const [hist, setHist] = useState<number[]>([]);
  useEffect(() => {
    if (!price) return;
    ref.current = [...ref.current, price.last].slice(-max);
    setHist(ref.current);
  }, [price, max]);
  return hist;
}
