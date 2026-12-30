"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, FileText, Loader2, Lock, MessageSquare, Mic, Plus, Square, X } from "lucide-react";
import { ModelMenu } from "./ModelMenu";
import { useApp } from "../AppState";
import { uid, type Attachment, type ModelInfo, type PlanState, type Settings } from "./types";

const PLAN_NAMES: Record<string, string> = { pro: "Pro", proplus: "Pro+", max: "Max" };
const TEXT_EXT = /\.(txt|md|markdown|csv|tsv|json|jsonl|xml|yaml|yml|toml|ini|log|html|css|scss|js|jsx|ts|tsx|mjs|cjs|py|rb|go|rs|java|kt|swift|c|h|cpp|hpp|cs|php|sh|bash|zsh|sql|r|lua|dart|vue|svelte|env\.example)$/i;
const MAX_TEXT = 512 * 1024;
const MAX_IMG = 5 * 1024 * 1024;

type Props = {
  settings: Settings;
  setSettings: (s: Partial<Settings>) => void;
  models: ModelInfo[];
  busy: boolean;
  remaining: number | null;
  limit: number;
  /** An active paid plan, if any. */
  plan?: PlanState;
  /** Opens the plan picker. */
  onPaywall?: () => void;
  onSend: (text: string, attachments: Attachment[]) => void;
  onStop: () => void;
  /** Opens the place where the user can paste their own key, when the server allows it. */
  onOwnKey?: () => void;
  onFilesRead: (a: Attachment[]) => void;
  placeholder: string;
  initialText?: string;
  autoFocus?: boolean;
};

