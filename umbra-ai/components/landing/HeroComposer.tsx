"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, Lock, MessageSquare, Plus } from "lucide-react";
import { useApp } from "../AppState";

const EXAMPLES = [
  "Can a hospital charge me out-of-network rates for an emergency?",
  "Walk me through my rental contract clause by clause",
  "Write a Python script that renames my photos by date",
  "What should I ask before signing a mortgage?",
];

/**
 * The composer on the landing page. Typing here and pressing send takes you
 * into the real chat with that question (after signing in if needed).
 * The bottom strip shows the newest line of the server's real technical log.
 */
export function HeroComposer({ signedIn }: { signedIn: boolean }) {
  const { openLogin, setPendingPrompt, t } = useApp();
  const router = useRouter();
  const [text, setText] = useState("");
  const [ex, setEx] = useState(0);
  const [log, setLog] = useState<string>("");
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const t = setInterval(() => setEx((i) => (i + 1) % EXAMPLES.length), 4200);
    fetch("/api/session").then((r) => r.json()).then((j) => setLeft(j.remaining ?? j.limit ?? null)).catch(() => {});
    fetch("/api/privacy/logs").then((r) => r.json()).then((j) => setLog(j.lines?.[0] || "")).catch(() => {});
    return () => clearInterval(t);
  }, []);

  function submit() {
    const q = text.trim() || t(EXAMPLES[ex]);
    setPendingPrompt(q);
    if (signedIn) router.push("/chat");
    else openLogin();
  }

  const rid = log.match(/rid=([0-9a-f]+)/)?.[1] || "";
  const head = log.replace(/\s*rid=[0-9a-f]+/, "");

  return (
    <div className="mx-auto w-full max-w-[660px] text-left rounded-[26px] border border-white/[0.08] bg-[#121212]/85 p-1.5 shadow-[0_30px_80px_-20px_rgba(0,0,0,.8)] backdrop-blur-xl">
      <div className="px-4 pb-2 pt-2.5 text-[13px] text-neutral-300">{left == null ? "\u00a0" : t(left === 1 ? "{n} free message left" : "{n} free messages left", { n: left })}</div>
      <div className="rounded-[20px] border border-white/[0.07] bg-[#181818]">
        <label htmlFor="hero-q" className="sr-only">{t("Type your question")}</label>
        <textarea
          id="hero-q"
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={t(EXAMPLES[ex])}
          className="block w-full resize-none bg-transparent px-4 pt-3.5 text-[16px] text-white placeholder:text-neutral-400 focus:outline-none"
        />
        <div className="flex items-center gap-2 px-3 pb-3 pt-1">
          <button onClick={submit} aria-label={t("Attach in chat")} className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/5 hover:text-white"><Plus className="h-[18px] w-[18px]" /></button>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-priv px-2.5 py-1.5 text-[13.5px] font-medium text-privfg"><Lock className="h-3.5 w-3.5" /> {t("Private")}</span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] px-2.5 py-1.5 text-[13.5px] text-neutral-200"><MessageSquare className="h-3.5 w-3.5" /> {t("Direct")}</span>
          <span className="ml-auto pr-2 text-[13.5px] text-neutral-300">{t("Auto")}</span>
          <button onClick={submit} aria-label={t("Send")} className="grid h-10 w-10 place-items-center rounded-full bg-white text-black transition hover:bg-neutral-200">
            <ArrowUp className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>
      <a href="/privacy#logs" className="flex items-center gap-2 overflow-hidden px-4 pb-2 pt-2.5 text-[13px]">
        <Lock className="h-3.5 w-3.5 shrink-0 text-neutral-300" />
        <span className="shrink-0 font-medium text-white">{t("How the server logs it")}</span>
        <span className="truncate font-mono text-[12px] text-neutral-400 [mask-image:linear-gradient(90deg,#000_70%,transparent)]">
          {log ? `${head} rid=${rid.match(/.{1,8}/g)?.join(" ")}` : t("no text, no IP, no user: only route, status, time and size")}
        </span>
      </a>
    </div>
  );
}
