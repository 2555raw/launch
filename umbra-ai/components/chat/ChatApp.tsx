"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen, Check, Copy, Cpu, FileText, Library, Loader2, Lock, LogOut, Menu, MessageSquarePlus, PanelLeft, RotateCcw, Search, ThumbsDown, ThumbsUp,
  Shield, Sun, Moon, Trash2, Globe, UserX, Users, Wallet,
} from "lucide-react";
import { LangSwitch } from "../LangSwitch";
import { useApp, useT } from "../AppState";
import { Logo } from "../Logo";
import { Markdown } from "./Markdown";
import { Composer } from "./Composer";
import { LibraryPanel, ModelsPanel, PrivacyPanel, SearchPanel, WalletPanel } from "./Panels";
import { Paywall } from "./Paywall";
import { uid, type Attachment, type Conversation, type ModelInfo, type Msg, type Settings, type PlanState } from "./types";

type User = { id: string; method: string; label: string; sessionExpiresAt: number };
type Panel = null | "search" | "library" | "models" | "privacy" | "wallet";

/**
 * The chat. Every conversation lives in this component's state and nowhere
 * else: no localStorage, no IndexedDB, no server copy. Closing or reloading
 * the tab destroys it.
 */
export function ChatApp({ user, limit, remaining: initialRemaining }: { user: User; limit: number; remaining: number }) {
  const router = useRouter();
  const { theme, toggleTheme, pendingPrompt, setPendingPrompt, t, lang } = useApp();
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [defaults, setDefaults] = useState({ temperature: 0.7, maxTokens: 2048, maxMaxTokens: 16384 });
  const [settings, setSettingsState] = useState<Settings>({ model: "auto", privateOnly: true, direct: false, temperature: 0.7, maxTokens: 2048, apiKey: "" });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(initialRemaining);
  const [ownKeyHost, setOwnKeyHost] = useState<string | null>(null);
  const [plan, setPlan] = useState<PlanState>(null);
  const [paidNote, setPaidNote] = useState<"waiting" | "done" | null>(null);
  const [paywall, setPaywall] = useState<false | "out" | "model">(false);
  const [planLoaded, setPlanLoaded] = useState(false);
  const outOfFree = remaining === 0 && !plan && !settings.apiKey;
  const [panel, setPanel] = useState<Panel>(null);
  const [sideOpen, setSideOpen] = useState(true);
  const [mobileSide, setMobileSide] = useState(false);
  const [files, setFiles] = useState<Attachment[]>([]);
  const [accountOpen, setAccountOpen] = useState(false);
  const [wiping, setWiping] = useState(false);
  const [wipeResult, setWipeResult] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [lastModel, setLastModel] = useState<ModelInfo | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);

  const active = convs.find((c) => c.id === activeId) || null;
  const setSettings = useCallback((s: Partial<Settings>) => setSettingsState((p) => ({ ...p, ...s })), []);

  const loadModels = useCallback(async (force = false) => {
    setRefreshing(true);
    try {
      const j = await fetch(`/api/models${force ? "?refresh=1" : ""}`).then((r) => r.json());
      setModels(j.models || []);
      setOwnKeyHost(j.ownKey || null);
      if (j.defaults) {
        setDefaults(j.defaults);
        if (!force) setSettingsState((p) => ({ ...p, temperature: j.defaults.temperature, maxTokens: j.defaults.maxTokens }));
      }
    } finally {
      setRefreshing(false);
    }
  }, []);
  useEffect(() => {
    loadModels();
    if (window.innerWidth < 900) setSideOpen(false);
  }, [loadModels]);

  // Out of free messages and no plan: ask for a plan right away.
  useEffect(() => {
    if (planLoaded && outOfFree && paidNote !== "waiting") setPaywall("out");
  }, [planLoaded, outOfFree, paidNote]);

  // The account's plan. After a payment (?paid=1), check until the network confirms it.
  const loadPlan = useCallback(async () => {
    const j = await fetch("/api/billing").then((r) => r.json()).catch(() => null);
    const me = j?.me;
    setPlan(me?.active ? { id: me.plan, creditUsd: me.creditUsd, until: me.until } : null);
    setPlanLoaded(true);
    return Boolean(me?.active);
  }, []);
  useEffect(() => {
    const paid = new URLSearchParams(window.location.search).get("paid") === "1";
    if (paid) window.history.replaceState(null, "", "/chat");
    let stop = false;
    let tries = 0;
    const tick = async () => {
      const ok = await loadPlan();
      if (!paid || stop) return;
      if (ok) return setPaidNote("done");
      setPaidNote("waiting");
      if (++tries < 60) setTimeout(tick, 10_000);
    };
    tick();
    return () => {
      stop = true;
    };
  }, [loadPlan]);

  // A question typed on the landing page arrives here once.
  const consumed = useRef(false);
  const [initialText, setInitialText] = useState("");
  useEffect(() => {
    if (consumed.current || !pendingPrompt) return;
    consumed.current = true;
    setInitialText(pendingPrompt);
    setPendingPrompt("");
  }, [pendingPrompt, setPendingPrompt]);

  // Auto-scroll while streaming unless the user scrolled up.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [convs, activeId]);

  const updateConv = (id: string, fn: (c: Conversation) => Conversation) => setConvs((cs) => cs.map((c) => (c.id === id ? fn(c) : c)));

  async function generate(convId: string, history: Msg[]) {
    const assistantId = uid();
    updateConv(convId, (c) => ({ ...c, messages: [...history, { id: assistantId, role: "assistant", content: "", streaming: true }] }));
    setBusyId(convId);
    stickRef.current = true;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const patch = (fn: (m: Msg) => Msg) => updateConv(convId, (c) => ({ ...c, messages: c.messages.map((m) => (m.id === assistantId ? fn(m) : m)) }));

    const payload = {
      model: settings.model,
      privateOnly: settings.privateOnly,
      direct: settings.direct,
      temperature: settings.temperature,
      maxTokens: settings.maxTokens,
      ...(settings.apiKey ? { apiKey: settings.apiKey } : {}),
      messages: history.map((m) => ({
        role: m.role,
        content: withAttachments(m),
        ...(m.attachments?.some((a) => a.kind === "image") ? { images: m.attachments!.filter((a) => a.kind === "image").map((a) => a.image!) } : {}),
      })),
    };
    try {
      const r = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), signal: ctrl.signal });
      if (r.status === 401) {
        router.replace("/?login=1");
        return;
      }
      if (!r.ok || !r.body) {
        const j = await r.json().catch(() => ({}));
        if (typeof j.remaining === "number") setRemaining(j.remaining);
        if (r.status === 402 && !j.plan) setPaywall(j.needsPlan ? "model" : "out");
        const hint = r.status === 402 && !j.plan && !j.needsPlan ? ` ${t("Get a plan on the Pricing page to keep chatting.")}` : "";
        patch((m) => ({ ...m, streaming: false, error: t(j.error || `Error ${r.status}`) + hint }));
        return;
      }
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      let acc = "";
      let pendingFlush = false;
      const flush = () => {
        pendingFlush = false;
        const text = acc;
        patch((m) => ({ ...m, content: text }));
      };
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i);
          buf = buf.slice(i + 1);
          if (!line) continue;
          const ev = JSON.parse(line) as { t: string; v?: string; model?: ModelInfo; remaining?: number; message?: string; plan?: PlanState };
          if (ev.t === "meta") {
            if (ev.remaining != null) setRemaining(ev.remaining);
            if (ev.plan !== undefined) setPlan(ev.plan);
            if (ev.model) {
              setLastModel(ev.model);
              patch((m) => ({ ...m, model: ev.model!.label }));
            }
          } else if (ev.t === "d" && ev.v) {
            acc += ev.v;
            if (!pendingFlush) {
              pendingFlush = true;
              requestAnimationFrame(flush);
            }
          } else if (ev.t === "img" && ev.v?.startsWith("data:image/")) {
            const url = ev.v;
            patch((m) => ({ ...m, images: [...(m.images || []), url] }));
          } else if (ev.t === "error") {
            patch((m) => ({ ...m, error: t(ev.message || "Error") }));
          }
        }
      }
      flush();
      patch((m) => ({ ...m, content: acc, streaming: false }));
      if (plan) loadPlan();
    } catch (e) {
      if (ctrl.signal.aborted) patch((m) => ({ ...m, streaming: false, error: m.content ? undefined : t("Generation stopped.") }));
      else patch((m) => ({ ...m, streaming: false, error: t("Lost the connection to the server.") }));
    } finally {
      patch((m) => ({ ...m, streaming: false }));
      setBusyId(null);
      abortRef.current = null;
    }
  }

  function send(text: string, attachments: Attachment[]) {
    const userMsg: Msg = { id: uid(), role: "user", content: text, attachments: attachments.length ? attachments : undefined };
    let conv = active;
    if (!conv) {
      conv = { id: uid(), title: titleFrom(text || attachments[0]?.name || t("New chat")), messages: [], createdAt: Date.now() };
      setConvs((cs) => [conv!, ...cs]);
      setActiveId(conv.id);
    }
    const history = [...conv.messages.filter((m) => !(m.role === "assistant" && m.error && !m.content)), userMsg];
    generate(conv.id, history);
    setMobileSide(false);
  }

  function retry(msgId: string) {
    if (!active || busyId) return;
    const idx = active.messages.findIndex((m) => m.id === msgId);
    const history = active.messages.slice(0, idx);
    if (!history.length || history[history.length - 1].role !== "user") return;
    generate(active.id, history);
  }

  /** Removes an answer and the question that led to it, from the tab's memory only. */
  function deleteExchange(msgId: string) {
    if (!active || busyId) return;
    const idx = active.messages.findIndex((m) => m.id === msgId);
    if (idx < 0) return;
    const from = idx > 0 && active.messages[idx - 1].role === "user" ? idx - 1 : idx;
    updateConv(active.id, (c) => ({ ...c, messages: c.messages.filter((_, i) => i < from || i > idx) }));
  }

  function stop() {
    abortRef.current?.abort();
  }

  function newChat() {
    setActiveId(null);
    setPanel(null);
    setMobileSide(false);
  }

  function deleteConv(id: string) {
    if (busyId === id) stop();
    setConvs((cs) => cs.filter((c) => c.id !== id));
    setFiles((fs) => fs.filter((f) => !convs.find((c) => c.id === id)?.messages.some((m) => m.attachments?.some((a) => a.id === f.id))));
    if (activeId === id) setActiveId(null);
  }

  async function wipeAll() {
    setWiping(true);
    stop();
    setConvs([]);
    setFiles([]);
    setActiveId(null);
    try {
      const r = await fetch("/api/session", { method: "DELETE" });
      const j = await r.json().catch(() => ({}));
      setWipeResult(t(j.sessionDeleted ? "Done: chats and files wiped from this tab, session deleted on the server, {n} answers stopped. Restarting…" : "Done: chats and files wiped from this tab, session already closed, {n} answers stopped. Restarting…", { n: j.stoppedGenerations ?? 0 }));
    } catch {
      setWipeResult(t("Chats wiped from this tab. Could not reach the server: the session will expire on its own."));
    }
    // A full reload drops every byte of JavaScript memory.
    setTimeout(() => window.location.replace("/"), 1400);
  }

  async function logout() {
    stop();
    await fetch("/api/session", { method: "DELETE" }).catch(() => {});
    window.location.replace("/");
  }
  async function logoutAll() {
    await fetch("/api/account", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "logout-all" }) }).catch(() => {});
    window.location.replace("/");
  }
  async function deleteAccount() {
    if (!confirm(t("Delete your account? Its database record and all its sessions are deleted. This cannot be undone.") + (plan ? "\n\n" + t("Your active plan and its credit end too, with no refund.") : ""))) return;
    await fetch("/api/account", { method: "DELETE" }).catch(() => {});
    window.location.replace("/");
  }

  const browserCheck = useMemo(() => {
    if (typeof window === "undefined") return { local: 0, session: 0, cookiesVisible: 0 };
    return { local: localStorage.length, session: sessionStorage.length, cookiesVisible: document.cookie ? document.cookie.split(";").length : 0 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panel]);

  const busy = busyId != null && busyId === activeId;
  const nav: [React.ElementType, string, () => void, boolean][] = [
    [MessageSquarePlus, t("New chat"), newChat, false],
    [Search, t("Search"), () => setPanel("search"), panel === "search"],
    [Library, t("Library"), () => setPanel("library"), panel === "library"],
    [Cpu, t("Models"), () => setPanel("models"), panel === "models"],
    [Wallet, t("Wallet"), () => setPanel("wallet"), panel === "wallet"],
    [Shield, t("Privacy"), () => setPanel("privacy"), panel === "privacy"],
  ];

  const sidebar = (
    <aside className="flex h-full w-[285px] flex-col bg-side px-2.5 pb-3 pt-3">
      <div className="flex items-center justify-between px-2 pb-4">
        <Link href="/" className="text-[18px] text-fg"><Logo /></Link>
        <button onClick={() => { setSideOpen(false); setMobileSide(false); }} aria-label={t("Hide sidebar")} className="rounded-lg p-1.5 text-muted hover:bg-raised hover:text-fg"><PanelLeft className="h-[18px] w-[18px]" /></button>
      </div>
      <nav className="space-y-0.5" aria-label="Chat">
        {nav.map(([Icon, label, fn, on]) => (
          <button key={label} onClick={() => { fn(); setMobileSide(false); }} className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-[7px] text-[14.5px] font-medium transition ${on ? "bg-raised text-fg" : "text-fg/90 hover:bg-raised"}`}>
            <Icon className="h-[17px] w-[17px]" /> {label}
          </button>
        ))}
        <Link href="/docs" className="flex w-full items-center gap-3 rounded-lg px-2.5 py-[7px] text-[14.5px] font-medium text-fg/90 hover:bg-raised"><BookOpen className="h-[17px] w-[17px]" /> {t("Docs")}</Link>
      </nav>
      <div className="mt-6 min-h-0 flex-1 overflow-y-auto">
        {convs.length > 0 && <div className="px-2.5 pb-1.5 text-[12.5px] text-faint">{t("Today · only in this tab")}</div>}
        <ul className="space-y-0.5">
          {convs.map((c) => (
            <li key={c.id} className="group relative">
              <button onClick={() => { setActiveId(c.id); setPanel(null); setMobileSide(false); }} className={`flex w-full items-center gap-2 rounded-lg py-[7px] pl-2.5 pr-14 text-left text-[14px] ${c.id === activeId ? "bg-raised text-fg" : "text-fg/80 hover:bg-raised"}`}>
                <span className="truncate">{c.title}</span>
              </button>
              <span className="pointer-events-none absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1.5 text-faint">
                {busyId === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Lock className="h-3 w-3 group-hover:hidden" />}
              </span>
              <button onClick={() => deleteConv(c.id)} aria-label={t("Delete {title}", { title: c.title })} className="absolute right-1.5 top-1/2 hidden -translate-y-1/2 rounded p-1 text-faint hover:text-red-400 group-hover:block"><Trash2 className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
      </div>
      <div className="relative flex items-center gap-1.5 pt-2">
        <button onClick={() => setAccountOpen((v) => !v)} aria-expanded={accountOpen} className="flex h-9 min-w-0 flex-1 items-center justify-center rounded-lg bg-raised px-3 text-[14px] font-medium text-fg hover:opacity-90">
          <span className="truncate">{t(user.label)}</span>
        </button>
        <button onClick={() => setPanel("privacy")} aria-label={t("Privacy")} className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-raised hover:text-fg"><Lock className="h-4 w-4" /></button>
        <button onClick={toggleTheme} aria-label={theme === "dark" ? t("Light theme") : t("Dark theme")} className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-raised hover:text-fg">{theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</button>
        {accountOpen && (
          <div className="absolute bottom-12 left-0 z-30 w-[260px] rounded-xl border border-line bg-surface p-1.5 shadow-2xl animate-fadeUp">
            <div className="px-3 py-2 text-[12px] text-faint">{t("Account {label}. The session expires on {date}.", { label: t(user.label), date: new Date(user.sessionExpiresAt).toLocaleString(lang === "zh" ? "zh-CN" : "en-US") })}</div>
            <div className="px-1.5 pb-1"><LangSwitch className="w-full text-fg/90 hover:bg-raised" /></div>
            <MenuBtn icon={LogOut} onClick={logout}>{t("Sign out")}</MenuBtn>
            <MenuBtn icon={Users} onClick={logoutAll}>{t("Sign out of all my sessions")}</MenuBtn>
            <MenuBtn icon={UserX} onClick={deleteAccount} danger>{t("Delete account")}</MenuBtn>
          </div>
        )}
      </div>
    </aside>
  );

  const providerLabel = lastModel && !lastModel.local ? t("External · {label}", { label: lastModel.label }) : null;

  return (
    <div className="flex h-dvh overflow-hidden bg-side text-fg">
      <div className={`hidden shrink-0 transition-[width] duration-200 md:block ${sideOpen ? "w-[285px]" : "w-0"} overflow-hidden`}>{sidebar}</div>
      {mobileSide && (
        <div className="fixed inset-0 z-40 md:hidden" onClick={(e) => e.target === e.currentTarget && setMobileSide(false)}>
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileSide(false)} />
          <div className="relative h-full w-[285px] animate-fadeUp shadow-2xl">{sidebar}</div>
        </div>
      )}

      <main className="relative m-0 flex min-w-0 flex-1 flex-col overflow-hidden bg-panel md:my-2.5 md:mr-2.5 md:rounded-[14px] md:border md:border-line/70">
        {paywall && !plan && <Paywall limit={limit} reason={paywall} onClose={() => setPaywall(false)} />}
        {paidNote && (
          <div role="status" className="absolute inset-x-0 top-2 z-30 mx-auto w-fit max-w-[92%] rounded-full border border-[#2563eb]/40 bg-[#0b1530] px-4 py-2 text-[13px] text-[#cfe0ff] shadow-lg">
            {paidNote === "done" ? t("Payment confirmed. Your plan is active.") : t("Waiting for the network to confirm your payment. This page updates by itself.")}
            {paidNote === "done" && <button onClick={() => setPaidNote(null)} className="ml-3 underline">{t("Close")}</button>}
          </div>
        )}
        <header className="relative flex h-[56px] shrink-0 items-center justify-center px-14">
          <div className="absolute left-3 flex items-center gap-1">
            <button onClick={() => setMobileSide(true)} aria-label={t("Open menu")} className="rounded-lg p-2 text-muted hover:bg-raised hover:text-fg md:hidden"><Menu className="h-[18px] w-[18px]" /></button>
            {!sideOpen && <button onClick={() => setSideOpen(true)} aria-label={t("Show sidebar")} className="hidden rounded-lg p-2 text-muted hover:bg-raised hover:text-fg md:block"><PanelLeft className="h-[18px] w-[18px]" /></button>}
          </div>
          {active && (
            <div className="flex min-w-0 items-center gap-4 text-[14.5px]">
              <span className="truncate font-semibold">{active.title}</span>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-muted">
                {settings.privateOnly ? <><Lock className="h-3.5 w-3.5" /> {t("Private")}</> : <><Globe className="h-3.5 w-3.5" /> {providerLabel || t("External allowed")}</>}
              </span>
            </div>
          )}
          {active && (
            <button onClick={() => deleteConv(active.id)} aria-label={t("Delete this conversation")} title={t("Delete this conversation now")} className="absolute right-3 rounded-lg p-2 text-muted hover:bg-raised hover:text-red-400"><Trash2 className="h-4 w-4" /></button>
          )}
        </header>

        <div
          ref={scrollRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
          className="min-h-0 flex-1 overflow-y-auto"
        >
          {active ? (
            <div className="mx-auto w-full max-w-[768px] px-4 pb-8 pt-4 sm:px-6">
              {active.messages.map((m) => (
                <Message key={m.id} m={m} onRetry={() => retry(m.id)} onDelete={() => deleteExchange(m.id)} canRetry={!busyId} />
              ))}
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center px-4 pb-10">
              <div className="w-full max-w-[768px]">
                <h1 className="mb-7 text-[44px] font-semibold tracking-[-0.035em] text-fg/85">{t("Hello.")}</h1>
                <Composer
                  key={`empty-${initialText}`}
                  initialText={initialText}
                  autoFocus
                  settings={settings} setSettings={setSettings} models={models} busy={false}
                  remaining={remaining} limit={limit} plan={plan} onPaywall={() => setPaywall("out")} onSend={send} onStop={stop}
                  onOwnKey={ownKeyHost ? () => setPanel("models") : undefined}
                  onFilesRead={(a) => setFiles((f) => [...f, ...a])}
                  placeholder={t("Ask anything")}
                />
                {models.length === 0 && !refreshing && (
                  <p className="mt-4 text-center text-[13px] text-amber-400/90">{t("This server has no model configured yet.")} <button onClick={() => setPanel("models")} className="underline">{t("Open Models")}</button> {t("to see how to add one.")}</p>
                )}
                <p className="mt-4 text-center text-[12.5px] text-faint">{t("No memory between chats. Nothing you type is saved.")}</p>
              </div>
            </div>
          )}
        </div>

        {active && (
          <div className="shrink-0 px-3 pb-3 sm:px-6 sm:pb-5">
            <div className="mx-auto w-full max-w-[768px]">
              <Composer
                key={active.id}
                settings={settings} setSettings={setSettings} models={models} busy={busy}
                remaining={remaining} limit={limit} plan={plan} onPaywall={() => setPaywall("out")} onSend={send} onStop={stop}
                  onOwnKey={ownKeyHost ? () => setPanel("models") : undefined}
                onFilesRead={(a) => setFiles((f) => [...f, ...a])}
                placeholder={t("Ask a follow-up")}
                autoFocus
              />
            </div>
          </div>
        )}

        {panel === "search" && <SearchPanel conversations={convs} onOpen={(id) => { setActiveId(id); setPanel(null); }} onClose={() => setPanel(null)} />}
        {panel === "library" && <LibraryPanel files={files} onRemove={(id) => setFiles((f) => f.filter((x) => x.id !== id))} onClose={() => setPanel(null)} />}
        {panel === "models" && <ModelsPanel ownKeyHost={ownKeyHost} models={models} settings={settings} setSettings={setSettings} defaults={defaults} onRefresh={() => loadModels(true)} refreshing={refreshing} onClose={() => setPanel(null)} />}
        {panel === "wallet" && <WalletPanel userMethod={user.method} onClose={() => setPanel(null)} />}
        {panel === "privacy" && <PrivacyPanel onClose={() => setPanel(null)} onWipe={wipeAll} wiping={wiping} wipeResult={wipeResult} browserCheck={browserCheck} />}
      </main>
    </div>
  );
}

function MenuBtn({ icon: Icon, children, onClick, danger }: { icon: React.ElementType; children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] hover:bg-raised ${danger ? "text-red-400" : ""}`}>
      <Icon className="h-4 w-4" /> {children}
    </button>
  );
}

function Message({ m, onRetry, onDelete, canRetry }: { m: Msg; onRetry: () => void; onDelete: () => void; canRetry: boolean }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  // Feedback stays in this tab: it is never sent or stored.
  const [vote, setVote] = useState<"up" | "down" | null>(null);
  const copy = async () => {
    await navigator.clipboard.writeText(m.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1300);
  };
  if (m.role === "user") {
    return (
      <div className="group mb-6 flex flex-col items-end animate-fadeUp">
        {m.attachments && (
          <div className="mb-1.5 flex flex-wrap justify-end gap-1.5">
            {m.attachments.map((a) =>
              a.kind === "image" ? (
                <img key={a.id} src={`data:${a.image!.mime};base64,${a.image!.data}`} alt={a.name} className="h-24 w-24 rounded-xl border border-line object-cover" />
              ) : (
                <span key={a.id} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-1 text-[12.5px]"><FileText className="h-3.5 w-3.5 text-ember" /> {a.name}</span>
              ),
            )}
          </div>
        )}
        {m.content && <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-[18px] bg-raised px-4 py-2.5 text-[15.5px] leading-relaxed">{m.content}</div>}
        <button onClick={copy} aria-label={t("Copy message")} className="mt-1.5 rounded-md p-1.5 text-faint opacity-70 transition hover:bg-raised hover:text-fg group-hover:opacity-100">
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      </div>
    );
  }
  const thinking = m.streaming && !m.content && !m.images?.length;
  return (
    <div className="group mb-8 animate-fadeUp">
      {thinking ? (
        <div className="flex items-center gap-2.5 py-1 text-[14px] text-muted" role="status">
          <span className="h-2 w-2 animate-pulseDot rounded-full bg-fg" /> {t("Thinking")}
        </div>
      ) : (
        m.content && <Markdown text={m.content} />
      )}
      {m.images?.map((src, i) => (
        <figure key={i} className="mt-3 max-w-[min(100%,520px)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={t("Generated image")} className="w-full rounded-2xl border border-line" />
          <a href={src} download={`forgotn-image-${i + 1}.${src.slice(11, src.indexOf(";")) === "jpeg" ? "jpg" : src.slice(11, src.indexOf(";"))}`} className="mt-1.5 inline-block text-[13px] text-muted hover:text-fg">
            {t("Download image")}
          </a>
        </figure>
      ))}
      {m.streaming && m.content && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulseDot rounded-sm bg-fg/70 align-middle" />}
      {m.error && (
        <div role="alert" className="mt-2 rounded-xl border border-red-500/25 bg-red-500/[0.06] px-3.5 py-2.5 text-[13.5px] text-red-300">{m.error}</div>
      )}
      {!m.streaming && (
        <div className="mt-2 flex items-center gap-1 text-faint">
          {m.content && (
            <button onClick={copy} aria-label={t("Copy answer")} title={t("Copy")} className="rounded-lg p-1.5 hover:bg-raised hover:text-fg">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</button>
          )}
          <button onClick={onRetry} disabled={!canRetry} aria-label={t("Retry")} title={t("Retry")} className="rounded-lg p-1.5 hover:bg-raised hover:text-fg disabled:opacity-40"><RotateCcw className="h-4 w-4" /></button>
          {m.content && (
            <>
              <button onClick={() => setVote(vote === "up" ? null : "up")} aria-pressed={vote === "up"} aria-label={t("Good answer")} title={t("Good answer")} className={`rounded-lg p-1.5 hover:bg-raised hover:text-fg ${vote === "up" ? "text-fg" : ""}`}><ThumbsUp className="h-4 w-4" fill={vote === "up" ? "currentColor" : "none"} /></button>
              <button onClick={() => setVote(vote === "down" ? null : "down")} aria-pressed={vote === "down"} aria-label={t("Bad answer")} title={t("Bad answer")} className={`rounded-lg p-1.5 hover:bg-raised hover:text-fg ${vote === "down" ? "text-fg" : ""}`}><ThumbsDown className="h-4 w-4" fill={vote === "down" ? "currentColor" : "none"} /></button>
            </>
          )}
          <span className="mx-1.5 h-4 w-px bg-line" aria-hidden="true" />
          <button onClick={onDelete} disabled={!canRetry} aria-label={t("Delete this answer")} title={t("Delete this answer")} className="rounded-lg p-1.5 hover:bg-raised hover:text-red-400 disabled:opacity-40"><Trash2 className="h-4 w-4" /></button>
          {m.model && <span className="ml-2 text-[12px]">{m.model}</span>}
        </div>
      )}
    </div>
  );
}

function titleFrom(t: string) {
  const s = t.replace(/\s+/g, " ").trim();
  return s.length > 48 ? s.slice(0, 48).trimEnd() + "…" : s || "New chat";
}

function withAttachments(m: Msg) {
  const docs = (m.attachments || []).filter((a) => a.kind !== "image" && a.text);
  if (!docs.length) return m.content;
  const blocks = docs.map((a) => `--- Attached file: ${a.name}${a.pages ? ` (${a.pages} pages)` : ""} ---\n${a.text}\n--- End of ${a.name} ---`);
  return `${blocks.join("\n\n")}\n\n${m.content || "Analyze the attached file."}`;
}
