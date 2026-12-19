// Chinese for the whole site through Google's page translator. Chinese is the default; English is used
// once someone picks it. The choice is kept in localStorage and the googtrans cookie, and switching reloads the page so
// React renders a clean tree before the translator rewrites the text.
const KEY = 'prisma-lang'
export type Lang = 'en' | 'zh'

export const currentLang = (): Lang => {
  try { return localStorage.getItem(KEY) === 'en' ? 'en' : 'zh' } catch { return 'zh' }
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

// Tickers and brand names stay as they are in Chinese: NVDA is NVDA, not 英伟达. Any element whose only
// content is a ticker or a known name is marked translate="no" as it appears, before the translator reaches it.
const TICKER = /^\$?[A-Z][A-Z0-9.]{1,9}(on|x)?$/
const NAMES = new Set(['Baoqi', 'Ondo', 'Robinhood', 'Robinhood Chain', 'Coinbase', 'Coinbase Wallet', 'MetaMask', 'Rabby', 'Phantom', 'Backed', 'xStocks', 'bStocks', 'Tether', 'Tether Gold', 'Paxos', 'Maple', 'Kamino', 'Ethena', 'Reserve', 'Theo', 'USD.AI', 'Base', 'Ethereum', 'Solana', 'Arbitrum', 'Optimism', 'Polygon', 'BNB Chain', 'LI.FI', 'Uniswap', 'Spark', 'Jupiter', 'Dinari', 'Superstate', 'Securitize', 'Franklin Templeton', 'BlackRock', 'WisdomTree'])
// Google renders the brand inside a sentence by sound (宝奇); the brand's own characters are 宝启.
const BRAND_FIX: [RegExp, string][] = [[/宝奇|宝琦|宝琪|保齐|宝齐/g, '宝启']]
function fixBrand(node: Node) {
  if (node.nodeType === 3) {
    const v = node.nodeValue ?? ''
    let out = v
    for (const [re, to] of BRAND_FIX) out = out.replace(re, to)
    if (out !== v) node.nodeValue = out
  } else if (node.nodeType === 1) {
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) fixBrand(n)
  }
}

function keepNames() {
  const mark = (el: Element) => {
    if (el.hasAttribute('translate')) return
    // An element whose whole text is one name counts, even with icons inside it (a chip, a ticker row).
    const text = el.textContent?.trim() ?? ''
    if (text.length > 40) return
    if (text && (TICKER.test(text) || NAMES.has(text))) {
      el.setAttribute('translate', 'no')
      el.classList.add('notranslate')
    }
  }
  const scan = (root: Element) => {
    mark(root)
    root.querySelectorAll('*').forEach(mark)
  }
  scan(document.body)
  // The asset names and tickers in the catalogue are kept as well (Meta Platforms, Apple, Circle, ...).
  fetch(`${import.meta.env.BASE_URL}api/assets.json`)
    .then((r) => r.json())
    .then((d: { assets: { name: string; ticker: string; issuers: string[] }[] }) => {
      for (const a of d.assets) {
        NAMES.add(a.name)
        NAMES.add(a.ticker)
        a.issuers.forEach((i) => NAMES.add(i))
      }
      scan(document.body)
    })
    .catch(() => {})
  new MutationObserver((muts) => {
    for (const m of muts) {
      fixBrand(m.target)
      m.addedNodes.forEach(fixBrand)
      if (m.type === 'characterData' && m.target.parentElement) mark(m.target.parentElement)
      m.addedNodes.forEach((n) => {
        if (n.nodeType === 1) scan(n as Element)
        else if (n.parentElement) mark(n.parentElement)
      })
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true })
  // The tab title is translated too.
  new MutationObserver(() => {
    let t = document.title
    for (const [re, to] of BRAND_FIX) t = t.replace(re, to)
    if (t !== document.title) document.title = t
  }).observe(document.head, { childList: true, subtree: true, characterData: true })
}

declare global {
  interface Window { googleTranslateElementInit?: () => void; google?: { translate: { TranslateElement: new (o: object, id: string) => unknown } } }
}

export function startTranslator() {
  if (currentLang() !== 'zh') return
  setCookie('/en/zh-CN')
  guardDom()
  keepNames()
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
