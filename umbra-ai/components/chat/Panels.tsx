"use client";
import { Fragment, useEffect, useMemo, useState } from "react";
import { fmtPrice, groupByMaker, makerOf } from "../modelGroups";
import { AlertTriangle, CheckCircle2, ExternalLink, FileText, Image as ImageIcon, KeyRound, Loader2, RefreshCw, Search, Trash2, Wallet, X } from "lucide-react";
import { useT } from "../AppState";
import { ROBINHOOD_CHAIN } from "@/lib/chain";
import { discoverEvmWallets, switchToRobinhood, post, type WalletOption } from "../auth/wallets";
import { BrandIcon, brandForModel, brandForProvider } from "../BrandIcon";
import type { Attachment, Conversation, ModelInfo, Settings } from "./types";

export function PanelShell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const t = useT();
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="absolute inset-0 z-20 flex justify-center overflow-y-auto bg-[rgb(var(--panel))]/95 backdrop-blur-sm animate-fadeUp" role="dialog" aria-label={title}>
      <div className="w-full max-w-[720px] px-5 py-8 sm:px-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-[22px] font-semibold tracking-[-0.02em]">{title}</h2>
          <button onClick={onClose} aria-label={t("Close")} className="rounded-lg p-2 text-muted hover:bg-raised hover:text-fg"><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function SearchPanel({ conversations, onOpen, onClose }: { conversations: Conversation[]; onOpen: (id: string) => void; onClose: () => void }) {
  const t = useT();
  const [q, setQ] = useState("");
  const ql = q.trim().toLowerCase();
  const hits = conversations
    .map((c) => {
      if (!ql) return { c, snippet: c.messages[0]?.content.slice(0, 120) || "" };
      const inTitle = c.title.toLowerCase().includes(ql);
      const m = c.messages.find((x) => x.content.toLowerCase().includes(ql));
      if (!inTitle && !m) return null;
      const s = m ? m.content : c.title;
      const i = Math.max(0, s.toLowerCase().indexOf(ql) - 40);
      return { c, snippet: (i ? "…" : "") + s.slice(i, i + 140) };
    })
    .filter(Boolean) as { c: Conversation; snippet: string }[];
  return (
    <PanelShell title={t("Search")} onClose={onClose}>
      <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3">
        <Search className="h-4 w-4 text-muted" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search the chats in this tab")} className="h-11 flex-1 bg-transparent text-[15px] focus:outline-none" />
      </div>
      <p className="mt-2 text-[12.5px] text-faint">{t("Search runs in your browser, only over the chats open in this tab.")}</p>
      <ul className="mt-5 space-y-1">
        {hits.map(({ c, snippet }) => (
          <li key={c.id}>
            <button onClick={() => onOpen(c.id)} className="w-full rounded-xl px-3 py-2.5 text-left hover:bg-raised">
              <div className="truncate text-[14px] font-medium">{c.title}</div>
              <div className="truncate text-[12.5px] text-muted">{snippet}</div>
            </button>
          </li>
        ))}
        {!hits.length && <li className="px-3 py-6 text-center text-[13.5px] text-muted">{conversations.length ? t("No results.") : t("No chats in this tab yet.")}</li>}
      </ul>
    </PanelShell>
  );
}

export function LibraryPanel({ files, onRemove, onClose }: { files: Attachment[]; onRemove: (id: string) => void; onClose: () => void }) {
  const t = useT();
  return (
    <PanelShell title={t("Library")} onClose={onClose}>
      <p className="text-[13.5px] text-muted">{t("Files you attached in this tab. They live only in the browser's memory; the server keeps none.")}</p>
      <ul className="mt-5 divide-y divide-line rounded-xl border border-line">
        {files.map((f) => (
          <li key={f.id} className="flex items-center gap-3 px-4 py-3">
            {f.kind === "image" ? <ImageIcon className="h-4 w-4 text-sky" /> : <FileText className="h-4 w-4 text-ember" />}
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px]">{f.name}</div>
              <div className="text-[12px] text-faint">{fmtSize(f.size)}{f.pages ? ` · ${t("{n} pages", { n: f.pages })}` : ""} · {f.kind === "pdf" ? t("extracted text") : t(f.kind)}</div>
            </div>
            <button onClick={() => onRemove(f.id)} aria-label={t("Remove {name}", { name: f.name })} className="rounded-lg p-2 text-muted hover:bg-raised hover:text-red-400"><Trash2 className="h-4 w-4" /></button>
          </li>
        ))}
        {!files.length && <li className="px-4 py-8 text-center text-[13.5px] text-muted">{t("No files. Use “+” in the composer or drag files into the chat.")}</li>}
      </ul>
    </PanelShell>
  );
}

