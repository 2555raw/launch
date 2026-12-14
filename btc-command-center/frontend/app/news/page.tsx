"use client";
/* eslint-disable @next/next/no-img-element -- miniaturas de los propios medios (dominios variables) */
import { useEffect, useMemo, useRef, useState } from "react";
import { Empty, PageHead } from "@/components/hq/ui";
import { markSeen, readSeen, since, useNews, type NewsItem } from "@/lib/news";

const COINS = ["BTC", "ETH", "SOL", "XRP", "BNB", "HYPE"];
const LANGS = [["", "Todas"], ["es", "Español"], ["en", "English"]] as const;
const BREAKING_S = 3600;

export default function NewsPage() {
  const [lang, setLang] = useState("");
  const [coin, setCoin] = useState("");
  const [src, setSrc] = useState("");
  const [q, setQ] = useState("");
  const [qDeb, setQDeb] = useState("");
  const [prevSeen, setPrevSeen] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => { const t = setTimeout(() => setQDeb(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now() / 1000), 30_000); return () => clearInterval(t); }, []);

  const query = useMemo(() => {
    const p = new URLSearchParams({ limit: "150" });
    if (lang) p.set("lang", lang);
    if (coin) p.set("coin", coin);
    if (qDeb) p.set("q", qDeb);
    if (src) p.set("source", src);
    return `?${p}`;
  }, [lang, coin, qDeb, src]);
  const { data, error, loading, reload } = useNews(query);

  // la visita anterior marca qué es «Nuevo»; esta visita queda guardada como vista
  const firstSeen = useRef<number | null>(null);
  useEffect(() => {
    if (firstSeen.current === null) firstSeen.current = readSeen();  // una sola lectura aunque el efecto se repita
    setPrevSeen(firstSeen.current);
    markSeen();
  }, []);
  useEffect(() => { if (data) markSeen(); }, [data]);

  const items = data?.items ?? [];
  const fresh = prevSeen ? items.filter((x) => x.published_at > prevSeen).length : 0;
  const groups = useMemo(() => {
    const g: [string, NewsItem[]][] = [["Última hora", []], ["Hoy", []], ["Ayer", []], ["Antes", []]];
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const t0 = today.getTime() / 1000;
    for (const it of items.slice(1)) {
      const i = now - it.published_at < BREAKING_S ? 0 : it.published_at >= t0 ? 1 : it.published_at >= t0 - 86400 ? 2 : 3;
      g[i][1].push(it);
    }
    return g.filter(([, l]) => l.length);
  }, [items, now]);
  const down = data?.sources.filter((s) => !s.ok) ?? [];

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
      <div className="min-w-0">
        <PageHead title="News" sub="Titulares de última hora, tal cual los publica cada medio. Se actualiza solo cada minuto.">
          <button className="btn !min-h-8 text-xs" onClick={reload} disabled={loading}>{loading ? "Actualizando…" : "Actualizar"}</button>
        </PageHead>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-line p-0.5 text-xs">
            {LANGS.map(([v, l]) => (
              <button key={v} onClick={() => setLang(v)}
                className={`rounded-md px-2.5 py-1 ${lang === v ? "bg-white/[.08] text-ink" : "text-mut hover:text-ink"}`}>{l}</button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1">
            {["", ...COINS].map((c) => (
              <button key={c || "all"} onClick={() => setCoin(c)}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${coin === c ? "border-white/30 bg-white/[.07] text-ink" : "border-line text-mut hover:text-ink"}`}>
                {c || "Todas"}
              </button>
            ))}
          </div>
          <input className="field !min-h-8 min-w-0 flex-1 text-xs sm:max-w-56" placeholder="Buscar en titulares…" value={q}
            onChange={(e) => setQ(e.target.value)} aria-label="Buscar noticias" />
        </div>

        {fresh > 0 && (
          <div className="hq-pop mb-4 flex items-center gap-2 rounded-xl border border-pink/30 bg-pink/[.07] px-3 py-2 text-sm">
            <span className="h-2 w-2 rounded-full bg-pink" />
            <b>{fresh}</b> {fresh === 1 ? "noticia nueva" : "noticias nuevas"} desde tu última visita
          </div>
        )}
        {error && !data && <Empty>Noticias no disponibles: {error}</Empty>}
        {data && !data.available && <Empty>Ningún medio responde ahora mismo. Las noticias no están disponibles; no se muestra nada inventado.</Empty>}
        {data?.available && !items.length && <Empty>No hay titulares con ese filtro.</Empty>}
        {!data && !error && <Empty>Cargando titulares…</Empty>}

        {items[0] && <Lead it={items[0]} isNew={!!prevSeen && items[0].published_at > prevSeen} now={now} />}
        {groups.map(([label, list]) => (
          <section key={label} className="mt-5">
            <h2 className={`mb-2 flex items-center gap-2 text-xs font-semibold tracking-wide uppercase ${label === "Última hora" ? "text-pink" : "text-mut"}`}>
              {label === "Última hora" && <span className="hq-glow h-1.5 w-1.5 rounded-full bg-pink" />}{label}
              <span className="font-normal normal-case text-mut">· {list.length}</span>
            </h2>
            <ol className="hq-card divide-y divide-white/[.04]">
              {list.map((it) => <Row key={it.id} it={it} isNew={!!prevSeen && it.published_at > prevSeen} now={now} />)}
            </ol>
          </section>
        ))}
      </div>

      <aside className="space-y-3 xl:sticky xl:top-4 xl:self-start">
        <div className="hq-card p-3">
          <div className="mb-2 flex items-center text-xs font-semibold text-mut uppercase">Fuentes
            {src && <button className="ml-auto text-[10px] font-normal normal-case hover:text-ink" onClick={() => setSrc("")}>ver todas</button>}
          </div>
          <ul className="space-y-1.5 text-xs">
            {(data?.sources ?? []).map((s) => (
              <li key={s.id} className="flex items-start gap-2">
                <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${s.ok ? "bg-up" : s.count ? "bg-amber" : "bg-down"}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <button className={`truncate font-medium hover:underline ${src === s.id ? "text-pink" : s.ok ? "" : "text-mut"}`}
                      onClick={() => setSrc(src === s.id ? "" : s.id)} aria-pressed={src === s.id}
                      title={src === s.id ? "Quitar filtro" : `Ver solo ${s.name}`}>{s.name}</button>
                    <span className="rounded bg-white/5 px-1 text-[9px] text-mut uppercase">{s.lang}</span>
                    <span className="ml-auto text-[10px] text-mut">{s.count}</span>
                  </div>
                  {!s.ok && (
                    <div className="text-[10px] text-mut">
                      No disponible ({s.error}){s.count ? ` · copia de hace ${Math.round((s.last_ok_age_s ?? 0) / 60)} min` : ""}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {data && <div className="mt-3 border-t border-white/[.05] pt-2 text-[10px] text-mut">
            Comprobado {since(data.fetched_at, now)} · {down.length ? `${down.length} sin respuesta` : "todas responden"}
          </div>}
        </div>
        <p className="px-1 text-[11px] leading-relaxed text-mut">
          Son los titulares y entradillas de los feeds RSS públicos de cada medio, sin resumir ni reescribir con IA.
          Al hacer clic abres la noticia completa en su web. Las etiquetas de moneda se ponen buscando su nombre en el titular.
          IRIS y el resto de agentes con el grupo «Noticias» leen estas mismas fuentes.
        </p>
      </aside>
    </div>
  );
}

function Meta({ it, isNew, now }: { it: NewsItem; isNew: boolean; now: number }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-mut">
      {isNew && <span className="rounded bg-pink px-1.5 text-[10px] font-bold text-white">NUEVO</span>}
      {now - it.published_at < BREAKING_S && <span className="rounded bg-pink/15 px-1.5 text-[10px] font-bold text-pink">ÚLTIMA HORA</span>}
      <span className="font-medium text-ink/80">{it.source_name}</span>
      <span>·</span>
      <time dateTime={new Date(it.published_at * 1000).toISOString()}
        title={new Date(it.published_at * 1000).toLocaleString("es-ES")}>{since(it.published_at, now)}</time>
      {it.stale && <span title="Este medio no responde ahora; es la última copia recibida">· copia antigua</span>}
      {it.coins.slice(0, 4).map((c) => <span key={c} className="rounded bg-white/[.06] px-1 text-[10px] text-ink/80">{c}</span>)}
      {it.topics.slice(0, 2).map((t) => <span key={t} className="rounded border border-white/10 px-1 text-[10px]">{t}</span>)}
    </div>
  );
}

function Lead({ it, isNew, now }: { it: NewsItem; isNew: boolean; now: number }) {
  return (
    <a href={it.url} target="_blank" rel="noopener noreferrer"
      className="hq-card group flex flex-col overflow-hidden transition hover:border-white/20 sm:flex-row">
      {it.image && (
        <img src={it.image} alt="" loading="lazy" referrerPolicy="no-referrer"
          className="h-44 w-full object-cover opacity-90 transition group-hover:opacity-100 sm:h-auto sm:w-72" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
        <Meta it={it} isNew={isNew} now={now} />
        <h3 className="text-lg leading-snug font-semibold group-hover:underline">{it.title}</h3>
        {it.summary && <p className="line-clamp-3 text-sm text-ink/70">{it.summary}</p>}
        <span className="mt-auto text-[11px] text-mut">Leer en {it.source_name} ↗</span>
      </div>
    </a>
  );
}

function Row({ it, isNew, now }: { it: NewsItem; isNew: boolean; now: number }) {
  return (
    <li>
      <a href={it.url} target="_blank" rel="noopener noreferrer"
        className={`group flex gap-3 px-3 py-3 transition hover:bg-white/[.025] ${isNew ? "bg-pink/[.035]" : ""}`}>
        <div className="min-w-0 flex-1">
          <Meta it={it} isNew={isNew} now={now} />
          <h3 className="mt-1 text-[15px] leading-snug font-medium group-hover:underline">{it.title}</h3>
          {it.summary && <p className="mt-0.5 line-clamp-2 text-[13px] text-ink/60">{it.summary}</p>}
        </div>
        {it.image && (
          <img src={it.image} alt="" loading="lazy" referrerPolicy="no-referrer"
            className="hidden h-16 w-24 shrink-0 rounded-lg object-cover opacity-85 sm:block" />
        )}
      </a>
    </li>
  );
}
