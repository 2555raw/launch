"use client";
import { useEffect, useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { useApp } from "../AppState";

type Plan = { id: string; name: string; usd: number; creditUsd: number; days: number };

/** Shown when the free messages are used up: pick a plan to keep chatting. */
export function Paywall({ limit, onClose, reason = "out" }: { limit: number; onClose: () => void; reason?: "out" | "model" }) {
  const { t } = useApp();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [enabled, setEnabled] = useState(true);
  const [sel, setSel] = useState("pro");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/billing")
      .then((r) => r.json())
      .then((j) => {
        setPlans(j.plans || []);
        setEnabled(Boolean(j.enabled));
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  async function buy() {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/billing/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ plan: sel }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && typeof j.url === "string" && j.url.startsWith("https://")) {
        window.location.href = j.url;
        return;
      }
      setErr(t(j.error || "The payment page could not be created. Try again later."));
    } catch {
      setErr(t("Lost the connection to the server."));
    }
    setBusy(false);
  }

  const plan = plans.find((p) => p.id === sel);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="paywall-title" className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="relative w-full max-w-[440px] rounded-[22px] border border-line bg-panel p-6 shadow-2xl sm:p-7">
        <button onClick={onClose} aria-label={t("Close")} className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:bg-raised hover:text-fg"><X className="h-4 w-4" /></button>
        <h2 id="paywall-title" className="pr-8 text-[22px] font-semibold tracking-[-0.02em] text-fg">{reason === "model" ? t("This model needs a plan") : t("You've used your {n} free messages", { n: limit })}</h2>
        <p className="mt-2 text-[14px] text-muted">{reason === "model" ? t("Free messages work with Private mode and the cheaper models. Get a plan to use every model. Pay once with any crypto.") : t("Get a plan to keep chatting. Pay once with any crypto. Nothing renews.")}</p>

        <div className="mt-5 space-y-2">
          {plans.map((p) => (
            <button
              key={p.id}
              onClick={() => setSel(p.id)}
              aria-pressed={p.id === sel}
              className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition ${p.id === sel ? "border-[#3b82f6] bg-[#3b82f6]/10" : "border-line hover:bg-raised"}`}
            >
              <span>
                <span className="block text-[15px] font-semibold text-fg">{p.name}</span>
                <span className="block text-[12.5px] text-muted">{t("{usd} credit for external models", { usd: `$${p.creditUsd}` })}</span>
              </span>
              <span className="text-[17px] font-semibold text-fg">${p.usd}</span>
            </button>
          ))}
          {!plans.length && <div className="grid h-[180px] place-items-center"><Loader2 className="h-5 w-5 animate-spin text-muted" /></div>}
        </div>

        <ul className="mt-5 space-y-2 text-[13.5px] text-muted">
          <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#8fb8ff]" />{t("Unlimited messages in Private mode")}</li>
          <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#8fb8ff]" />{t("{n} days, then it simply ends", { n: plan?.days ?? 30 })}</li>
        </ul>

        <button onClick={buy} disabled={busy || !enabled || !plan} className="mt-6 w-full rounded-xl bg-fg py-3 text-[15px] font-semibold text-[rgb(var(--panel))] transition hover:opacity-90 disabled:opacity-50">
          {!enabled ? t("Coming soon") : busy ? t("Opening the payment page…") : plan ? t("Get {plan}", { plan: plan.name }) : "…"}
        </button>
        {err && <p role="alert" className="mt-3 text-[13px] text-red-300">{err}</p>}
        <a href="/pricing" className="mt-3 block text-center text-[13px] text-muted underline-offset-2 hover:text-fg hover:underline">{t("Compare plans")}</a>
      </div>
    </div>
  );
}