export function ModelsPanel({ ownKeyHost, models, settings, setSettings, defaults, onRefresh, refreshing, onClose }: {
  ownKeyHost: string | null; models: ModelInfo[]; settings: Settings; setSettings: (s: Partial<Settings>) => void; defaults: { maxMaxTokens: number; temperature: number; maxTokens: number };
  onRefresh: () => void; refreshing: boolean; onClose: () => void;
}) {
  const t = useT();
  const [q, setQ] = useState("");
  const groups = useMemo(() => {
    const n = q.trim().toLowerCase();
    return groupByMaker(models)
      .map((g) => ({ ...g, models: n ? g.models.filter((m) => `${m.label} ${m.model} ${g.name}`.toLowerCase().includes(n)) : g.models }))
      .filter((g) => g.models.length);
  }, [models, q]);
  return (
    <PanelShell title={t("Models")} onClose={onClose}>
      <div className="flex items-center justify-between">
        <p className="text-[13.5px] text-muted">{t("Models this server has available right now.")}</p>
        <button onClick={onRefresh} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] text-muted hover:bg-raised hover:text-fg">
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} /> {t("Refresh")}
        </button>
      </div>
      {ownKeyHost && <OwnKey host={ownKeyHost} settings={settings} setSettings={setSettings} />}
      <ul className="mt-4 space-y-1.5">
        <ModelRow selected={settings.model === "auto"} onClick={() => setSettings({ model: "auto" })} title={t("Auto")} desc={t("Picks the best available, local first")} />
        <li className="pt-1">
          <label className="flex items-center gap-2 rounded-xl border border-line px-3 py-2">
            <Search className="h-3.5 w-3.5 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search models…")} aria-label={t("Search models…")} className="w-full bg-transparent text-[13.5px] text-fg placeholder:text-muted focus:outline-none" />
          </label>
        </li>
        {groups.map((g) => (
          <Fragment key={g.key}>
            <li className="flex items-center gap-2 px-1 pb-0.5 pt-4 text-[13px] font-semibold text-fg">
              <BrandIcon label={g.name} brand={g.local ? "qwen" : g.brand} className="h-4 w-4" color />
              {g.local ? t("Private · runs on Forgotn") : g.name}
              <span className="font-normal text-faint">{g.models.length}</span>
            </li>
            {g.models.map((m) => (
          <ModelRow
            key={m.id}
            selected={settings.model === m.id}
            disabled={settings.privateOnly && !m.local}
            onClick={() => setSettings({ model: m.id })}
            icon={<BrandIcon label={makerOf(m).name} brand={brandForModel(m.provider, m.model)} className="h-4 w-4" color />}
            title={m.label}
            desc={`${m.local ? t("local: never leaves your infrastructure") : m.model}${m.vision ? ` · ${t("supports images")}` : ""}${m.imageOut ? ` · ${t("makes images")}` : ""}${!m.local && m.priceIn != null ? ` · ${t(fmtPrice(m.priceIn))} / ${t(fmtPrice(m.priceOut))} ${t("per 1M")}` : ""}`}
          />
            ))}
          </Fragment>
        ))}
      </ul>
      {!models.length && (
        <div className="mt-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-4 text-[13px] text-amber-200/90">
          {t("No model is configured. Set EMBEDDED_MODEL_PATH, start Ollama, or configure an API in the .env file (see /docs).")}
        </div>
      )}

      <h3 className="mt-8 text-[15px] font-semibold">{t("Parameters")}</h3>
      <div className="mt-3 space-y-5 rounded-xl border border-line p-4">
        <label className="block">
          <div className="flex justify-between text-[13.5px]"><span>{t("Temperature")}</span><span className="font-mono text-muted">{settings.temperature.toFixed(2)}</span></div>
          <input type="range" min={0} max={2} step={0.05} value={settings.temperature} onChange={(e) => setSettings({ temperature: Number(e.target.value) })} className="mt-2 w-full accent-[#679ff3]" />
          <p className="mt-1 text-[12px] text-faint">{t("Lower = more precise and repeatable. Higher = more creative. (Current Claude models ignore this setting.)")}</p>
        </label>
        <label className="block">
          <div className="flex justify-between text-[13.5px]"><span>{t("Max answer tokens")}</span><span className="font-mono text-muted">{settings.maxTokens}</span></div>
          <input type="range" min={64} max={defaults.maxMaxTokens} step={64} value={settings.maxTokens} onChange={(e) => setSettings({ maxTokens: Number(e.target.value) })} className="mt-2 w-full accent-[#679ff3]" />
        </label>
        <button onClick={() => setSettings({ temperature: defaults.temperature, maxTokens: defaults.maxTokens })} className="text-[12.5px] text-muted underline underline-offset-2 hover:text-fg">{t("Reset to server defaults")}</button>
      </div>
      <p className="mt-3 text-[12px] text-faint">{t("These settings live only in this tab and are sent with each message.")}</p>
    </PanelShell>
  );
}

