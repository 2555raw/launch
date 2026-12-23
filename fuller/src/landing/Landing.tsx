// The home page: a scroll story over a 3D scene, then the chat prompt, the agents, what
// happens to a message, a last call to action and the footer. Laid out to the reference design, in ice and electric blue
// on near-black navy. Text is Xenetra's own.
import '@fontsource-variable/mona-sans/wdth.css'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BRAND } from '../theme/tokens'
import { isZh, setLang, tr } from '../lib/i18n'
import { XLogo } from '../components/icons'
import { XENETRA } from '../lib/xenetraToken'
import { Scene } from './Scene'
import { HalftoneSphere } from './Halftone'
import './landing.css'

const STORY = 7.2 // screens until the prompt section arrives; the scene stays pinned one more behind it, fading
type Chapter = { n: string; tag: [string, string]; title: [string, string]; body?: [string, string]; at: number }
const CHAPTERS: Chapter[] = [
  { n: '', tag: ['Private AI chat, sealed post-quantum', '私密 AI 对话 · 抗量子封存'], title: ['Ask anything,\nprivately.', '想问什么，\n都私密。'], at: 0 },
  { n: '01', tag: ['Seal', '封存'], title: ['Sealed before\nit leaves.', '离开之前，\n即已封存。'], body: ['Your browser locks each message with two key exchanges at once, ML-KEM-768 and X25519. Copies made today should stay closed to the quantum computers of tomorrow.', '浏览器用 ML-KEM-768 与 X25519 两种密钥交换同时锁住每条消息。今天被复制的内容，明天的量子计算机也应当打不开。'], at: 0.165 },
  { n: '02', tag: ['Agents', '智能体'], title: ['Six agents,\none chat.', '六个智能体，\n一个对话。'], body: ['Company prices, token launches on Flap, quantum risk, code, writing, or a general helper. Pick one and ask.', '公司股价、Flap 代币发行、量子风险、代码、写作，或通用助手。选一个，直接问。'], at: 0.38 },
  { n: '03', tag: ['Wallet', '钱包'], title: ['Swap, bridge,\nlaunch.', '兑换、跨链、\n发行。'], body: ['The same site moves your money. Swap tokens, bridge from other chains, send, or launch a token paired with a Chinese stock. Your own wallet signs everything.', '同一个网站也能调动资金：兑换代币、从其他链跨入、发送，或发行与中国股票配对的代币。一切由您自己的钱包签名。'], at: 0.59 },
  { n: '04', tag: ['Yours', '归您'], title: ['Kept by you,\nnot by us.', '由您保存，\n而非我们。'], body: ['No sign-up and no profile. Past chats are stored in this browser alone, and one click deletes them. Your coins stay in your own wallet too.', '无需注册，没有个人档案。过往对话只存在这个浏览器里，一键即可删除。您的币也始终在您自己的钱包中。'], at: 0.78 },
  { n: '05', tag: ['Proof', '证明'], title: ['A receipt for\nevery answer.', '每个回答，\n都有回执。'], body: ['Our server signs each answer with ML-DSA-65 and your browser checks it on the spot. Launches and trades made here get a certificate as well.', '服务器用 ML-DSA-65 为每个回答签名，浏览器当场验证。在这里完成的发行和交易同样附带证书。'], at: 0.91 },
]
const AGENTS: [string, string, string, string][] = [
  ['Markets', '市场', 'Knows 7 Chinese companies and looks up the current price before it answers. It never trades for you.', '熟悉 7 家中国公司，回答前先查询最新价格。它从不替您交易。'],
  ['Launch', '发行', 'Plans a token on Flap with you: name, ticker, pair, linked company and a description that does not mislead.', '与您一起规划 Flap 代币：名称、代码、配对、关联公司，以及不误导人的介绍。'],
  ['Quantum', '量子', 'Explains post-quantum cryptography in plain words, and exactly what Xenetra seals and signs.', '用简单的话讲解抗量子密码，以及先拓到底封存和签名了什么。'],
  ['Code', '代码', 'Helps you build and review contracts and apps, Solidity included. Security problems come first.', '编写、讲解和审查代码，包括 Solidity。安全问题优先指出。'],
  ['Writing', '写作', 'Shapes a rough draft into clear text, and moves it between Chinese and English in your voice.', '用平实的语言起草与修改，并以您的口吻进行中英互译。'],
  ['General', '通用', 'Anything else you want to ask. Same seal, same receipt, no account.', '其他任何问题。同样的封存，同样的回执，无需账户。'],
]
const STEPS: [string, string, string, string][] = [
  ['Leaving your browser', '离开浏览器', 'Two locks, one post-quantum and one classical. An eavesdropper would need to break both.', '两把锁，一把抗量子，一把经典。窃听者必须两把都打开。'],
  ['Being answered', '生成回答', 'Our server opens it in memory and passes it through OpenRouter to a Claude model run by Amazon or Google, asking for zero data retention. If you pick ChatGPT, Gemini, Grok or Claude instead, their makers can keep it. This step rests on trust, not on encryption.', '服务器在内存中打开消息，再经 OpenRouter 交给由亚马逊或谷歌运行的 Claude 模型，并要求零数据保留。若您改选 ChatGPT、Gemini、Grok 或 Claude，其公司可能保留内容。这一步依靠信任，而非加密。'],
  ['Coming back', '返回', 'The answer is locked with a key used for that message only, and closes with a signed receipt.', '回答用仅限该条消息的密钥上锁，并以签名回执收尾。'],
  ['Once it is done', '完成之后', 'Xenetra stores no chats on its server. Your history sits in this browser until you delete it.', '先拓的服务器不存储任何对话。历史记录留在这个浏览器里，直到您删除。'],
]
const TOOLS: [string, string, string, string, string][] = [
  ['/swap', 'Swap', '兑换', 'Change one token for another on BNB Chain, at a price you see before you sign.', '在 BNB Chain 上兑换代币，签名前即可看到价格。'],
  ['/bridge', 'Bridge', '跨链', 'Bring funds in from other chains, or take them out.', '从其他链转入资金，或转出。'],
  ['/send', 'Send', '发送', 'Pay any BNB Chain address straight from your wallet.', '直接从您的钱包向任意 BNB Chain 地址付款。'],
  ['/shares', 'Shares', '股票', 'Buy tokens that track the shares of listed companies.', '购买追踪上市公司股票的代币。'],
  ['/launch', 'Launch', '发行', 'Launch a token paired with Alibaba, Tencent or another Chinese stock, on Flap.', '在 Flap 发行与阿里巴巴、腾讯等中国股票配对的代币。'],
  ['/launch#verify', 'Check a certificate', '验证证书', 'See whether a launch certificate is genuine, with no account.', '无需账户，即可验证发行证书的真伪。'],
]
// The token's contract address under the headline, shown only once it exists.
function CaBox({ ca }: { ca: string }) {
  const [done, setDone] = useState(false)
  return (
    <button type="button" className="lx-ca" onClick={() => { void navigator.clipboard.writeText(ca); setDone(true); setTimeout(() => setDone(false), 1400) }} aria-label={tr('Copy contract address', '复制合约地址')}>
      <i /><i /><i /><i /><span className="lx-ca-k">CA</span><span className="lx-ca-v">{ca}</span><span className="lx-ca-c">{done ? tr('Copied', '已复制') : tr('Copy', '复制')}</span>
    </button>
  )
}

