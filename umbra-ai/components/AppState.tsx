"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { makeT, type Lang, type T } from "@/lib/i18n";

/**
 * Client state shared across pages, held ONLY in memory (React state).
 * Nothing here touches localStorage, sessionStorage or IndexedDB. The one
 * thing remembered between visits is the interface language, as an HttpOnly
 * preference cookie the server sets (/api/lang).
 */
type Ctx = {
  theme: "dark" | "light";
  toggleTheme: () => void;
  loginOpen: boolean;
  openLogin: () => void;
  closeLogin: () => void;
  pendingPrompt: string;
  setPendingPrompt: (s: string) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: T;
};

const AppCtx = createContext<Ctx | null>(null);

export function AppStateProvider({ children, initialLang }: { children: React.ReactNode; initialLang: Lang }) {
  const router = useRouter();
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [loginOpen, setLoginOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState("");
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  }, [lang]);

  const toggleTheme = useCallback(() => setTheme((t) => (t === "dark" ? "light" : "dark")), []);
  const setLang = useCallback(
    (l: Lang) => {
      setLangState(l);
      fetch("/api/lang", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lang: l }) })
        .then(() => router.refresh())
        .catch(() => {});
    },
    [router],
  );
  const t = useMemo(() => makeT(lang), [lang]);
  const value = useMemo(
    () => ({
      theme,
      toggleTheme,
      loginOpen,
      openLogin: () => setLoginOpen(true),
      closeLogin: () => setLoginOpen(false),
      pendingPrompt,
      setPendingPrompt,
      lang,
      setLang,
      t,
    }),
    [theme, toggleTheme, loginOpen, pendingPrompt, lang, setLang, t],
  );
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside provider");
  return c;
}

export function useT() {
  return useApp().t;
}
