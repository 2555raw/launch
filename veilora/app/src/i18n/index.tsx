import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { en, type Dict } from './en';
import { zh } from './zh';
import { es } from './es';

export const LANGS = { en, zh, es } as const;
export type Lang = keyof typeof LANGS;
export const LANG_ORDER: Lang[] = ['en', 'zh', 'es'];
const HTML_LANG: Record<Lang, string> = { en: 'en', zh: 'zh-Hans', es: 'es' };
const KEY = 'veilora:lang';

export function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && saved in LANGS) return saved as Lang;
  } catch {
    /* storage blocked */
  }
  const nav = (typeof navigator !== 'undefined' ? navigator.language : 'en').toLowerCase();
  if (nav.startsWith('zh')) return 'zh';
  if (nav.startsWith('es')) return 'es';
  return 'en';
}

/** Replaces {name} placeholders. Unknown placeholders are left visible so a gap is noticed. */
export function fmt(template: string, vars: Record<string, string | number> = {}) {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

type Ctx = { lang: Lang; d: Dict; setLang: (l: Lang) => void };
const I18n = createContext<Ctx | null>(null);

export function I18nProvider({ children, initial }: { children: ReactNode; initial?: Lang }) {
  const [lang, setLangState] = useState<Lang>(initial ?? detectLang());
  useEffect(() => {
    document.documentElement.lang = HTML_LANG[lang];
    document.title = LANGS[lang].meta.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', LANGS[lang].meta.description);
  }, [lang]);
  const value = useMemo<Ctx>(
    () => ({
      lang,
      d: LANGS[lang],
      setLang: (l) => {
        setLangState(l);
        try {
          localStorage.setItem(KEY, l);
        } catch {
          /* storage blocked */
        }
      },
    }),
    [lang],
  );
  return <I18n.Provider value={value}>{children}</I18n.Provider>;
}

export function useI18n() {
  const c = useContext(I18n);
  if (!c) throw new Error('useI18n outside I18nProvider');
  return c;
}

/** Number formatting that follows the chosen language. */
export const locale = (lang: Lang) => ({ en: 'en-US', zh: 'zh-CN', es: 'es-ES' })[lang];
