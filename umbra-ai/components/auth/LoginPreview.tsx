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
    <div aria-hidden="true" className="pointer-events-none absolute left-[9%] top-[9%] flex h-[78%] w-[110%] overflow-hidden rounded-2xl border border-white/10 bg-[#0c0c0c]/95 shadow-2xl">
      <div className="w-[150px] shrink-0 border-r border-white/[0.06] p-3">
        {items.map(([Icon, label], i) => (
          <div key={label} className={`mb-0.5 flex items-center gap-2 rounded-md px-2 py-1.5 text-[11.5px] ${i === 0 ? "bg-white/[0.06] text-white" : "text-neutral-400"}`}>
            <Icon className="h-3.5 w-3.5" /> {t(label)}
          </div>
        ))}
        <div className="mt-1 flex items-center gap-2 px-2 py-1.5 text-[11.5px] text-neutral-500"><MoreHorizontal className="h-3.5 w-3.5" /> {t("More")}</div>
      </div>
      <div className="flex-1 bg-[#141414] p-8 pt-16">
        <div className="text-[34px] font-semibold tracking-[-0.03em] text-neutral-300">{t("Hello.")}</div>
        <div className="mt-5 w-[300px] rounded-2xl border border-white/[0.08] bg-[#1b1b1b] p-3.5">
          <div className="text-[12.5px] text-neutral-500">{t("Ask anything")}</div>
          <div className="mt-6 flex items-center gap-1.5 text-[10.5px]">
            <span className="text-neutral-500">+</span>
            <span className="inline-flex items-center gap-1 rounded-md bg-[#283448] px-1.5 py-0.5 text-[#d6e2f5]"><Lock className="h-2.5 w-2.5" /> {t("Private")}</span>
            <span className="rounded-md border border-white/[0.08] px-1.5 py-0.5 text-neutral-400">{t("Direct")}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