// The six agents, as the portrait spells them out in the agents chapter.
const AGENT_NAMES: [string, string][] = [['GENERAL', '通用'], ['MARKETS', '市场'], ['QUANTUM', '量子'], ['CODE', '代码'], ['LAUNCH', '发行'], ['WRITING', '写作']]
const NAV: [string, string, string][] = [['/xenetra', `$${XENETRA.ticker}`, `$${XENETRA.ticker}`], ['/chat', 'Chat', '对话'], ['/swap', 'Swap', '兑换'], ['/launch', 'Launch', '发行'], ['/docs', 'Docs', '文档'], ['/about', 'About', '关于']]

const clamp = (x: number) => Math.min(1, Math.max(0, x))
// Each character fades in on its own, a little out of order, so a line assembles itself.
function Reveal({ text, className }: { text: string; className?: string }) {
  let k = 0
  return (
    <span className={className} aria-label={text.replace(/\n/g, ' ')}>
      {text.split('\n').map((line, li) => (
        <span key={li} className="lx-line" aria-hidden>
          {[...line].map((ch, i) => { k++; const d = ((k * 37) % 17) / 17 * 0.25 + (i / Math.max(1, line.length)) * 0.95; return <span key={i} className="lx-ch" style={{ '--d': d.toFixed(3) } as CSSProperties}>{ch === ' ' ? '\u00A0' : ch}</span> })}
        </span>
      ))}
    </span>
  )
}

