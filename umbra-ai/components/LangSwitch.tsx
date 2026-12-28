"use client";
import { Languages } from "lucide-react";
import { LANGS } from "@/lib/i18n";
import { useApp } from "./AppState";

/** English / 中文 toggle. */
export function LangSwitch({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useApp();
  const next = lang === "en" ? "zh" : "en";
  return (
    <button
      onClick={() => setLang(next)}
      aria-label={t("Change language")}
      title={t("Change language")}
      className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] transition ${className}`}
    >
      <Languages className="h-4 w-4" />
      {LANGS.find((l) => l.id === next)!.label}
    </button>
  );
}
