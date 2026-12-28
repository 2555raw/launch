'use client'
// Two languages, English first. Copy sits next to where it is used as an (en, zh) pair, so a
// screen can be read and translated in one place.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Lang } from './format'

type Ctx = { lang: Lang; setLang: (l: Lang) => void; L: (en: string, zh: string) => string; chosen: boolean; picker: boolean; openPicker: () => void; closePicker: () => void }
const LangCtx = createContext<Ctx>({ lang: 'en', setLang: () => {}, L: (en) => en, chosen: true, picker: false, openPicker: () => {}, closePicker: () => {} })
const KEY = 'purl.lang'

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en')
  const [chosen, setChosen] = useState(true)
  const [picker, setPicker] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem(KEY)
    const fromUrl = new URLSearchParams(location.search).get('lang')
    if (fromUrl === 'zh' || fromUrl === 'en') {
      setLangState(fromUrl)
      localStorage.setItem(KEY, fromUrl)
    } else if (saved === 'zh' || saved === 'en') setLangState(saved)
    else setChosen(false)
  }, [])

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
  }, [lang])

  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    setChosen(true)
    setPicker(false)
    localStorage.setItem(KEY, l)
  }, [])

  const L = useCallback((en: string, zh: string) => (lang === 'zh' ? zh : en), [lang])
  const value = useMemo(() => ({ lang, setLang, L, chosen, picker, openPicker: () => setPicker(true), closePicker: () => setPicker(false) }), [lang, setLang, L, chosen, picker])
  return <LangCtx.Provider value={value}>{children}</LangCtx.Provider>
}

export const useLang = () => useContext(LangCtx)