/** The user's own key for the OpenAI-compatible provider. It lives in this tab's memory only. */
function OwnKey({ host, settings, setSettings }: { host: string; settings: Settings; setSettings: (s: Partial<Settings>) => void }) {
  const t = useT();
  const [draft, setDraft] = useState("");
  const save = () => {
    const k = draft.trim();
    if (k.length < 10) return;
    setSettings({ apiKey: k, privateOnly: false });
    setDraft("");
  };
  return (
    <div id="own-key" className="mt-5">
      <h3 className="text-[15px] font-semibold">{t("Your own API key")}</h3>
      <div className="mt-3 rounded-xl border border-line p-4">
        <p className="text-[13px] text-muted">{t("Paste your own {host} key to use any of its models without the free-message limit. You pay {host} directly.", { host })}</p>
        {settings.apiKey ? (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-[#3f7fe8]/40 bg-[#3f7fe8]/[0.08] px-3 py-2.5">
            <span className="flex items-center gap-2 text-[13.5px]"><KeyRound className="h-4 w-4 text-[#8fb8ff]" /> {t("Key added")} <span className="font-mono text-muted">…{settings.apiKey.slice(-4)}</span></span>
            <button onClick={() => setSettings({ apiKey: "" })} className="text-[12.5px] text-muted underline underline-offset-2 hover:text-fg">{t("Remove")}</button>
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); save(); }} className="mt-3 flex gap-2">
            <input
              type="password"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="sk-or-v1-…"
              autoComplete="off"
              spellCheck={false}
              aria-label={t("Your own API key")}
              className="min-w-0 flex-1 rounded-lg border border-line bg-raised/40 px-3 py-2 font-mono text-[13px] text-fg placeholder:text-faint focus:border-fg/30 focus:outline-none"
            />
            <button type="submit" disabled={draft.trim().length < 10} className="rounded-lg bg-fg px-3.5 py-2 text-[13px] font-medium text-[rgb(var(--panel))] disabled:opacity-30">{t("Use key")}</button>
          </form>
        )}
        <p className="mt-3 text-[12px] text-faint">{t("The key stays in this tab only. It is sent with each message so the server can pass it to {host}, and it is never saved or logged. Closing the tab forgets it. It works only with {host} models, so pick one of them below.", { host })}</p>
      </div>
    </div>
  );
}

