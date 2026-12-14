"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";

export type NewsItem = {
  id: string; title: string; summary: string; url: string; image: string | null;
  source: string; source_name: string; lang: "es" | "en"; author: string | null;
  published_at: number; coins: string[]; topics: string[]; stale: boolean;
};
export type NewsSource = {
  id: string; name: string; lang: string; site: string; ok: boolean; error: string | null;
  count: number; last_ok_age_s: number | null;
};
export type NewsResp = { available: boolean; fetched_at: number; sources: NewsSource[]; items: NewsItem[] };

/** Hora (segundos) de la última vez que abriste News. Lo que sea más nuevo se marca como «Nuevo». */
export const SEEN_KEY = "hq.news.seen";
export const readSeen = () => {
  if (typeof window === "undefined") return 0;
  const v = Number(localStorage.getItem(SEEN_KEY));
  return Number.isFinite(v) ? v : 0;
};
export const markSeen = (t = Date.now() / 1000) => {
  localStorage.setItem(SEEN_KEY, String(t));
  window.dispatchEvent(new Event("hq-news-seen"));
};

export function useNews(query: string, everyMs = 60_000) {
  const [data, setData] = useState<NewsResp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api<NewsResp>(`/news${query}`));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudieron cargar las noticias");
    } finally {
      setLoading(false);
    }
  }, [query]);
  useEffect(() => {
    load();
    const t = setInterval(load, everyMs);
    return () => clearInterval(t);
  }, [load, everyMs]);
  return { data, error, loading, reload: load };
}

/** Número de titulares publicados después de tu última visita a News (para la insignia del menú). */
export function useUnreadNews() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let dead = false;
    const check = async () => {
      try {
        const r = await api<NewsResp>("/news?limit=100");
        const seen = readSeen();
        if (!dead) setN(seen ? r.items.filter((x) => x.published_at > seen).length : 0);
      } catch { /* sin conexión: no hay insignia */ }
    };
    check();
    const t = setInterval(check, 180_000);
    const reset = () => setN(0);
    window.addEventListener("hq-news-seen", reset);
    return () => { dead = true; clearInterval(t); window.removeEventListener("hq-news-seen", reset); };
  }, []);
  return n;
}

export function since(ts: number, now = Date.now() / 1000) {
  const m = Math.max(0, Math.round((now - ts) / 60));
  if (m < 1) return "ahora";
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h} h`;
  return new Date(ts * 1000).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
}
