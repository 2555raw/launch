"use client";
import { useState } from "react";
import { Check, Image as ImageIcon, Infinity as InfinityIcon, Layers, Lock, MessageSquare, Wallet } from "lucide-react";
import { useApp } from "./AppState";

type Plan = { id: string; name: string; usd: number; creditUsd: number; days: number };

const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

export function Pricing({ plans, signedIn, enabled, freeMessages }: { plans: Plan[]; signedIn: boolean; enabled: boolean; freeMessages: number }) {
  const { t, openLogin } = useApp();
  const [sel, setSel] = useState(plans[0]?.id);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const plan = plans.find((p) => p.id === sel) || plans[0];

  async function buy() {
    if (!signedIn) return openLogin();
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/billing/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ plan: plan.id }) });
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

  const Row = ({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) => (
    <li className="flex items-start gap-3 text-[15px] text-neutral-200">
      <span className="mt-[3px] text-neutral-400">{icon}</span>
      <span>{children}</span>
    </li>
  );

  return (
    <section className="relative overflow-hidden px-5 pb-24 pt-16 sm:px-8 sm:pt-24">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(700px_420px_at_50%_35%,rgba(37,99,235,0.22),transparent_70%)]" />
      <div className="relative mx-auto max-w-[960px]">
        <h1 className="text-center text-[40px] font-semibold leading-[1.05] tracking-[-0.04em] sm:text-[60px]">
          {t("Pay once.")} <span className="text-neutral-400">{t("Nothing renews.")}</span>
        </h1>
        <p className="mt-4 text-center text-[16px] text-neutral-400">{t("Private AI, free to start. Pay with any crypto.")}</p>

        <div className="mt-12 grid gap-4 rounded-[28px] border border-white/10 bg-white/[0.03] p-3 md:grid-cols-2">
          {/* Free */}
          <div className="rounded-[22px] p-6 sm:p-8">
            <h2 className="text-[22px] font-semibold">{t("Basic")}</h2>
            <div className="mt-6 flex items-baseline gap-3">
              <span className="text-[52px] font-semibold leading-none tracking-[-0.03em]">$0</span>
              <span className="text-[14px] text-neutral-400">{t("with an account")}</span>
            </div>
            <a href={signedIn ? "/chat" : undefined} onClick={signedIn ? undefined : openLogin} className="mt-6 block cursor-pointer rounded-xl border border-white/10 bg-white/[0.04] py-3 text-center text-[15px] font-semibold hover:bg-white/[0.08]">
              {signedIn ? t("Open chat") : t("Start free")}
            </a>
            <ul className="mt-6 space-y-3.5 border-t border-white/10 pt-6">
              <Row icon={<MessageSquare className="h-4 w-4" />}>{t("{n} free messages, with any model", { n: freeMessages })}</Row>
              <Row icon={<Lock className="h-4 w-4" />}>{t("Private mode on Forgotn's own server")}</Row>
              <Row icon={<ImageIcon className="h-4 w-4" />}>{t("Generate images")}</Row>
            </ul>
          </div>

          {/* Paid */}
          <div className="rounded-[22px] border border-white/10 bg-black p-6 sm:p-8">
            <div role="tablist" aria-label={t("Plans")} className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 p-1">
              {plans.map((p) => (
                <button
                  key={p.id}
                  role="tab"
                  aria-selected={p.id === plan.id}
                  onClick={() => setSel(p.id)}
                  className={`rounded-lg px-2 py-2 text-[14px] font-semibold transition ${p.id === plan.id ? "bg-white/[0.12] text-white" : "text-neutral-300 hover:text-white"}`}
                >
                  {p.name} <span className="font-normal text-neutral-400">{money(p.usd)}</span>
                </button>
              ))}
            </div>
            <div className="mt-6 flex items-baseline gap-3">
              <span className="text-[52px] font-semibold leading-none tracking-[-0.03em]">{money(plan.usd)}</span>
              <span className="text-[14px] text-neutral-400">{t("for {n} days", { n: plan.days })}</span>
            </div>
            <button onClick={buy} disabled={busy || !enabled} className="mt-6 w-full rounded-xl bg-white py-3 text-[15px] font-semibold text-black transition hover:opacity-90 disabled:opacity-50">
              {!enabled ? t("Coming soon") : busy ? t("Opening the payment page…") : t("Get {plan}", { plan: plan.name })}
            </button>
            {err && <p role="alert" className="mt-3 text-[13.5px] text-red-300">{err}</p>}
            <ul className="mt-6 space-y-3.5 border-t border-white/10 pt-6">
              <Row icon={<InfinityIcon className="h-4 w-4" />}>{t("Unlimited messages in Private mode")}</Row>
              <Row icon={<Layers className="h-4 w-4" />}>{t("{usd} of credit for every external model, GPT, Claude, Gemini and more", { usd: money(plan.creditUsd) })}</Row>
              <Row icon={<ImageIcon className="h-4 w-4" />}>{t("Generate images with the credit")}</Row>
              <Row icon={<Wallet className="h-4 w-4" />}>{t("Pay with BTC, ETH, SOL, USDT, USDC and 300+ more")}</Row>
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-14 max-w-[640px] space-y-5 text-[14.5px] leading-relaxed text-neutral-400">
          <h2 className="text-[18px] font-semibold text-white">{t("How plans work")}</h2>
          <p className="flex gap-3"><Check className="mt-1 h-4 w-4 shrink-0 text-neutral-500" />{t("You pay once. The plan lasts {n} days and never renews or charges you again.", { n: plans[0]?.days ?? 30 })}</p>
          <p className="flex gap-3"><Check className="mt-1 h-4 w-4 shrink-0 text-neutral-500" />{t("External models use credit at the provider's real price, so cheap models last much longer than expensive ones. Unused credit ends with the plan.")}</p>
          <p className="flex gap-3"><Check className="mt-1 h-4 w-4 shrink-0 text-neutral-500" />{t("Buying again while a plan is active adds the credit and 30 more days.")}</p>
          <p className="flex gap-3"><Check className="mt-1 h-4 w-4 shrink-0 text-neutral-500" />{t("Payments are handled by NOWPayments. The plan starts once the network confirms the payment, usually within a few minutes. Forgotn never sees your wallet's keys.")}</p>
        </div>
      </div>
    </section>
  );
}
