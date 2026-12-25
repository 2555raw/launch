import { useEffect, useRef, useState } from 'react';
import { LANG_ORDER, useI18n } from '../i18n';

const SHORT = { en: 'EN', zh: '中文', es: 'ES' } as const;

export function LangMenu() {
  const { lang, d, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  return (
    <div className="lang" ref={ref}>
      <button type="button" className="lang-btn" aria-haspopup="listbox" aria-expanded={open} aria-label={d.lang.label} onClick={() => setOpen((o) => !o)} data-testid="lang-button">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
        </svg>
        <span className="lang-full">{d.lang[lang]}</span>
        <span className="lang-short" aria-hidden="true">{SHORT[lang]}</span>
      </button>
      {open && (
        <ul className="lang-list" role="listbox" aria-label={d.lang.label}>
          {LANG_ORDER.map((l) => (
            <li key={l}>
              <button type="button" role="option" aria-selected={l === lang} aria-current={l === lang} lang={l === 'zh' ? 'zh-Hans' : l} onClick={() => { setLang(l); setOpen(false); }} data-testid={`lang-${l}`}>
                {d.lang[l]}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
