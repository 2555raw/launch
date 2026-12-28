import { zh } from "./zh";

/**
 * Two languages: English (default) and Simplified Chinese. Source strings are
 * written in English; `zh` maps each English string to its Chinese version.
 * `{name}` placeholders are filled from `vars`.
 */
export type Lang = "en" | "zh";
export const LANGS: { id: Lang; label: string }[] = [
  { id: "en", label: "English" },
  { id: "zh", label: "中文" },
];
export const LANG_COOKIE = "umbra_lang";

export function parseLang(v: string | undefined | null): Lang {
  return v === "zh" ? "zh" : "en";
}

export type Vars = Record<string, string | number>;

// Templates such as "{n} pages" also translate already-filled strings ("12 pages"),
// so English messages built on the server can be shown in Chinese.
let templates: { re: RegExp; names: string[]; zh: string }[] | null = null;
function fromTemplate(s: string): string | null {
  if (!templates) {
    templates = Object.entries(zh)
      .filter(([k]) => k.includes("{"))
      .map(([k, v]) => {
        const names: string[] = [];
        const src = k
          .split(/(\{\w+\})/)
          .map((part) => {
            const m = part.match(/^\{(\w+)\}$/);
            if (m) {
              names.push(m[1]);
              return "(.+?)";
            }
            return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          })
          .join("");
        return { re: new RegExp(`^${src}$`, "s"), names, zh: v };
      });
  }
  for (const t of templates) {
    const m = s.match(t.re);
    if (m) return t.names.reduce((out, n, i) => out.split(`{${n}}`).join(m[i + 1]), t.zh);
  }
  return null;
}

export function translate(lang: Lang, s: string, vars?: Vars): string {
  let out = lang === "zh" ? zh[s] ?? (vars ? s : fromTemplate(s) ?? s) : s;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
  return out;
}

export type T = (s: string, vars?: Vars) => string;
export const makeT = (lang: Lang): T => (s, vars) => translate(lang, s, vars);
