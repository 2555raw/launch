"use client";
// Portada: la página de producto de AI Headquarters. Todo lo que se ve son datos reales del proyecto
// (oficina, agentes, aprobaciones, mercado y noticias); si algo no está disponible, se dice.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { HQOffice } from "@/components/hq/HQOffice";
import { Avatar, StatePill } from "@/components/hq/ui";
import { MarketSection, openPalette } from "@/components/home/Market";
import { Reveal, useScrollProgress } from "@/components/ui/Reveal";
import { useHQ } from "@/lib/hq";
import { useLive } from "@/lib/live";
import { since, useNews } from "@/lib/news";

const SECTIONS = [["mercado", "Mercado"], ["agentes", "Agentes"], ["aprobaciones", "Aprobaciones"], ["noticias", "Noticias"], ["privacidad", "Privacidad"]] as const;

const I = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5",
  bubble: "M4 5h16v11H9l-5 4z",
  shield: "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7zM8.5 12l2.5 2.5 4.5-5",
  check: "M5 12.5l4.5 4.5L19 7",
  cpu: "M7 7h10v10H7zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  key: "M14 10a4 4 0 1 0-3.5 4L12 15.5V18h2.5v2H17v-3.2zM8.5 9.5h.01",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 4l16 16",
  power: "M12 3v8M6.3 7.5a8 8 0 1 0 11.4 0",
};
const Glyph = ({ d, className = "h-5 w-5" }: { d: string; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);

export default function Home() {
  const router = useRouter();
  const { data: hq } = useHQ();
  const { markets } = useLive();
  const { data: news } = useNews("?limit=3", 120_000);
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [onDark, setOnDark] = useState(true);
  const [frameRef, p] = useScrollProgress<HTMLDivElement>();
  useEffect(() => {
    const on = () => {
      setScrolled(window.scrollY > 44);
      // la barra de producto toma el tono de la sección que tiene debajo
      const ln = document.querySelector<HTMLElement>(".localnav");
      const y = ln ? ln.getBoundingClientRect().bottom + 1 : 53;
      const under = [...document.querySelectorAll<HTMLElement>("[data-nav]")].find((el) => {
        const r = el.getBoundingClientRect();
        return r.top <= y && r.bottom > y;
      });
      setOnDark(under ? under.dataset.nav === "dark" : true);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => { document.body.style.overflow = menu ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [menu]);

  const pending = hq?.approvals.length ?? 0;
  const live = markets.filter((c) => c.available).length;
  const sourcesOk = news?.sources.filter((s) => s.ok).length;
  const agents = hq?.agents ?? [];
  const scale = 0.86 + Math.min(p * 1.6, 1) * 0.14;

  return (
    <div className="apple min-h-screen bg-black text-[#1d1d1f]">
      {/* navegación global */}
      <header className={`globalnav ${menu ? "open" : ""}`}>
        <div className="mx-auto flex h-11 max-w-[1024px] items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 text-[13px] font-semibold text-[#f5f5f7]" aria-label="AI Headquarters, inicio">
            <span className="grid h-[18px] w-[18px] place-items-center rounded-[5px] bg-[#f5f5f7] font-pixel text-[10px] text-black">H</span>
          </Link>
          <nav className="hidden items-center gap-9 md:flex" aria-label="Secciones">
            {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} className="gn-link">{label}</a>)}
            <Link href="/news" className="gn-link">News</Link>
            <Link href="/trading" className="gn-link">Trading</Link>
          </nav>
          <div className="flex items-center gap-5">
            <button onClick={openPalette} className="gn-link" aria-label="Buscar una cripto"><Glyph d={I.search} className="h-[15px] w-[15px]" /></button>
            <button onClick={() => setMenu((m) => !m)} className="gn-link md:hidden" aria-label={menu ? "Cerrar menú" : "Abrir menú"} aria-expanded={menu}>
              <span className="burger"><span /><span /></span>
            </button>
          </div>
        </div>
        {menu && (
          <nav className="gn-menu md:hidden" aria-label="Menú">
            {[...SECTIONS.map(([id, l]) => [`#${id}`, l] as const), ["/news", "News"] as const, ["/trading", "Trading"] as const, ["/overview", "Abrir HQ"] as const].map(([h, l], i) => (
              <a key={h} href={h} onClick={() => setMenu(false)} style={{ animationDelay: `${60 + i * 35}ms` }}>{l}</a>
            ))}
          </nav>
        )}
      </header>

      {/* navegación local del producto */}
      <div className={`localnav ${scrolled ? "stuck" : ""} ${onDark ? "dark" : ""}`}>
        <div className="mx-auto flex h-[52px] max-w-[1024px] items-center px-4 sm:px-6">
          <a href="#top" className="display text-[19px] font-semibold tracking-[-.01em] sm:text-[21px]">AI Headquarters</a>
          <div className="ml-auto flex items-center gap-6">
            <a href="#mercado" className="hidden text-[12px] opacity-80 transition-opacity hover:opacity-100 sm:inline">Mercado</a>
            <a href="#agentes" className="hidden text-[12px] opacity-80 transition-opacity hover:opacity-100 sm:inline">Agentes</a>
            <Link href="/overview" className="pill pill-blue pill-sm">Abrir HQ</Link>
          </div>
        </div>
      </div>

      <main id="top">
        {/* hero */}
        <section data-nav="dark" className="hero bg-black pt-20 pb-24 text-center text-[#f5f5f7] sm:pt-28">
          <div className="mx-auto max-w-[980px] px-6">
            <p className="hero-in text-[17px] font-semibold text-neon sm:text-[21px]" style={{ animationDelay: "60ms" }}>Tu oficina de agentes de IA</p>
            <h1 className="hero-in display hero-title mt-2" style={{ animationDelay: "120ms" }}>AI Headquarters</h1>
            <p className="hero-in display mx-auto mt-5 max-w-[700px] text-[21px] leading-[1.24] font-semibold tracking-[.004em] text-[#86868b] sm:text-[28px]"
              style={{ animationDelay: "220ms" }}>
              Diez agentes. Un mercado que nunca duerme. <span className="text-[#f5f5f7]">Y la última palabra, siempre tuya.</span>
            </p>
            <div className="hero-in mt-9 flex flex-wrap items-center justify-center gap-x-8 gap-y-4" style={{ animationDelay: "320ms" }}>
              <Link href="/overview" className="pill pill-blue">Abrir HQ</Link>
              <a href="#mercado" className="link-more text-[17px] text-[#2997ff]">Ver el mercado</a>
            </div>
          </div>

          <div ref={frameRef} className="hero-in mx-auto mt-16 max-w-[1100px] px-4 sm:mt-20 sm:px-6" style={{ animationDelay: "420ms" }}>
            <div className="device" style={{ transform: `scale(${scale})` }}>
              <div className="device-bar"><span /><span /><span /><em>Office — en directo</em></div>
              <div className="bg-[#0b0d16]">
                <HQOffice selected={null} onSelect={(id) => id && router.push(`/agents?id=${id}`)} compact />
              </div>
            </div>
            <p className="mt-6 text-[12px] text-[#86868b]">La oficina que ves es la real: cada agente se mueve según lo que está haciendo ahora mismo. Toca uno para conocerlo.</p>
          </div>

          {/* cifras reales */}
          <div className="mx-auto mt-20 grid max-w-[980px] grid-cols-2 gap-y-10 px-6 sm:grid-cols-4">
            <Stat value={agents.length || "—"} label="agentes especializados" delay={0} />
            <Stat value={live || "—"} label="criptos en tiempo real" delay={80} />
            <Stat value={sourcesOk ?? "—"} label="medios de noticias conectados" delay={160} />
            <Stat value={0} label="acciones sensibles sin tu aprobación" delay={240} />
          </div>
        </section>

        {/* mercado */}
        <section id="mercado" data-nav="light" className="section bg-white">
          <div className="mx-auto max-w-[1024px] px-4 sm:px-6">
            <Heading eyebrow="Mercado" title={<>El mercado.<br />En directo.</>}
              sub="Precios reales de OKX actualizados cada pocos segundos, con la evolución de las últimas 24 horas. Si la conexión cae, te lo decimos." />
            <div className="mt-16"><MarketSection /></div>
          </div>
        </section>

        {/* agentes */}
        <section id="agentes" data-nav="light" className="section bg-[#f5f5f7]">
          <div className="mx-auto max-w-[1024px] px-4 sm:px-6">
            <Heading eyebrow="Agentes" title={<>Diez especialistas.<br />Un solo equipo.</>}
              sub="Cada agente tiene su despacho, su especialidad, su memoria y sus herramientas. Hablan entre ellos, se piden ayuda y trabajan por su cuenta." />
            <div className="mt-16 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-5">
              {agents.map((a, i) => (
                <Reveal key={a.id} delay={(i % 5) * 70}>
                  <Link href={`/agents?id=${a.id}`} className="apple-card lift group flex h-full flex-col items-center px-3 pt-7 pb-6 text-center">
                    <span className="grid h-16 w-16 place-items-center rounded-[20px] bg-[#0b0d16] shadow-[0_8px_24px_-10px_rgba(0,0,0,.45)] transition-transform duration-500 group-hover:scale-[1.06]">
                      <Avatar id={a.id} look={a.look} size={44} color={a.color} />
                    </span>
                    <span className="mt-4 text-[17px] font-semibold tracking-[-.01em]">{a.name}</span>
                    <span className="mt-0.5 line-clamp-2 min-h-[34px] text-[13px] leading-snug text-[#6e6e73]">{a.specialty}</span>
                    <span className="mt-3 [&>span]:!border-black/10 [&>span]:!bg-white"><StatePill state={a.status} demo={a.status_demo} small /></span>
                  </Link>
                </Reveal>
              ))}
              {!agents.length && <p className="col-span-full text-center text-[15px] text-[#86868b]">Conectando con el HQ…</p>}
            </div>
            <Reveal className="mt-12 text-center"><Link href="/agents" className="link-more text-[17px] text-[#0066cc]">Configura sus especialidades</Link></Reveal>
          </div>
        </section>

        {/* aprobaciones */}
        <section id="aprobaciones" data-nav="dark" className="section bg-black text-[#f5f5f7]">
          <div className="mx-auto max-w-[1024px] px-4 sm:px-6">
            <Heading dark eyebrow="Aprobaciones" title={<>Nada se ejecuta<br />sin tu permiso.</>}
              sub="Cuando un agente quiere hacer algo importante, levanta la mano. Tú ves quién lo pide, qué quiere hacer y por qué. Y decides." />
            <div className="mt-16 grid gap-4 md:grid-cols-3">
              <Feature dark icon={I.bubble} title="Te lo pide en la oficina." delay={0}
                text="Una burbuja aparece sobre el agente con APROBAR y RECHAZAR. Y una tarjeta flotante te sigue por toda la app." />
              <Feature dark icon={I.shield} title="Doble confirmación." delay={90}
                text="Las acciones de riesgo alto piden un segundo paso. Una decisión, una ejecución: nunca dos veces." />
              <Feature dark icon={I.cpu} title="Validación determinista." delay={180}
                text="Antes de pedirte nada, el backend comprueba la acción con reglas fijas. La IA nunca ejecuta una orden por sí sola." />
            </div>
            <Reveal className="mt-14 flex flex-col items-center gap-4 text-center">
              <p className="text-[17px] text-[#86868b]">
                {hq ? (pending ? <>Ahora mismo hay <span className="font-semibold text-pink">{pending} {pending === 1 ? "aprobación pendiente" : "aprobaciones pendientes"}</span>.</> : "Ahora mismo no hay nada esperando tu aprobación.") : "Conectando con el HQ…"}
              </p>
              <Link href="/approvals" className="pill pill-light">Ver aprobaciones</Link>
            </Reveal>
          </div>
        </section>

        {/* noticias */}
        <section id="noticias" data-nav="light" className="section bg-white">
          <div className="mx-auto max-w-[1024px] px-4 sm:px-6">
            <Heading eyebrow="Noticias" title={<>Lo último.<br />Al momento.</>}
              sub="Titulares de siete medios cripto, en español e inglés, tal y como los publican. Sin reescribir. Sin inventar." />
            <div className="mt-16 grid gap-4 md:grid-cols-3">
              {(news?.items ?? []).map((n, i) => (
                <Reveal key={n.id} delay={i * 90}>
                  <a href={n.url} target="_blank" rel="noopener noreferrer" className="apple-card lift group flex h-full flex-col p-7">
                    <span className="text-[12px] font-semibold text-[#6e6e73]">{n.source_name} · {since(n.published_at)}</span>
                    <span className="display mt-3 line-clamp-4 text-[21px] leading-[1.19] font-semibold tracking-[.011em]">{n.title}</span>
                    <span className="link-more mt-auto pt-6 text-[14px] text-[#0066cc]">Leer en {n.source_name}</span>
                  </a>
                </Reveal>
              ))}
              {news && !news.items.length && <p className="col-span-full text-center text-[15px] text-[#86868b]">Las noticias no están disponibles ahora mismo.</p>}
              {!news && <p className="col-span-full text-center text-[15px] text-[#86868b]">Cargando titulares…</p>}
            </div>
            <Reveal className="mt-12 text-center"><Link href="/news" className="link-more text-[17px] text-[#0066cc]">Todas las noticias</Link></Reveal>
          </div>
        </section>

        {/* privacidad */}
        <section id="privacidad" data-nav="light" className="section bg-[#f5f5f7]">
          <div className="mx-auto max-w-[1024px] px-4 sm:px-6">
            <Reveal className="flex justify-center">
              <span className="grid h-[72px] w-[72px] place-items-center rounded-[22px] bg-white text-[#1d1d1f] shadow-[0_10px_30px_-12px_rgba(0,0,0,.25)]"><Glyph d={I.lock} className="h-9 w-9" /></span>
            </Reveal>
            <Heading eyebrow="Privacidad" title={<>Tu clave.<br />Solo tuya.</>}
              sub="Tu API Key se guarda cifrada en el backend y nunca vuelve al navegador. Tú decides qué puede hacer cada agente." />
            <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Feature icon={I.key} title="Cifrada." text="Se guarda cifrada en el servidor, con una clave maestra que no sale de tu equipo." delay={0} />
              <Feature icon={I.eye} title="Nunca expuesta." text="La interfaz solo ve los cuatro últimos caracteres. Ni una letra más." delay={80} />
              <Feature icon={I.power} title="LIVE apagado." text="El trading real está desactivado por defecto. Todo empieza en modo práctica." delay={160} />
              <Feature icon={I.check} title="Sin humo." text="Si un servicio no está conectado, se dice. Nada de datos inventados." delay={240} />
            </div>
            <Reveal className="mt-14 flex flex-col items-center gap-3 text-center">
              <span className="flex items-center gap-2 text-[15px] text-[#6e6e73]">
                <span className={`h-2 w-2 rounded-full ${hq?.ai.configured ? "bg-[#03a10e]" : "bg-[#86868b]"}`} />
                {hq ? (hq.ai.configured ? `IA conectada · ${hq.ai.model}` : "La IA todavía no está conectada.") : "Conectando…"}
              </span>
              <Link href="/settings" className="link-more text-[17px] text-[#0066cc]">{hq?.ai.configured ? "Ajustes de la IA" : "Conecta tu IA"}</Link>
            </Reveal>
          </div>
        </section>
      </main>

      {/* pie */}
      <footer className="bg-[#f5f5f7] text-[12px] text-[#6e6e73]">
        <div className="mx-auto max-w-[1024px] px-4 sm:px-6">
          <div className="space-y-2 border-t border-black/10 py-5 leading-[1.4]">
            <p>Los precios proceden de OKX (mercado spot, pares USDT ≈ USD) y las mini-gráficas usan cierres horarios de las últimas 24 horas.</p>
            <p>Las noticias son titulares de los feeds RSS públicos de cada medio. El trading funciona en modo PAPER (práctica) salvo que tú actives otra cosa.</p>
          </div>
          <div className="grid grid-cols-2 gap-8 border-t border-black/10 py-8 sm:grid-cols-4">
            <FootCol title="Headquarters" links={[["/overview", "Overview"], ["/office", "Office"], ["/agents", "Agents"], ["/tasks", "Tasks"]]} />
            <FootCol title="Decisiones" links={[["/approvals", "Approvals"], ["/chat", "AI Chat"], ["/activity", "Activity"], ["/knowledge", "Knowledge"]]} />
            <FootCol title="Mercado" links={[["/news", "News"], ["/trading", "Trading Floor"], ["/analysis", "Market Analysis"], ["/portfolio", "Portfolio"]]} />
            <FootCol title="Cuenta" links={[["/settings", "Settings"], ["/settings#ia", "IA privada"], ["/trading/agents", "Trading Agents"], ["/backtesting", "Backtesting"]]} />
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-black/10 py-5">
            <span>AI Headquarters · Command Center</span>
            <span className="sm:ml-auto">Modo PAPER · Sin datos inventados</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Heading({ eyebrow, title, sub, dark }: { eyebrow: string; title: React.ReactNode; sub: string; dark?: boolean }) {
  return (
    <div className="text-center">
      <Reveal as="p" className={`text-[17px] font-semibold ${dark ? "text-[#86868b]" : "text-[#6e6e73]"}`}>{eyebrow}</Reveal>
      <Reveal as="h2" delay={60} className="display section-title mt-2">{title}</Reveal>
      <Reveal as="p" delay={140} className={`mx-auto mt-6 max-w-[640px] text-[19px] leading-[1.42] sm:text-[21px] ${dark ? "text-[#86868b]" : "text-[#6e6e73]"}`}>{sub}</Reveal>
    </div>
  );
}

function Stat({ value, label, delay }: { value: React.ReactNode; label: string; delay: number }) {
  return (
    <Reveal delay={delay} className="text-center">
      <div className="display text-[48px] leading-none font-semibold tracking-[-.02em] text-[#f5f5f7] sm:text-[56px]">{value}</div>
      <div className="mt-2 text-[14px] text-[#86868b]">{label}</div>
    </Reveal>
  );
}

function Feature({ icon, title, text, delay, dark }: { icon: string; title: string; text: string; delay: number; dark?: boolean }) {
  return (
    <Reveal delay={delay}>
      <div className={`h-full rounded-[28px] p-8 ${dark ? "bg-[#161617]" : "apple-card"} lift`}>
        <span className={dark ? "text-neon" : "text-[#1d1d1f]"}><Glyph d={icon} className="h-7 w-7" /></span>
        <h3 className="display mt-6 text-[21px] leading-tight font-semibold tracking-[.011em]">{title}</h3>
        <p className={`mt-2 text-[15px] leading-[1.47] ${dark ? "text-[#86868b]" : "text-[#6e6e73]"}`}>{text}</p>
      </div>
    </Reveal>
  );
}

function FootCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <h3 className="mb-2.5 font-semibold text-[#1d1d1f]">{title}</h3>
      <ul className="space-y-2">{links.map(([h, l]) => <li key={h}><Link href={h} className="hover:text-[#1d1d1f] hover:underline">{l}</Link></li>)}</ul>
    </div>
  );
}