export function Composer(p: Props) {
  const { t, lang } = useApp();
  const [text, setText] = useState(p.initialText || "");
  const [atts, setAtts] = useState<Attachment[]>([]);
  const [reading, setReading] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [micAsk, setMicAsk] = useState(false);
  const micOk = useRef(false);
  const recRef = useRef<{ stop: () => void } | null>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = Math.min(220, el.scrollHeight) + "px";
  }, [text]);
  useEffect(() => {
    if (p.autoFocus) ta.current?.focus();
  }, [p.autoFocus]);

  async function readFiles(files: FileList | File[]) {
    setReading(true);
    setNote(null);
    const out: Attachment[] = [];
    for (const f of Array.from(files).slice(0, 6)) {
      try {
        if (f.type.startsWith("image/")) {
          if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(f.type)) throw new Error(t("{name}: image format not supported", { name: f.name }));
          if (f.size > MAX_IMG) throw new Error(t("{name}: the image is over 5 MB", { name: f.name }));
          const data = await toBase64(f);
          out.push({ id: uid(), name: f.name, kind: "image", size: f.size, image: { mime: f.type, data } });
        } else if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) {
          const r = await fetch("/api/files/extract", { method: "POST", body: f, headers: { "content-type": "application/pdf" } });
          const j = await r.json();
          if (!r.ok) throw new Error(`${f.name}: ${t(j.error || "could not be read")}`);
          out.push({ id: uid(), name: f.name, kind: "pdf", size: f.size, text: j.text, pages: j.pages });
        } else if (f.type.startsWith("text/") || TEXT_EXT.test(f.name) || f.type === "application/json") {
          if (f.size > MAX_TEXT) throw new Error(t("{name}: the text file is over 512 KB", { name: f.name }));
          out.push({ id: uid(), name: f.name, kind: "text", size: f.size, text: await f.text() });
        } else throw new Error(t("{name}: file type not supported (use text, code, PDF or images)", { name: f.name }));
      } catch (e) {
        setNote(e instanceof Error ? e.message : String(e));
      }
    }
    setAtts((a) => [...a, ...out]);
    p.onFilesRead(out);
    setReading(false);
  }

  function send() {
    if (p.busy || (p.remaining === 0 && !p.settings.apiKey && !p.plan)) return;
    const t = text.trim();
    if (!t && !atts.length) return;
    p.onSend(t, atts);
    setText("");
    setAtts([]);
    setNote(null);
  }

  function startMic() {
    const SR = (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
    if (!SR) return setNote(t("This browser does not support voice dictation."));
    if (!micOk.current) return setMicAsk(true);
    const rec = new SR();
    rec.lang = lang === "zh" ? "zh-CN" : "en-US";
    rec.interimResults = false;
    rec.onresult = (e: any) => setText((t) => (t ? t + " " : "") + Array.from(e.results as ArrayLike<any>).map((r: any) => r[0].transcript).join(" "));
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
    recRef.current = rec;
    setListening(true);
  }

  const hasImages = atts.some((a) => a.kind === "image");

  return (
    <div
      className="rounded-[22px] border border-line bg-surface shadow-[0_10px_40px_-10px_rgba(0,0,0,.5)]"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.files.length) readFiles(e.dataTransfer.files);
      }}
    >
      <div className="flex items-center justify-between px-5 pb-2 pt-3 text-[13px] text-muted">
        {p.settings.apiKey ? (
          <span className="text-[#8fb8ff]">{t("Using your own API key")}</span>
        ) : p.remaining === 0 && !p.plan ? (
          <span className="text-red-300">
            {t("No free messages left")} · <button type="button" onClick={p.onPaywall} className="font-semibold text-[#8fb8ff] underline underline-offset-2 hover:text-fg">{t("Get a plan to keep chatting")}</button>
          </span>
        ) : p.plan ? (
          <span className="text-[#8fb8ff]">
            {t("{plan} plan", { plan: PLAN_NAMES[p.plan.id] || p.plan.id })} · {t("{usd} credit left", { usd: `$${p.plan.creditUsd.toFixed(2)}` })} · {t("until {date}", { date: new Date(p.plan.until).toLocaleDateString(lang === "zh" ? "zh-CN" : "en-US", { month: "short", day: "numeric" }) })}
          </span>
        ) : (
          <span className={p.remaining === 0 ? "text-red-300" : undefined}>
            {p.remaining === 0 ? t("No free messages left") : p.remaining == null ? t("No history: this chat disappears when you close the tab") : t(p.remaining === 1 ? "{n} free message left" : "{n} free messages left", { n: p.remaining })}
            {p.remaining != null && p.remaining <= 3 && (
              <> · <a href="/pricing" className="underline underline-offset-2 hover:text-fg">{t("Get a plan")}</a></>
            )}
            {p.onOwnKey && p.remaining != null && p.remaining <= 3 && (
              <> · <button type="button" onClick={p.onOwnKey} className="underline underline-offset-2 hover:text-fg">{t("Use your own key")}</button></>
            )}
          </span>
        )}
        {hasImages && <span className="hidden text-[12px] text-faint sm:inline">{t("Images need a model with vision")}</span>}
      </div>
      {(atts.length > 0 || reading || note) && (
        <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
          {atts.map((a) => (
            <span key={a.id} className="group inline-flex max-w-[220px] items-center gap-1.5 rounded-lg border border-line bg-raised/60 py-1 pl-2 pr-1 text-[12.5px]">
              {a.kind === "image" ? <img src={`data:${a.image!.mime};base64,${a.image!.data}`} alt="" className="h-5 w-5 rounded object-cover" /> : <FileText className="h-3.5 w-3.5 text-ember" />}
              <span className="truncate">{a.name}</span>
              <button onClick={() => setAtts((x) => x.filter((y) => y.id !== a.id))} aria-label={`Quitar ${a.name}`} className="rounded p-0.5 text-faint hover:bg-raised hover:text-fg"><X className="h-3 w-3" /></button>
            </span>
          ))}
          {reading && <span className="inline-flex items-center gap-1.5 text-[12.5px] text-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Leyendo…</span>}
          {note && <span className="text-[12.5px] text-red-400">{note}</span>}
        </div>
      )}
      {micAsk && (
        <div className="mx-3 mb-2 rounded-xl border border-line bg-raised/50 p-3 text-[12.5px] text-muted">
          {t("Dictation uses your browser\u2019s speech recognition. In Chrome and Edge the audio is sent to Google or Microsoft servers to be transcribed. Continue?")}
          <div className="mt-2 flex gap-2">
            <button onClick={() => { micOk.current = true; setMicAsk(false); startMic(); }} className="rounded-md bg-fg px-2.5 py-1 text-[12px] font-medium text-[rgb(var(--panel))]">{t("Yes, dictate")}</button>
            <button onClick={() => setMicAsk(false)} className="rounded-md px-2.5 py-1 text-[12px] hover:bg-raised">{t("Cancel")}</button>
          </div>
        </div>
      )}
      <div className="flex items-end gap-1.5 px-2.5 pb-2.5">
        <input ref={fileRef} type="file" multiple hidden onChange={(e) => { if (e.target.files) readFiles(e.target.files); e.target.value = ""; }} accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,text/*,.md,.csv,.json,.py,.js,.ts,.tsx,.jsx,.go,.rs,.java,.c,.cpp,.h,.cs,.php,.rb,.sh,.sql,.yaml,.yml,.toml,.xml,.html,.css" />
        <button onClick={() => fileRef.current?.click()} aria-label={t("Attach files")} title={t("Attach files (text, code, PDF, images)")} className="mb-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-raised hover:text-fg"><Plus className="h-[18px] w-[18px]" /></button>
        <button
          onClick={() => p.setSettings({ privateOnly: !p.settings.privateOnly })}
          aria-pressed={p.settings.privateOnly}
          title={p.settings.privateOnly ? t("Private: local models only. Click to allow external ones.") : t("External models allowed. Click to limit to local ones.")}
          className={`mb-0.5 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[14px] font-medium transition ${p.settings.privateOnly ? "bg-priv text-privfg" : "border border-line text-muted hover:text-fg"}`}
        >
          <Lock className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{t("Private")}</span>
        </button>
        <button
          onClick={() => p.setSettings({ direct: !p.settings.direct })}
          aria-pressed={p.settings.direct}
          title={t("Direct: frank answers, no lectures, no hedging")}
          className={`mb-0.5 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[14px] transition ${p.settings.direct ? "bg-ember/15 text-ember" : "border border-line text-fg/85 hover:text-fg"}`}
        >
          <MessageSquare className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{t("Direct")}</span>
        </button>
        <label htmlFor="composer" className="sr-only">{t("Message")}</label>
        <textarea
          id="composer"
          ref={ta}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => {
            const files = Array.from(e.clipboardData.files);
            if (files.length) { e.preventDefault(); readFiles(files); }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={p.placeholder}
          className="max-h-[220px] min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-[15.5px] leading-6 text-fg placeholder:text-muted focus:outline-none"
        />
        <div className="mb-0.5 flex shrink-0 items-center gap-0.5">
          <ModelMenu models={p.models} value={p.settings.model} privateOnly={p.settings.privateOnly} onChange={(model) => p.setSettings({ model })} onPrivateChange={(privateOnly) => p.setSettings({ privateOnly })} />
          <button onClick={() => (listening ? recRef.current?.stop() : startMic())} aria-label={listening ? t("Stop dictation") : t("Dictate by voice")} className={`grid h-9 w-9 place-items-center rounded-lg hover:bg-raised ${listening ? "text-ember" : "text-muted hover:text-fg"}`}>
            <Mic className={`h-[18px] w-[18px] ${listening ? "animate-pulseDot" : ""}`} />
          </button>
          {p.busy ? (
            <button onClick={p.onStop} aria-label={t("Stop the answer")} className="grid h-10 w-10 place-items-center rounded-full bg-fg text-[rgb(var(--panel))] transition hover:opacity-85"><Square className="h-3.5 w-3.5 fill-current" /></button>
          ) : (
            <button onClick={send} disabled={(!text.trim() && !atts.length) || (p.remaining === 0 && !p.settings.apiKey && !p.plan)} aria-label={t("Send")} className="grid h-10 w-10 place-items-center rounded-full bg-fg text-[rgb(var(--panel))] transition hover:opacity-85 disabled:opacity-30"><ArrowUp className="h-[18px] w-[18px]" /></button>
          )}
        </div>
      </div>
    </div>
  );
}

function toBase64(f: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1] || "");
    r.onerror = () => rej(new Error("Could not read the image"));
    r.readAsDataURL(f);
  });
}

