"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Copy, KeyRound, Link2, Rocket, Search, Server, ShieldCheck, TriangleAlert } from "lucide-react";
import { Logo } from "../Logo";
import { useApp } from "../AppState";
import { LangSwitch } from "../LangSwitch";

export type DocGroup = { label: string; items: { title: string; slug: string }[] };

/** Docs layout: sidebar with search on the left, the page in a rounded panel on the right. */
export function DocsShell({ groups, signedIn, children }: { groups: DocGroup[]; signedIn: boolean; children: React.ReactNode }) {
  const { openLogin, t } = useApp();
  const [q, setQ] = useState("");
  const [active, setActive] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    const slugs = groups.flatMap((g) => g.items.map((i) => i.slug));
    const obs = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: "-10% 0px -70% 0px" },
    );
    slugs.forEach((s) => {
      const el = document.getElementById(s);
      if (el) obs.observe(el);
    });
    return () => {
      window.removeEventListener("keydown", onKey);
      obs.disconnect();
    };
  }, [groups]);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    if (!n) return groups;
    return groups.map((g) => ({ ...g, items: g.items.filter((i) => i.title.toLowerCase().includes(n)) })).filter((g) => g.items.length);
  }, [q, groups]);

  return (
    <div className="min-h-dvh bg-black text-white">
      <aside className="flex flex-col border-b border-white/[0.06] px-2 pb-2 pt-3 lg:fixed lg:inset-y-0 lg:left-0 lg:w-[280px] lg:border-b-0">
        <div className="flex items-center gap-2 px-2">
          <Link href="/" className="text-[16px]" aria-label={t("Forgotn, home")}><Logo /></Link>
          <span className="text-[16px] text-neutral-400">{t("Docs")}</span>
        </div>
        <label className="mt-3 flex h-9 items-center gap-2 rounded-lg bg-white/[0.06] px-2.5 text-[14px] text-neutral-300">
          <Search className="h-4 w-4 shrink-0" />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search the docs")} aria-label={t("Search the docs")} className="w-full bg-transparent placeholder:text-neutral-300 focus:outline-none" />
          <kbd className="whitespace-nowrap rounded bg-white/[0.08] px-1.5 py-0.5 font-sans text-[11px] text-neutral-300">Ctrl K</kbd>
        </label>
        <nav aria-label={t("Documentation")} className="mt-2 hidden flex-1 overflow-y-auto pb-4 lg:block">
          {shown.map((g) => (
            <div key={g.label} className="mt-5">
              <div className="px-2 pb-1.5 text-[13px] text-neutral-500">{g.label}</div>
              {g.items.map((i) => (
                <a
                  key={i.slug}
                  href={`#${i.slug}`}
                  className={`block rounded-lg px-2 py-1.5 text-[14.5px] transition ${active === i.slug ? "bg-white/[0.08] font-semibold text-white" : "text-neutral-200 hover:bg-white/[0.04] hover:text-white"}`}
                >
                  {i.title}
                </a>
              ))}
            </div>
          ))}
          {!shown.length && <p className="px-2 pt-4 text-[13px] text-neutral-500">{t("No results.")}</p>}
        </nav>
        <div className="hidden items-center justify-between px-2 pt-2 lg:flex">
          {signedIn ? (
            <Link href="/chat" className="text-[14.5px] font-medium text-white hover:underline">{t("Open chat")}</Link>
          ) : (
            <button onClick={openLogin} className="text-[14.5px] font-medium text-white hover:underline">{t("Sign in")}</button>
          )}
          <LangSwitch className="text-neutral-300 hover:bg-white/[0.06] hover:text-white" />
        </div>
      </aside>
      <main className="min-h-dvh bg-[#141414] lg:my-2 lg:ml-[288px] lg:mr-2 lg:min-h-[calc(100dvh-16px)] lg:rounded-[14px]">
        <div className="mx-auto max-w-[1010px] px-5 pb-20 pt-12 sm:px-8 lg:pt-20">{children}</div>
      </main>
    </div>
  );
}

