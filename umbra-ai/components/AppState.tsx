"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

/**
 * Client state shared across pages, held ONLY in memory (React state).
 * Nothing here touches localStorage, sessionStorage, IndexedDB or cookies:
 * reload the tab and it is gone.
 */
type Ctx = {
  theme: "dark" | "light";
  toggleTheme: () => void;
  loginOpen: boolean;
  openLogin: () => void;
  closeLogin: () => void;
  pendingPrompt: string;
  setPendingPrompt: (s: string) => void;
};

const AppCtx = createContext<Ctx | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [loginOpen, setLoginOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState("");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = useCallback(() => setTheme((t) => (t === "dark" ? "light" : "dark")), []);
  const value = useMemo(
    () => ({
      theme,
      toggleTheme,
      loginOpen,
      openLogin: () => setLoginOpen(true),
      closeLogin: () => setLoginOpen(false),
      pendingPrompt,
      setPendingPrompt,
    }),
    [theme, toggleTheme, loginOpen, pendingPrompt],
  );
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside provider");
  return c;
}
