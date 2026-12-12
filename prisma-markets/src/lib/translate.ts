// Chinese for the whole site through Google's page translator. Nothing loads until someone picks 中文;
// the choice is kept in localStorage and the googtrans cookie, and switching reloads the page so
// React renders a clean tree before the translator rewrites the text.
const KEY = 'prisma-lang'
export type Lang = 'en' | 'zh'

export const currentLang = (): Lang => {
  try { return localStorage.getItem(KEY) === 'zh' ? 'zh' : 'en' } catch { return 'en' }
}

function setCookie(value: string | null) {
  const host = location.hostname
  const domains = ['', host, host.split('.').slice(-2).join('.')]
  for (const d of domains) {
    const dom = d ? `; domain=${d.includes('.') ? '.' + d : d}` : ''
    document.cookie = value ? `googtrans=${value}; path=/${dom}` : `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${dom}`
  }
}

export function setLang(lang: Lang) {
  try { localStorage.setItem(KEY, lang) } catch { /* private mode */ }
  setCookie(lang === 'zh' ? '/en/zh-CN' : null)
  location.reload()
}

// The translator moves text nodes around, which React does not expect; these guards keep React's own
// insert and remove calls from throwing when a node has been moved.
function guardDom() {
  const remove = Node.prototype.removeChild
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) return child
    return remove.call(this, child) as T
  }
  const insert = Node.prototype.insertBefore
  Node.prototype.insertBefore = function <T extends Node>(this: Node, node: T, ref: Node | null): T {
    if (ref && ref.parentNode !== this) return insert.call(this, node, null) as T
    return insert.call(this, node, ref) as T
  }
}

declare global {
  interface Window { googleTranslateElementInit?: () => void; google?: { translate: { TranslateElement: new (o: object, id: string) => unknown } } }
}

export function startTranslator() {
  if (currentLang() !== 'zh') return
  setCookie('/en/zh-CN')
  guardDom()
  const host = document.createElement('div')
  host.id = 'gt-el'
  host.style.display = 'none'
  document.body.appendChild(host)
  window.googleTranslateElementInit = () => { if (window.google) new window.google.translate.TranslateElement({ pageLanguage: 'en', autoDisplay: false }, 'gt-el') }
  const s = document.createElement('script')
  s.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit'
  s.async = true
  document.head.appendChild(s)
}
