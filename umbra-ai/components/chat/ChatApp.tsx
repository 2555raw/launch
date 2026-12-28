"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen, Check, Copy, Cpu, FileText, Library, Loader2, Lock, LogOut, Menu, MessageSquarePlus, PanelLeft, RotateCcw, Search,
  Shield, Sun, Moon, Trash2, Globe, UserX, Users,
} from "lucide-react";
import { useApp } from "../AppState";
import { Logo } from "../Logo";
import { Markdown } from "./Markdown";
import { Composer } from "./Composer";
import { LibraryPanel, ModelsPanel, PrivacyPanel, SearchPanel } from "./Panels";
import { uid, type Attachment, type Conversation, type ModelInfo, type Msg, type Settings } from "./types";

type User = { id: string; method: string; label: string; sessionExpiresAt: number };
type Panel = null | "search" | "library" | "models" | "privacy";

/**
 * The chat. Every conversation lives in this component's state and nowhere
 * else: no localStorage, no IndexedDB, no server copy. Closing or reloading
 * the tab destroys it.
 */
export function ChatApp({ user, limit, remaining: initialRemaining }: { user: User; limit: number; remaining: number }) {
  const router = useRouter();
  const { theme, toggleTheme, pendingPrompt, setPendingPrompt } = useApp();
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [defaults, setDefaults] = useState({ temperature: 0.7, maxTokens: 2048, maxMaxTokens: 16384 });
  const [settings, setSettingsState] = useState<Settings>({ model: "auto", privateOnly: true, direct: false, temperature: 0.7, maxTokens: 2048 });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(initialRemaining);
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
        patch((m) => ({ ...m, streaming: false, error: j.error || `Error ${r.status}` }));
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
          const ev = JSON.parse(line) as { t: string; v?: string; model?: ModelInfo; remaining?: number; message?: string };
          if (ev.t === "meta") {
            if (ev.remaining != null) setRemaining(ev.remaining);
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
          } else if (ev.t === "error") {
            patch((m) => ({ ...m, error: ev.message || "Error" }));
          }
        }
      }
      flush();
      patch((m) => ({ ...m, content: acc, streaming: false }));
    } catch (e) {
      if (ctrl.signal.aborted) patch((m) => ({ ...m, streaming: false, error: m.content ? undefined : "Generación detenida." }));
      else patch((m) => ({ ...m, streaming: false, error: "Se perdió la conexión con el servidor." }));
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
      conv = { id: uid(), title: titleFrom(text || attachments[0]?.name || "Chat nuevo"), messages: [], createdAt: Date.now() };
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
      setWipeResult(`Hecho: chats y archivos borrados de esta pestaña, sesión ${j.sessionDeleted ? "eliminada del servidor" : "ya cerrada"}, ${j.stoppedGenerations ?? 0} respuestas detenidas. Reiniciando…`);
    } catch {
      setWipeResult("Chats borrados de esta pestaña. No se pudo contactar con el servidor: la sesión caducará sola.");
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
    if (!confirm("¿Eliminar tu cuenta? Se borra su registro de la base de datos y todas sus sesiones. No se puede deshacer.")) return;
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
    [MessageSquarePlus, "Nuevo chat", newChat, false],
    [Search, "Buscar", () => setPanel("search"), panel === "search"],
    [Library, "Biblioteca", () => setPanel("library"), panel === "library"],
    [Cpu, "Modelos", () => setPanel("models"), panel === "models"],
    [Shield, "Privacidad", () => setPanel("privacy"), panel === "privacy"],
  ];

  const sidebar = (
    <aside className="flex h-full w-[285px] flex-col bg-side px-2.5 pb-3 pt-3">
      <div className="flex items-center justify-between px-2 pb-4">
        <Link href="/" className="text-[18px] text-fg"><Logo /></Link>
        <button onClick={() => { setSideOpen(false); setMobileSide(false); }} aria-label="Ocultar barra lateral" className="rounded-lg p-1.5 text-muted hover:bg-raised hover:text-fg"><PanelLeft className="h-[18px] w-[18px]" /></button>
      </div>
      <nav className="space-y-0.5" aria-label="Chat">
        {nav.map(([Icon, label, fn, on]) => (
          <button key={label} onClick={() => { fn(); setMobileSide(false); }} className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-[7px] text-[14.5px] font-medium transition ${on ? "bg-raised text-fg" : "text-fg/90 hover:bg-raised"}`}>
            <Icon className="h-[17px] w-[17px]" /> {label}
          </button>
        ))}
        <Link href="/docs" className="flex w-full items-center gap-3 rounded-lg px-2.5 py-[7px] text-[14.5px] font-medium text-fg/90 hover:bg-raised"><BookOpen className="h-[17px] w-[17px]" /> Docs</Link>
      </nav>
      <div className="mt-6 min-h-0 flex-1 overflow-y-auto">
        {convs.length > 0 && <div className="px-2.5 pb-1.5 text-[12.5px] text-faint">Hoy · solo en esta pestaña</div>}
        <ul className="space-y-0.5">
          {convs.map((c) => (
            <li key={c.id} className="group relative">
              <button onClick={() => { setActiveId(c.id); setPanel(null); setMobileSide(false); }} className={`flex w-full items-center gap-2 rounded-lg py-[7px] pl-2.5 pr-14 text-left text-[14px] ${c.id === activeId ? "bg-raised text-fg" : "text-fg/80 hover:bg-raised"}`}>
                <span className="truncate">{c.title}</span>
              </button>
              <span className="pointer-events-none absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1.5 text-faint">
                {busyId === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Lock className="h-3 w-3 group-hover:hidden" />}
              </span>
              <button onClick={() => deleteConv(c.id)} aria-label={`Borrar ${c.title}`} className="absolute right-1.5 top-1/2 hidden -translate-y-1/2 rounded p-1 text-faint hover:text-red-400 group-hover:block"><Trash2 className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
      </div>
      <div className="relative flex items-center gap-1.5 pt-2">
        <button onClick={() => setAccountOpen((v) => !v)} aria-expanded={accountOpen} className="flex h-9 min-w-0 flex-1 items-center justify-center rounded-lg bg-raised px-3 text-[14px] font-medium text-fg hover:opacity-90">
          <span className="truncate">{user.label}</span>
        </button>
        <button onClick={() => setPanel("privacy")} aria-label="Privacidad" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-raised hover:text-fg"><Lock className="h-4 w-4" /></button>
        <button onClick={toggleTheme} aria-label={theme === "dark" ? "Tema claro" : "Tema oscuro"} className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-raised hover:text-fg">{theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</button>
        {accountOpen && (
          <div className="absolute bottom-12 left-0 z-30 w-[260px] rounded-xl border border-line bg-surface p-1.5 shadow-2xl animate-fadeUp">
            <div className="px-3 py-2 text-[12px] text-faint">Cuenta {user.label}. La sesión caduca el {new Date(user.sessionExpiresAt).toLocaleString()}.</div>
            <MenuBtn icon={LogOut} onClick={logout}>Cerrar sesión</MenuBtn>
            <MenuBtn icon={Users} onClick={logoutAll}>Cerrar todas mis sesiones</MenuBtn>
            <MenuBtn icon={UserX} onClick={deleteAccount} danger>Eliminar cuenta</MenuBtn>
          </div>
        )}
      </div>
    </aside>
  );

  const providerLabel = lastModel && !lastModel.local ? `Externo · ${lastModel.label}` : null;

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
        <header className="relative flex h-[56px] shrink-0 items-center justify-center px-14">
          <div className="absolute left-3 flex items-center gap-1">
            <button onClick={() => setMobileSide(true)} aria-label="Abrir menú" className="rounded-lg p-2 text-muted hover:bg-raised hover:text-fg md:hidden"><Menu className="h-[18px] w-[18px]" /></button>
            {!sideOpen && <button onClick={() => setSideOpen(true)} aria-label="Mostrar barra lateral" className="hidden rounded-lg p-2 text-muted hover:bg-raised hover:text-fg md:block"><PanelLeft className="h-[18px] w-[18px]" /></button>}
          </div>
          {active && (
            <div className="flex min-w-0 items-center gap-4 text-[14.5px]">
              <span className="truncate font-semibold">{active.title}</span>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-muted">
                {settings.privateOnly ? <><Lock className="h-3.5 w-3.5" /> Privado</> : <><Globe className="h-3.5 w-3.5" /> {providerLabel || "Externos permitidos"}</>}
              </span>
            </div>
          )}
          {active && (
            <button onClick={() => deleteConv(active.id)} aria-label="Borrar esta conversación" title="Borrar esta conversación ahora" className="absolute right-3 rounded-lg p-2 text-muted hover:bg-raised hover:text-red-400"><Trash2 className="h-4 w-4" /></button>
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
                <Message key={m.id} m={m} onRetry={() => retry(m.id)} canRetry={!busyId} />
              ))}
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center px-4 pb-10">
              <div className="w-full max-w-[768px]">
                <h1 className="mb-7 text-[44px] font-semibold tracking-[-0.035em] text-fg/85">Hola.</h1>
                <Composer
                  key={`empty-${initialText}`}
                  initialText={initialText}
                  autoFocus
                  settings={settings} setSettings={setSettings} models={models} busy={false}
                  remaining={remaining} limit={limit} onSend={send} onStop={stop}
                  onFilesRead={(a) => setFiles((f) => [...f, ...a])}
                  placeholder="Pregunta lo que quieras"
                />
                {models.length === 0 && !refreshing && (
                  <p className="mt-4 text-center text-[13px] text-amber-400/90">Este servidor no tiene ningún modelo configurado todavía. Abre <button onClick={() => setPanel("models")} className="underline">Modelos</button> para ver cómo añadir uno.</p>
                )}
                <p className="mt-4 text-center text-[12.5px] text-faint">Sin memoria entre chats. Nada de lo que escribas se guarda.</p>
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
                remaining={remaining} limit={limit} onSend={send} onStop={stop}
                onFilesRead={(a) => setFiles((f) => [...f, ...a])}
                placeholder="Haz una pregunta de seguimiento"
                autoFocus
              />
            </div>
          </div>
        )}

        {panel === "search" && <SearchPanel conversations={convs} onOpen={(id) => { setActiveId(id); setPanel(null); }} onClose={() => setPanel(null)} />}
        {panel === "library" && <LibraryPanel files={files} onRemove={(id) => setFiles((f) => f.filter((x) => x.id !== id))} onClose={() => setPanel(null)} />}
        {panel === "models" && <ModelsPanel models={models} settings={settings} setSettings={setSettings} defaults={defaults} onRefresh={() => loadModels(true)} refreshing={refreshing} onClose={() => setPanel(null)} />}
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

function Message({ m, onRetry, canRetry }: { m: Msg; onRetry: () => void; canRetry: boolean }) {
  const [copied, setCopied] = useState(false);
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
        <button onClick={copy} aria-label="Copiar mensaje" className="mt-1.5 rounded-md p-1.5 text-faint opacity-70 transition hover:bg-raised hover:text-fg group-hover:opacity-100">
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      </div>
    );
  }
  const thinking = m.streaming && !m.content;
  return (
    <div className="group mb-8 animate-fadeUp">
      {thinking ? (
        <div className="flex items-center gap-2.5 py-1 text-[14px] text-muted" role="status">
          <span className="h-2 w-2 animate-pulseDot rounded-full bg-fg" /> Pensando
        </div>
      ) : (
        m.content && <Markdown text={m.content} />
      )}
      {m.streaming && m.content && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulseDot rounded-sm bg-fg/70 align-middle" />}
      {m.error && (
        <div role="alert" className="mt-2 rounded-xl border border-red-500/25 bg-red-500/[0.06] px-3.5 py-2.5 text-[13.5px] text-red-300">{m.error}</div>
      )}
      {!m.streaming && (
        <div className="mt-2 flex items-center gap-0.5 text-faint">
          {m.content && (
            <button onClick={copy} aria-label="Copiar respuesta" className="rounded-md p-1.5 hover:bg-raised hover:text-fg">{copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}</button>
          )}
          <button onClick={onRetry} disabled={!canRetry} aria-label="Reintentar" className="rounded-md p-1.5 hover:bg-raised hover:text-fg disabled:opacity-40"><RotateCcw className="h-3.5 w-3.5" /></button>
          {m.model && <span className="ml-2 text-[12px]">{m.model}</span>}
        </div>
      )}
    </div>
  );
}

function titleFrom(t: string) {
  const s = t.replace(/\s+/g, " ").trim();
  return s.length > 48 ? s.slice(0, 48).trimEnd() + "…" : s || "Chat nuevo";
}

function withAttachments(m: Msg) {
  const docs = (m.attachments || []).filter((a) => a.kind !== "image" && a.text);
  if (!docs.length) return m.content;
  const blocks = docs.map((a) => `--- Archivo adjunto: ${a.name}${a.pages ? ` (${a.pages} páginas)` : ""} ---\n${a.text}\n--- Fin de ${a.name} ---`);
  return `${blocks.join("\n\n")}\n\n${m.content || "Analiza el archivo adjunto."}`;
}