function Header() {
  return (
    <header className="lx-header">
      <Link to="/" className="lx-brand" aria-label={`${BRAND.name} ${BRAND.zh}`} onClick={(e) => { if (location.pathname === '/') { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); if (location.hash) history.replaceState(null, '', '/') } }}>
        <img src="/brand/avatar-128.webp" alt="" width={32} height={32} />
        <span className="lx-word">{BRAND.name.toUpperCase()}</span>
      </Link>
      <nav className="lx-nav" aria-label={tr('Main', '主导航')}>
        {NAV.map(([to, en, zh]) => <Link key={to} to={to} className={to === '/docs' || to === '/about' ? 'lx-hide-sm' : undefined}>{tr(en, zh)}</Link>)}
        <a href={XENETRA.x} target="_blank" rel="noopener noreferrer" className="lx-x lx-hide-sm"><XLogo size={12} />{XENETRA.handle}</a>
        <button type="button" className="lx-lang" onClick={() => setLang(isZh ? 'en' : 'zh')} aria-label={tr('切换到中文', 'Switch to English')}>{isZh ? 'EN' : '中'}</button>
      </nav>
    </header>
  )
}

function Story() {
  const box = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), chapters = useRef<(HTMLDivElement | null)[]>([]), frame = useRef<HTMLDivElement>(null), face = useRef<HTMLDivElement>(null), head = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const el = box.current, c = canvas.current
    if (!el || !c) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let scene: Scene | null = null
    try { scene = new Scene(c, still) } catch { c.parentElement?.classList.add('lx-nogl') }
    const place = () => {
      const r = el.getBoundingClientRect(), gone = -r.top / innerHeight, p = clamp(gone / (STORY - 1))
      scene?.setProgress(p)
      const out = 1 - clamp((gone - (STORY - 0.95)) / 0.5), st = stage.current
      if (face.current) face.current.style.opacity = String(1 - clamp(p / 0.05))
      if (st) { st.style.opacity = out.toFixed(3); st.style.visibility = out > 0 ? 'visible' : 'hidden' }
      document.documentElement.classList.toggle('lx-past', gone > STORY - 0.6)
      CHAPTERS.forEach((ch, i) => {
        const node = chapters.current[i]; if (!node) return
        const v = i === 0 ? 1 - clamp((p - 0.01) / 0.045) : i === CHAPTERS.length - 1 ? clamp((p - (ch.at - 0.055)) / 0.045) : clamp(1 - (Math.abs(p - ch.at) - 0.055) / 0.04)
        node.style.setProperty('--v', v.toFixed(3))
        node.style.visibility = v > 0.001 ? 'visible' : 'hidden'
      })
      if (frame.current) { const v = clamp((p - 0.845) / 0.05); frame.current.style.setProperty('--v', v.toFixed(3)); frame.current.style.visibility = v > 0.001 ? 'visible' : 'hidden' }
    }
    // The opening portrait and headline: read where the page put them, and hand the boxes to the scene as dots.
    const img = new Image(); img.src = '/brand/portrait.webp'
    let ready = false, laid = ''
    const layHero = () => {
      const f = face.current, hd = head.current
      if (!scene || !ready || !f || !hd) return
      const o = c.getBoundingClientRect(), b = f.getBoundingClientRect(), cs = getComputedStyle(hd), size = parseFloat(cs.fontSize)
      const key = [o.width, o.height, b.left, b.top, b.width, size].join()
      if (key === laid) return
      laid = key
      const lines = [...hd.children].map((n) => { const r = n.getBoundingClientRect(); return { text: n.textContent ?? '', x: r.left - o.left, base: r.top - o.top + r.height / 2 + size * .35, font: `${cs.fontWeight} ${size}px ${cs.fontFamily}`, spacing: cs.letterSpacing, size } })
      // Further down the portrait rests above the sheet and splits into the agents' names (an arc on wide screens, two rows on phones).
      const W = o.width, H = o.height, wide = W >= 900, s = wide ? Math.min(H * .31, W * .18) : Math.min(W * .5, H * .26)
      const mid = wide ? { x: W * .61 - s / 2, y: H * .309 - s / 2, w: s, h: s } : { x: W * .5 - s / 2, y: H * .255 - s / 2, w: s, h: s }
      // Chinese characters need more room to read as dots.
      const fs = (wide ? Math.max(17, Math.min(28, W * .0165)) : 15) * (isZh ? 1.25 : 1)
      const at = wide ? [[.38, .525], [.465, .462], [.565, .432], [.665, .44], [.75, .472], [.83, .528]] : [[.19, .475], [.5, .47], [.81, .475], [.19, .535], [.5, .53], [.81, .535]]
      const names = AGENT_NAMES.map(([en, zh], i) => ({ text: tr(en, zh), x: W * at[i][0], y: H * at[i][1], size: fs, font: `700 ${fs}px ${cs.fontFamily}` }))
      scene.setHero(img, { face: { x: b.left - o.left, y: b.top - o.top, w: b.width, h: b.height }, lines, mid, names }, W, H)
      stage.current?.classList.add('lx-dots')
    }
    let live = true
    if (scene) Promise.all([img.decode(), document.fonts.load("500 40px 'Mona Sans Variable'")]).then(() => { if (live) { ready = true; layHero() } }).catch(() => { /* the plain headline stays */ })
    const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') scene?.hero.pointer(e.clientX, e.clientY, true) }
    const leave = () => scene?.hero.pointer(0, 0, false)
    const size = () => { scene?.resize(c.clientWidth, c.clientHeight); place(); layHero() }
    size()
    addEventListener('pointermove', move, { passive: true }); document.documentElement.addEventListener('pointerleave', leave)
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) scene?.run(); else scene?.pause() })
    io.observe(el)
    addEventListener('scroll', place, { passive: true }); addEventListener('resize', size)
    return () => { live = false; removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave); io.disconnect(); removeEventListener('scroll', place); removeEventListener('resize', size); scene?.dispose() }
  }, [])
  const go = () => { const el = box.current; if (el) scrollTo({ top: el.offsetTop + innerHeight * (STORY - 1) * 0.165, behavior: 'smooth' }) }
  return (
    <section ref={box} className="lx-story" style={{ height: `${(STORY + 1) * 100}svh` }} aria-label={tr('How Xenetra works', '先拓如何运作')}>
      <div ref={stage} className="lx-stage">
        <div ref={face} className="lx-face" aria-hidden><img src="/brand/portrait.webp" alt="" /></div>
        <canvas ref={canvas} className="lx-canvas" aria-hidden />
        <div ref={frame} className="lx-portrait" aria-hidden>
          <div className="lx-tiles" />
          <div className="lx-frame"><img src="/brand/portrait.webp" alt="" /><i /><i /><i /><i /></div>
        </div>
        {CHAPTERS.map((c, i) => (
          <div key={i} ref={(n) => { chapters.current[i] = n }} className={i === 0 ? 'lx-chapter lx-hero' : 'lx-chapter'}>
            {i === 0 ? <><p className="lx-eyebrow">{tr('Xenetra on BNB Chain', '先拓 · BNB Chain')}</p><div className="lx-hbox"><i /><i /><i /><i /><h1 ref={head} className="lx-h-hero">{tr(...c.title).split('\n').map((x) => <span key={x} className="lx-line">{x}</span>)}</h1></div></> : <h2 className="lx-h"><Reveal text={tr(...c.title)} /></h2>}
            <p className="lx-tag"><Reveal text={(c.n ? `${c.n} · ` : '') + tr(...c.tag)} /></p>
            {i === 0 && XENETRA.ca && <CaBox ca={XENETRA.ca} />}
            {c.body && <p className="lx-body">{tr(...c.body)}</p>}
            {i === CHAPTERS.length - 1 && (
              <div className="lx-ctas">
                <Link to="/chat" className="lx-btn lx-btn-solid">{tr('Start chatting', '开始对话')}</Link>
                <Link to="/about" className="lx-btn">{tr('How it works', '如何运作')}</Link>
              </div>
            )}
            {i === 0 && <button type="button" className="lx-enter" onClick={go}>{tr('Scroll to enter', '向下进入')}</button>}
          </div>
        ))}
      </div>
    </section>
  )
}