const TABS = {
  Local: `git clone <your-repo> && cd umbra-ai
npm ci
cp .env.example .env
npm run dev   # http://localhost:3000`,
  Ollama: `curl -fsSL https://ollama.com/install.sh | sh
ollama pull qwen2.5:7b
echo 'OLLAMA_URL=http://127.0.0.1:11434' >> .env
npm run dev`,
  Railway: `Branch          claude/confident-archimedes-5u91wv
Root directory  umbra-ai
Volume          /data
SESSION_SECRET  $(openssl rand -base64 48)
AUTH_PEPPER     $(openssl rand -base64 48)`,
} as const;

/** The quickstart block at the top of the docs. */
export function DocsQuickstart() {
  const { t } = useApp();
  const [tab, setTab] = useState<keyof typeof TABS>("Local");
  const [copied, setCopied] = useState(false);
  const steps = [
    t("Install Node.js 22.5 or later and clone the repository."),
    t("Copy .env.example to .env and choose a model. The built-in engine needs nothing else."),
    t("Start the server and open the chat. Nothing you type is stored."),
  ];
  return (
    <section className="grid items-start gap-10 lg:grid-cols-[1fr_1.15fr]">
      <div>
        <h1 className="text-[32px] font-semibold tracking-[-0.035em] text-white">{t("Your first private chat")}</h1>
        <p className="mt-3 text-[16px] leading-relaxed text-neutral-300">{t("Run Forgotn on your computer or your server. With a local model, not a word leaves your machine.")}</p>
        <ol className="mt-8 space-y-5">
          {steps.map((s, i) => (
            <li key={i} className="flex items-center gap-4 text-[14.5px] leading-relaxed text-neutral-300">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/[0.06] text-[14px] font-semibold text-white">{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
      </div>
      <div className="overflow-hidden rounded-[14px] bg-black">
        <div className="flex items-center gap-1 px-1.5 pt-1.5">
          {(Object.keys(TABS) as (keyof typeof TABS)[]).map((k) => (
            <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-3 py-1.5 text-[14px] ${tab === k ? "border border-white/15 bg-white/[0.04] font-semibold text-white" : "text-neutral-400 hover:text-white"}`}>{k}</button>
          ))}
          <button
            onClick={() => { navigator.clipboard.writeText(TABS[tab]); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
            aria-label={t("Copy")}
            className="ml-auto rounded-md p-2 text-neutral-500 hover:text-white"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>
        <pre className="overflow-x-auto px-4 pb-5 pt-3 font-mono text-[13.5px] leading-[1.6] text-neutral-200">{TABS[tab]}</pre>
      </div>
    </section>
  );
}

/** The "Explore next" cards at the end of the docs. */
export function DocsExplore({ links }: { links: Record<string, string> }) {
  const { t } = useApp();
  const cards = [
    [Server, t("Choose a model"), t("Built-in engine, Ollama, any OpenAI-compatible API or Claude."), links.models],
    [KeyRound, t("Sign-in"), t("Wallet on Robinhood Chain, secret phrase, Google or email."), links.signin],
    [Link2, "Robinhood Chain", t("Wallet sign-in, live balances and an optional token gate."), links.chain],
    [Rocket, t("Deploy"), t("Railway, a VPS, Docker or your own computer."), links.deploy],
    [ShieldCheck, t("Architecture"), t("What the server stores, what it logs and what it never sees."), links.architecture],
    [TriangleAlert, t("Limitations"), t("What this app does not promise, said plainly."), links.limitations],
  ] as const;
  return (
    <section className="mt-20">
      <h2 className="text-[24px] font-semibold tracking-[-0.03em] text-white">{t("Explore next")}</h2>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([Icon, title, desc, href]) => (
          <a key={title} href={`#${href}`} className="group flex min-h-[130px] flex-col rounded-[12px] bg-[#1c1c1c] p-4 transition hover:bg-[#222]">
            <div className="flex gap-2.5">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" />
              <div>
                <div className="text-[15px] font-semibold text-white">{title}</div>
                <p className="mt-1 text-[13.5px] leading-relaxed text-neutral-400">{desc}</p>
              </div>
            </div>
            <ArrowRight className="mt-auto h-4 w-4 text-neutral-400 transition group-hover:translate-x-0.5 group-hover:text-white" />
          </a>
        ))}
      </div>
    </section>
  );
}
