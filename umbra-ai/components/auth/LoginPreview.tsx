"use client";
import { useT } from "../AppState";
import { Clock, Library, Lock, MessageSquarePlus, MoreHorizontal, Search, Shield, Cpu } from "lucide-react";

/** Illustration of the app shown beside the sign-in form (not interactive). */
export function LoginPreview() {
  const t = useT();
  const items = [
    [MessageSquarePlus, "New chat"],
    [Search, "Search"],
    [Library, "Library"],
    [Cpu, "Models"],
    [Shield, "Privacy"],
    [Clock, "No history"],
  ] as const;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute left-[7%] top-[16%] flex h-[67%] w-[110%] overflow-hidden rounded-l-[22px] border border-r-0 border-[#387de4]/70 bg-black shadow-2xl">
      <div className="w-[215px] shrink-0 p-3">
        {items.map(([Icon, label], i) => (
          <div key={label} className={`mb-1 flex items-center gap-3 rounded-lg px-3 py-2 text-[19px] ${i === 0 ? "bg-white/[0.06] text-white" : "text-neutral-400"}`}>
            <Icon className="h-5 w-5" strokeWidth={1.6} /> {t(label)}
          </div>
        ))}
        <div className="mt-3 flex items-center gap-3 px-3 py-2 text-[19px] text-neutral-500"><MoreHorizontal className="h-5 w-5" /> {t("More")}</div>
      </div>
      <div className="my-2.5 flex-1 rounded-l-2xl bg-[#141414] p-8 pt-40">
        <div className="text-[46px] font-semibold tracking-[-0.03em] text-neutral-300">{t("Hello.")}</div>
        <div className="mt-8 w-[680px] rounded-[22px] border border-white/[0.08] bg-black p-6">
          <div className="text-[21px] text-neutral-300">{t("Ask anything")}</div>
          <div className="mt-7 flex items-center gap-2.5 text-[19px]">
            <span className="text-neutral-500">+</span>
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3.5 py-2 text-white"><Lock className="h-4 w-4" /> {t("Private")}</span>
            <span className="rounded-xl border border-white/10 px-3.5 py-2 text-white">{t("Direct")}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