function Ask() {
  const [q, setQ] = useState('')
  const nav = useNavigate()
  const send = () => { try { sessionStorage.setItem('xenetra-ask', q.trim()) } catch { /* private mode */ } nav('/chat') }
  return (
    <section className="lx-ask">
      <HalftoneSphere />
      <h2 className="lx-ask-h">{tr('What’s on your mind today?', '今天想聊点什么？')}</h2>
      <form className="lx-ask-box" onSubmit={(e) => { e.preventDefault(); if (q.trim()) send() }}>
        <textarea value={q} onChange={(e) => setQ(e.target.value.slice(0, 12000))} rows={2} placeholder={tr('A company, a token idea, some code, anything', '一家公司、一个代币点子、一段代码，都可以')} aria-label={tr('Message', '消息')}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (q.trim()) send() } }} />
        <div className="lx-ask-row">
          <span>{tr('No account needed. Locked in your browser first.', '无需账户。先在您的浏览器中上锁。')}</span>
          <button type="submit">{tr('Start chat', '开始对话')}</button>
        </div>
      </form>
    </section>
  )
}

const Block = ({ children, className }: { children: ReactNode; className?: string }) => <section className={`lx-block ${className ?? ''}`}><div className="lx-wrap">{children}</div></section>

export default function Landing() {
  useEffect(() => {
    const html = document.documentElement
    html.classList.add('lx-on')
    return () => html.classList.remove('lx-on', 'lx-past')
  }, [])
  return (
    <div className="lx">
      <Header />
      <Story />
      <Ask />
      <Block className="lx-agents">
        <h2 className="lx-h2">{tr('Six agents, ready to help.', '六个智能体，随时帮忙。')}</h2>
        <div className="lx-grid">
          {AGENTS.map(([en, zh, den, dzh]) => (
            <Link key={en} to={`/chat?agent=${en.toLowerCase()}`} className="lx-card"><h3>{tr(en, zh)}</h3><p>{tr(den, dzh)}</p></Link>
          ))}
        </div>
      </Block>
      <Block className="lx-agents">
        <h2 className="lx-h2">{tr('And your wallet, on the same site.', '钱包功能，也在这里。')}</h2>
        <div className="lx-grid">
          {TOOLS.map(([to, en, zh, den, dzh]) => <Link key={to} to={to} className="lx-card"><h3>{tr(en, zh)}</h3><p>{tr(den, dzh)}</p></Link>)}
        </div>
      </Block>
      <Block className="lx-steps">
        <h2 className="lx-h2">{tr('The path of\na message.', '一条消息\n走过的路。')}</h2>
        <dl>{STEPS.map(([en, zh, den, dzh]) => <div key={en}><dt>{tr(en, zh)}</dt><dd>{tr(den, dzh)}</dd></div>)}</dl>
      </Block>
      <Block className="lx-cta">
        <h2 className="lx-h2">{tr('Bring your first question.', '带上您的第一个问题。')}</h2>
        <Link to="/chat" className="lx-btn lx-btn-solid">{tr('Start chatting', '开始对话')}</Link>
      </Block>
      <footer className="lx-footer">
        <div className="lx-wrap">
          <nav aria-label={tr('Footer', '页脚')}>
            <Link to="/swap">{tr('Swap', '兑换')}</Link><Link to="/bridge">{tr('Bridge', '跨链')}</Link><Link to="/launch">{tr('Launch', '发行')}</Link><Link to="/about">{tr('How it works', '如何运作')}</Link>
            <Link to="/docs">{tr('Docs', '文档')}</Link><Link to="/terms" target="_blank" rel="noopener">{tr('Terms', '条款')}</Link><Link to="/privacy" target="_blank" rel="noopener">{tr('Privacy', '隐私')}</Link>
            <a href={XENETRA.x} target="_blank" rel="noopener noreferrer">{XENETRA.handle}</a>
          </nav>
          <small>{tr('Xenetra · Private AI chat on BNB Chain', '先拓 Xenetra · BNB Chain 上的私密 AI 对话')}</small>
        </div>
      </footer>
    </div>
  )
}