function ModelRow({ selected, disabled, onClick, icon, title, desc }: { selected: boolean; disabled?: boolean; onClick: () => void; icon?: React.ReactNode; title: string; desc: string }) {
  const t = useT();
  return (
    <li>
      <button disabled={disabled} onClick={onClick} className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-45 ${selected ? "border-fg/40 bg-raised" : "border-line hover:bg-raised"}`}>
        <span className="grid h-5 w-5 place-items-center text-muted">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px]">{title}</span>
          <span className="block truncate text-[12px] text-faint">{desc}{disabled ? ` · ${t("turn off Private")}` : ""}</span>
        </span>
        {selected && <CheckCircle2 className="h-4 w-4" />}
      </button>
    </li>
  );
}

type PrivacyStatus = {
  memory: boolean; persistentHistory: boolean; autosave: boolean; analytics: boolean; browserStorage: boolean; tempFiles: string;
  database: { tables: { table: string; columns: string[]; rows: number }[]; conversationTables: number };
  logs: { fields: string[]; content: boolean; ip: boolean };
  session: { method: string; expiresAt: number; ttlHours: number; runningGenerations: number } | null;
  providers: { id: string; label: string; configured: boolean; local: boolean | null; policy: { processor: string; location: string; sent: string; retention: string; policyUrl?: string } | null }[];
};

export function PrivacyPanel({ onClose, onWipe, wiping, wipeResult, browserCheck }: {
  onClose: () => void; onWipe: () => void; wiping: boolean; wipeResult: string | null; browserCheck: { local: number; session: number; cookiesVisible: number };
}) {
  const t = useT();
  const [s, setS] = useState<PrivacyStatus | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  useEffect(() => {
    fetch("/api/privacy/status").then((r) => r.json()).then(setS).catch(() => {});
    fetch("/api/privacy/logs").then((r) => r.json()).then((j) => setLogs(j.lines || [])).catch(() => {});
  }, []);
  const rows: [string, string, boolean][] = s
    ? [
        [t("Permanent memory"), t("off"), !s.memory],
        [t("Persistent history"), t("off"), !s.persistentHistory],
        [t("Autosave"), t("off"), !s.autosave],
        [t("Conversation analytics"), t("off"), !s.analytics],
        [t("Temporary files"), t("in memory only while in use"), s.tempFiles === "in-memory-only"],
        [t("Database tables holding messages"), String(s.database.conversationTables), s.database.conversationTables === 0],
        [t("Browser storage (local/session)"), t("{n} keys", { n: browserCheck.local + browserCheck.session }), browserCheck.local + browserCheck.session === 0],
        [t("Cookies readable by JavaScript"), String(browserCheck.cookiesVisible), browserCheck.cookiesVisible === 0],
      ]
    : [];
  return (
    <PanelShell title={t("Privacy")} onClose={onClose}>
      {!s && <div className="flex items-center gap-2 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> {t("Checking the server…")}</div>}
      {s && (
        <>
          <p className="text-[13.5px] text-muted">{t("Real status, read right now from this server and your browser.")}</p>
          <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
            {rows.map(([k, v, ok]) => (
              <li key={k} className="flex items-center justify-between gap-3 px-4 py-3 text-[14px]">
                <span>{k}</span>
                <span className={`inline-flex shrink-0 items-center gap-1.5 text-[13px] ${ok ? "text-emerald-400" : "text-amber-400"}`}>
                  {ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />} {v}
                </span>
              </li>
            ))}
          </ul>

          <h3 className="mt-8 text-[15px] font-semibold">{t("AI providers")}</h3>
          <div className="mt-3 space-y-2">
            {s.providers.map((p) => (
              <div key={p.id} className="rounded-xl border border-line p-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-[14px] font-medium"><BrandIcon brand={brandForProvider(p.id, p.label)} className="h-4 w-4" color />{t(p.label)}</span>
                  <span className={`rounded-md px-2 py-0.5 text-[11.5px] ${!p.configured ? "bg-raised text-faint" : p.local ? "bg-emerald-400/10 text-emerald-400" : "bg-amber-400/10 text-amber-400"}`}>
                    {!p.configured ? t("not configured") : p.local ? t("local") : t("external")}
                  </span>
                </div>
                {p.policy && (
                  <dl className="mt-2 grid gap-1 text-[12.5px] text-muted sm:grid-cols-[110px_1fr]">
                    <dt className="text-faint">{t("Processor")}</dt><dd>{t(p.policy.processor)}</dd>
                    <dt className="text-faint">{t("Where")}</dt><dd>{t(p.policy.location)}</dd>
                    <dt className="text-faint">{t("What it receives")}</dt><dd>{t(p.policy.sent)}</dd>
                    <dt className="text-faint">{t("Retention")}</dt><dd>{t(p.policy.retention)}{p.policy.policyUrl && <> <a className="underline" href={p.policy.policyUrl} target="_blank" rel="noopener noreferrer">{t("Policy")}</a></>}</dd>
                  </dl>
                )}
              </div>
            ))}
          </div>

          <h3 className="mt-8 text-[15px] font-semibold">{t("What the database stores")}</h3>
          <div className="mt-3 rounded-xl border border-line p-4 font-mono text-[12px] text-muted">
            {s.database.tables.map((tb) => (
              <div key={tb.table}><span className="text-ember">{tb.table}</span>({tb.columns.join(", ")}) <span className="text-faint">· {t("{n} rows", { n: tb.rows })}</span></div>
            ))}
          </div>

          <h3 className="mt-8 text-[15px] font-semibold">{t("Latest technical log lines")}</h3>
          <div className="mt-3 max-h-48 overflow-auto rounded-xl border border-line p-4 font-mono text-[11.5px] leading-relaxed text-muted">
            {logs.length ? logs.map((l, i) => <div key={i} className="whitespace-nowrap">{l}</div>) : t("No entries.")}
          </div>
          <p className="mt-2 text-[12px] text-faint">{t("Possible fields: {f}. Never text, file names, IP or user. The hosting provider may keep stdout logs and its own access logs.", { f: s.logs.fields.join(", ") })}</p>

          {s.session && (
            <p className="mt-6 text-[13px] text-muted">
              {t("Current session: {m} · expires {d} · answers running: {n}", { m: s.session.method, d: new Date(s.session.expiresAt).toLocaleString(), n: s.session.runningGenerations })}
            </p>
          )}
        </>
      )}

      <div className="mt-8 rounded-2xl border border-red-500/25 bg-red-500/[0.05] p-5">
        <div className="text-[14px] font-semibold">{t("Wipe the whole session")}</div>
        <p className="mt-1 text-[13px] text-muted">{t("Stops running answers, deletes every chat and file in this tab, deletes your session on the server, deletes the cookie and asks the browser to clear this site\u2019s cache and storage.")}</p>
        <button onClick={onWipe} disabled={wiping} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#e5484d] py-3 text-[14px] font-semibold tracking-wide text-white transition hover:bg-[#d13d42] disabled:opacity-60">
          {wiping ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} {t("WIPE THE WHOLE SESSION")}
        </button>
        {wipeResult && <p role="status" className="mt-3 text-[13px] text-emerald-400">{wipeResult}</p>}
      </div>
    </PanelShell>
  );
}

function fmtSize(n: number) {
  return n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
}

type Balances = { eth: string; tokens: { symbol: string; address: string; balance: string | null }[] };

/**
 * The wallet on Robinhood Chain. Reads the address from the browser wallet
 * (not from the server, which only holds a hash of it) and asks this server
 * to read balances from the chain. Nothing is stored.
 */
export function WalletPanel({ userMethod, onClose }: { userMethod: string; onClose: () => void }) {
  const t = useT();
  const [wallets, setWallets] = useState<WalletOption[] | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [bal, setBal] = useState<Balances | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [onChain, setOnChain] = useState<boolean | null>(null);

  useEffect(() => {
    discoverEvmWallets().then(setWallets);
  }, []);

  async function connect(w: WalletOption) {
    setBusy(true);
    setErr(null);
    try {
      const accts = (await w.provider.request({ method: "eth_requestAccounts" })) as string[];
      if (!accts?.[0]) throw new Error("The wallet did not share an account.");
      setAddress(accts[0]);
      await switchToRobinhood(w.provider).then(() => setOnChain(true)).catch(() => setOnChain(false));
      setBal(await post<Balances>("/api/chain/balances", { address: accts[0] }));
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      setErr(/reject|denied|cancel/i.test(m) ? t("You cancelled the request in your wallet.") : t(m));
    } finally {
      setBusy(false);
    }
  }

  const fmt = (v: string | null) => (v == null ? "—" : Number(v).toLocaleString("en-US", { maximumFractionDigits: 6 }));

  return (
    <PanelShell title={t("Wallet")} onClose={onClose}>
      <div className="flex items-center gap-3 rounded-xl border border-line p-4">
        <img src={ROBINHOOD_CHAIN.logo} alt="" className="h-9 w-9 rounded-lg" />
        <div className="min-w-0 flex-1">
          <div className="text-[14.5px] font-semibold">Robinhood Chain</div>
          <div className="text-[12.5px] text-muted">{t("Chain ID")} {ROBINHOOD_CHAIN.id} · {t("Gas token")} ETH</div>
        </div>
        <a href={ROBINHOOD_CHAIN.explorer} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-[12.5px] text-muted hover:text-fg">{t("Explorer")} <ExternalLink className="h-3 w-3" /></a>
      </div>

      {userMethod !== "evm" && (
        <p className="mt-3 text-[12.5px] text-faint">{t("You signed in without a wallet. You can still view a wallet's balances here.")}</p>
      )}

      {!address && (
        <div className="mt-5 space-y-2">
          {wallets === null && <div className="flex items-center gap-2 text-[13px] text-muted"><Loader2 className="h-4 w-4 animate-spin" /> {t("Looking for wallets…")}</div>}
          {wallets?.map((w) => (
            <button key={w.id} onClick={() => connect(w)} disabled={busy} className="flex h-11 w-full items-center gap-2.5 rounded-xl border border-line px-3.5 text-left text-[14px] hover:bg-raised disabled:opacity-50">
              {w.icon ? <img src={w.icon} alt="" className="h-4 w-4 rounded" /> : <Wallet className="h-4 w-4" />} {w.name}
              {busy && <Loader2 className="ml-auto h-4 w-4 animate-spin" />}
            </button>
          ))}
          {wallets && !wallets.length && <p className="rounded-xl border border-line p-3.5 text-[13px] text-muted">{t("No wallet detected in this browser. Install an extension such as MetaMask, Rabby or Coinbase Wallet, then open this window again.")}</p>}
        </div>
      )}

      {address && (
        <div className="mt-5">
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-mono text-muted">{address.slice(0, 6)}…{address.slice(-4)}</span>
            <a href={`${ROBINHOOD_CHAIN.explorer}/address/${address}`} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-muted hover:text-fg">{t("View on explorer")} <ExternalLink className="h-3 w-3" /></a>
          </div>
          {onChain === false && <p className="mt-2 text-[12.5px] text-amber-400">{t("Your wallet is not on Robinhood Chain. Balances below are still read from Robinhood Chain.")}</p>}
          <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
            <li className="flex items-center justify-between px-4 py-3 text-[14px]"><span>ETH</span><span className="font-mono">{bal ? fmt(bal.eth) : <Loader2 className="h-4 w-4 animate-spin" />}</span></li>
            {bal?.tokens.map((tk) => (
              <li key={tk.address} className="flex items-center justify-between px-4 py-3 text-[14px]"><span>{tk.symbol}</span><span className="font-mono">{fmt(tk.balance)}</span></li>
            ))}
          </ul>
          <button onClick={() => wallets?.[0] && connect(wallets[0])} disabled={busy} className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] text-muted hover:text-fg"><RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} /> {t("Refresh")}</button>
        </div>
      )}
      {err && <p role="alert" className="mt-3 rounded-lg border border-red-500/20 bg-red-500/[0.06] px-3 py-2 text-[12.5px] text-red-300">{err}</p>}
      <p className="mt-6 text-[12px] text-faint">{t("The address comes from your wallet in this tab. The server reads the balances from Robinhood Chain's public RPC for this request only and does not store or log the address. The RPC operator sees the server's IP and the address queried.")}</p>
    </PanelShell>
  );
}
