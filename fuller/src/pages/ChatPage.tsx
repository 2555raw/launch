// Xenetra Chat: talk to an agent, with every message sealed on this device with post-quantum encryption. Free, no
// account, no token needed. Chats are kept in this browser only.
import '@fontsource-variable/mona-sans/wdth.css'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { XENETRA } from '../lib/xenetraToken'
import { Link } from 'react-router-dom'
import { BRAND } from '../theme/tokens'
import { isZh, setLang, tr } from '../lib/i18n'
import './chat.css'
import { send, serverKey, type Msg, type ServerKey } from '../lib/seal'

type Turn = Msg & { tools?: string[]; check?: 'ok' | 'bad'; model?: string; error?: string; second?: string; secondModel?: string }
type Chat = { id: string; agent: string; model?: string; title: string; at: number; turns: Turn[] }
const STORE = 'xenetra-chats'

const AGENTS: { id: string; en: string; zh: string; about: [string, string] }[] = [
  { id: 'general', en: 'General', zh: '通用', about: ['Anything you want to ask.', '想问什么都可以。'] },
  { id: 'markets', en: 'Markets', zh: '市场', about: ['7 Chinese companies and their current prices.', '7 家中国公司与最新价格。'] },
  { id: 'launch', en: 'Launch', zh: '发行', about: ['Plan a token on Flap: name, pair, description.', '在 Flap 规划代币：名称、配对、介绍。'] },
  { id: 'quantum', en: 'Quantum', zh: '量子', about: ['Post-quantum cryptography in plain words.', '用简单的话讲抗量子密码。'] },
  { id: 'code', en: 'Code', zh: '代码', about: ['Write and review code, Solidity included.', '编写与审查代码，包括 Solidity。'] },
  { id: 'writing', en: 'Writing', zh: '写作', about: ['Drafts, edits, Chinese ↔ English.', '起草、润色、中英互译。'] },
]

// Xenetra is the private one: only it asks for zero data retention. `by` is the company behind each of the others.
const MODELS: { id: string; name: string; by: string; line: [string, string] }[] = [
  { id: 'xenetra', name: 'Xenetra', by: '', line: ['Private. A Claude model that keeps nothing.', '私密。不保留内容的 Claude 模型。'] },
  { id: 'claude', name: 'Claude', by: 'Anthropic', line: ['Opus 5.6, by Anthropic', 'Anthropic 的 Opus 5.6'] },
  { id: 'chatgpt', name: 'ChatGPT', by: 'OpenAI', line: ['GPT-6.2 Sol, by OpenAI', 'OpenAI 的 GPT-6.2 Sol'] },
  { id: 'gemini', name: 'Gemini', by: 'Google', line: ['Gemini 4 Neon, by Google', 'Google 的 Gemini 4 Neon'] },
  { id: 'grok', name: 'Grok', by: 'xAI', line: ['Grok 4.7, by xAI', 'xAI 的 Grok 4.7'] },
]

const load = (): Chat[] => { try { return JSON.parse(localStorage.getItem(STORE) ?? '[]') } catch { return [] } }
const save = (c: Chat[]) => { try { localStorage.setItem(STORE, JSON.stringify(c.slice(0, 50))) } catch { /* storage full */ } }
// How long ago, in short form.
const ago = (t: number) => { const m = Math.max(1, Math.round((Date.now() - t) / 6e4)); return m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d` }
const newChat = (agent: string, model: string): Chat => ({ id: crypto.randomUUID(), agent, model, title: '', at: Date.now(), turns: [] })

const ERR: Record<string, [string, string]> = {
  'not-configured': ['The chat is not switched on yet on this server.', '此服务器尚未开启对话。'],
  'rate-limited': ['You have sent a lot in the last hour. Try again a little later.', '过去一小时发送太多，请稍后再试。'],
  busy: ['The model is busy right now. Try again in a moment.', '模型繁忙，请稍后再试。'],
  failed: ['The answer could not be finished. Try again.', '回答未能完成，请重试。'],
  refused: ['The model declined to answer this.', '模型拒绝回答此问题。'],
}
const errText = (e: string) => tr(...(ERR[e] ?? ['Something went wrong. Try again.', '出错了，请重试。']))

const I = ({ d }: { d: string }) => <svg viewBox="0 0 16 16" aria-hidden><path d={d} /></svg>
const ICON: Record<string, string> = {
  shield: 'M8 1.5l5.5 2v4.2c0 3.4-2.3 5.9-5.5 6.8-3.2-.9-5.5-3.4-5.5-6.8V3.5zM5.8 8l1.6 1.6 3.1-3.2',
  lock: 'M4 7h8v7H4zM5.500 7V5a2.500 2.500 0 0 1 5 0v2',
  bridge: 'M1.5 11h13M3 11V7.500M13 11V7.500M3 7.500c2-3.500 8-3.500 10 0M8 4.800V11', send: 'M14 2L7 9M14 2l-4.500 12L7 9 2 6.500z', shares: 'M2 4.500h12v8H2zM2 7h12M5 10.500h2',
  pen: 'M3 13l.6-2.6 7.7-7.7 2 2-7.7 7.7L3 13z', search: 'M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10zM10.8 10.8L14 14', star: 'M8 1.8c.5 4 2.200 5.700 6.200 6.200-4 .5-5.700 2.200-6.200 6.200-.5-4-2.200-5.700-6.200-6.200 4-.5 5.700-2.200 6.200-6.200z',
  doc: 'M4 2h5l3 3v9H4zM6 8h4M6 11h4', set: 'M2 5h6M12 5h2M2 11h2M8 11h6M10 3v4M6 9v4', plus: 'M8 2.500v11M2.500 8h11', check: 'M3 8.500l3 3 7-7', chev: 'M3 6l5 5 5-5', up: 'M8 13V3M4 7l4-4 4 4', stop: 'M5 5h6v6H5z', menu: 'M2 5h12M2 11h12',
  swap: 'M3 5h10M10 2l3 3-3 3M13 11H3M6 8l-3 3 3 3', markets: 'M2 13h12M4 11V7M8 11V3M12 11V5', launch: 'M8 14V5M5 8l3-4 3 4M4 14h8', quantum: 'M8 8h.01M2 8c0-2 12-2 12 0s-12 2-12 0zM5 2.800c1.700-1 7.700 9.400 6 10.400S3.300 3.800 5 2.800z', code: 'M5 4L1.500 8 5 12M11 4l3.500 4L11 12M9 3L7 13', writing: 'M3 13l.6-2.6 7.7-7.7 2 2-7.7 7.7L3 13z', general: 'M2 3h12v8H7l-3 3v-3H2z',
}
const TRY: [string, string, string][] = [
  ['markets', 'How is Tencent trading right now?', '腾讯现在的价格怎么样？'],
  ['launch', 'Help me name a token and write its description', '帮我给代币取名并写介绍'],
  ['quantum', 'Which parts of a wallet would a quantum computer threaten?', '量子计算机会威胁钱包的哪些部分？'],
  ['writing', 'Translate my announcement into Chinese', '把我的公告翻译成英文'],
]
const MAX = 12000
const askedAgent = () => { const a = new URLSearchParams(location.search).get('agent'); return AGENTS.some((x) => x.id === a) ? a : null }
const pending = () => { try { return sessionStorage.getItem('xenetra-ask') ?? '' } catch { return '' } }

function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close() }, [open])
  return (
    <dialog ref={ref} className="cx-dialog" onClose={onClose} aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <h2>{title}</h2>{children}
      <button type="button" className="cx-close" onClick={onClose}>{tr('Close', '关闭')}</button>
    </dialog>
  )
}

export default function ChatPage() {
  const [chats, setChats] = useState<Chat[]>(load)
  const [id, setId] = useState<string | null>(() => { const want = new URLSearchParams(location.hash.slice(1)).get('c'); if (want && load().some((c) => c.id === want)) return want; return pending() || askedAgent() ? null : load()[0]?.id ?? null })
  const [agent, setAgent] = useState(() => askedAgent() ?? 'general')
  const [model, setModel] = useState('xenetra')
  const [text, setText] = useState(pending)
  const [busy, setBusy] = useState(false)
  const [key, setKey] = useState<ServerKey | null>(null)
  const [keyErr, setKeyErr] = useState(false)
  const [deep, setDeep] = useState(false)
  const [second, setSecond] = useState(false)
  const [find, setFind] = useState<string | null>(null)
  const [side, setSide] = useState(false)
  const [panel, setPanel] = useState<'agents' | 'settings' | 'sealed' | null>(null)
  const [fileErr, setFileErr] = useState('')
  const stop = useRef<AbortController | null>(null)
  const end = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null), field = useRef<HTMLTextAreaElement>(null)
  const chat = chats.find((c) => c.id === id) ?? null
  const now = chat?.agent ?? agent
  const mo = MODELS.find((m) => m.id === (chat ? chat.model ?? 'xenetra' : model)) ?? MODELS[0]

  useEffect(() => { const h = document.documentElement; h.classList.add('cx-on'); return () => h.classList.remove('cx-on') }, [])
  useEffect(() => { save(chats) }, [chats])
  const last = chat?.turns.at(-1)
  const tail = `${chat?.turns.length}:${last?.content.length}:${last?.second?.length}:${last?.check}`
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [tail])

  const patch = (cid: string, f: (c: Chat) => Chat) => setChats((all) => all.map((c) => (c.id === cid ? f(c) : c)))
  const setLast = (cid: string, f: (x: Turn) => Turn) => patch(cid, (c) => ({ ...c, turns: [...c.turns.slice(0, -1), f(c.turns[c.turns.length - 1])] }))

  async function submit(raw: string, using: ServerKey | null) {
    const q = raw.trim()
    if (!q || busy) return
    let c = chat
    if (!c) { c = newChat(agent, model); const fresh = c; setChats((all) => [fresh, ...all]); setId(c.id) }
    const cid = c.id
    const history: Msg[] = [...c.turns.filter((x) => !x.error && x.content).map(({ role, content }) => ({ role, content })), { role: 'user', content: q }]
    patch(cid, (x) => ({ ...x, title: x.title || q.slice(0, 60), at: Date.now(), turns: [...x.turns, { role: 'user', content: q }, { role: 'assistant', content: '' }] }))
    setText(''); setBusy(true)
    const ac = new AbortController(), opts = { model: c.model ?? 'xenetra', deep, check: second }; stop.current = ac
    try {
      let k = using ?? await serverKey()
      let run
      try { run = await send(k, c.agent, history, opts, ac.signal) } catch (e) {
        if ((e as Error).message !== 'stale-key') throw e
        k = await serverKey(); setKey(k); run = await send(k, c.agent, history, opts, ac.signal)
      }
      let answer = '', look = ''
      for await (const p of run.pieces) {
        if (p.t === 'text') { answer += p.d; setLast(cid, (x) => ({ ...x, content: answer })) }
        else if (p.t === 'check') { look += p.d; setLast(cid, (x) => ({ ...x, second: look })) }
        else if (p.t === 'tool') setLast(cid, (x) => ({ ...x, tools: [...(x.tools ?? []), `${p.name}(${String((p.input as { ticker?: string })?.ticker ?? '')})`] }))
        else if (p.t === 'note' || p.t === 'error') setLast(cid, (x) => ({ ...x, error: p.d }))
        else if (p.t === 'done') { const ok = await run.verify(p.receipt, p.sig, answer, look); setLast(cid, (x) => ({ ...x, check: ok ? 'ok' : 'bad', model: p.receipt.model, secondModel: p.receipt.check?.model })) }
      }
    } catch (e) {
      if (!ac.signal.aborted) setLast(cid, (x) => ({ ...x, error: (e as Error).message }))
    } finally { setBusy(false); stop.current = null }
  }

  // A question typed on the home page is sent as soon as the server's key arrives.
  const first = useRef(submit)
  useEffect(() => {
    serverKey().then((k) => {
      setKey(k)
      const q = pending()
      try { sessionStorage.removeItem('xenetra-ask') } catch { /* private mode */ }
      if (q && k.ready) void first.current(q, k)
    }, () => setKeyErr(true))
  }, [])

  const open = (cid: string | null) => { setId(cid); setSide(false) }
  // A chat stays with its model: switching starts a new one, so private messages are never sent on to another company.
  const pickModel = (m: string) => { setModel(m); if (chat) { setAgent(chat.agent); setId(null) } field.current?.focus() }
  const pick = (a: string) => { setAgent(a); setModel(mo.id); if (chat) setId(null); setPanel(null); setSide(false); field.current?.focus() }
  const remove = (cid: string) => { if (busy && cid === id) stop.current?.abort(); setChats((all) => all.filter((c) => c.id !== cid)); if (cid === id) setId(null) }
  const attach = async (f?: File) => {
    setFileErr('')
    if (!f) return
    const body = f.size > 200_000 ? null : await f.text()
    if (body === null || body.includes('\u0000')) { setFileErr(tr('Only text files under 200 KB can be added.', '只能添加小于 200 KB 的文本文件。')); return }
    const full = `${text ? `${text}\n\n` : ''}${f.name}:\n${body}`
    if (full.length > MAX) setFileErr(tr('The file was cut to fit one message (12,000 characters).', '文件已截断，以适应单条消息的长度（12,000 字符）。'))
    setText(full.slice(0, MAX))
  }
  const ready = key?.ready !== false && !keyErr
  const ag = AGENTS.find((a) => a.id === now) ?? AGENTS[0]
  const empty = !chat?.turns.length
  const shown = find ? chats.filter((c) => `${c.title} ${c.turns.map((x) => x.content).join(' ')}`.toLowerCase().includes(find.toLowerCase())) : chats

  const composer = (
    <>
      <form className="cx-box" onSubmit={(e) => { e.preventDefault(); void submit(text, key) }}>
        <textarea ref={field} rows={1} value={text} disabled={!ready} onChange={(e) => setText(e.target.value.slice(0, MAX))} aria-label={tr('Message', '消息')}
          placeholder={ready ? tr(`Message ${BRAND.name}`, `给${BRAND.zh}发消息`) : tr('The chat is not switched on yet.', '对话尚未开启。')}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submit(text, key) } }} />
        <div className="cx-tools">
          <button type="button" className="cx-plus" aria-label={tr('Add a text file', '添加文本文件')} title={tr('Add a text file', '添加文本文件')} onClick={() => file.current?.click()}><I d={ICON.plus} /></button>
          <input ref={file} type="file" hidden accept="text/*,.md,.csv,.json,.sol,.ts,.tsx,.js,.py,.rs,.go,.log" onChange={(e) => { void attach(e.target.files?.[0]); e.target.value = '' }} />
          <label className="cx-pick">
            <select value={mo.id} aria-label={tr('Model', '模型')} onChange={(e) => pickModel(e.target.value)}>{MODELS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
            <svg className="cx-chev" viewBox="0 0 16 16" aria-hidden><path d={ICON.chev} /></svg></label>
          <label className="cx-pick"><I d={ICON.star} />
            <select value={now} aria-label={tr('Agent', '智能体')} onChange={(e) => pick(e.target.value)}>{AGENTS.map((a) => <option key={a.id} value={a.id}>{tr(a.en, a.zh)}</option>)}</select>
            <svg className="cx-chev" viewBox="0 0 16 16" aria-hidden><path d={ICON.chev} /></svg></label>
          <button type="button" className="cx-check" aria-pressed={second} aria-label={tr('Double-check', '复核')} title={tr('A second model reads the answer and says what looks wrong', '由另一个模型审阅回答并指出问题')} onClick={() => setSecond(!second)}><I d={ICON.check} /><span>{tr('Double-check', '复核')}</span></button>
          <span className="cx-gap" />
          <label className="cx-pick">
            <select value={deep ? 'deep' : 'fast'} aria-label={tr('Speed', '速度')} onChange={(e) => setDeep(e.target.value === 'deep')}><option value="fast">{tr('Fast', '快速')}</option><option value="deep">{tr('Deep', '深入')}</option></select>
            <svg className="cx-chev" viewBox="0 0 16 16" aria-hidden><path d={ICON.chev} /></svg></label>
          {busy ? <button type="button" className="cx-send" aria-label={tr('Stop', '停止')} onClick={() => stop.current?.abort()}><I d={ICON.stop} /></button>
            : <button type="submit" className="cx-send" aria-label={tr('Send', '发送')} disabled={!text.trim() || !ready}><I d={ICON.up} /></button>}
        </div>
      </form>
      {!ready && <p role="status" className="cx-err">{errText('not-configured')}</p>}
      {fileErr && <p role="alert" className="cx-err">{fileErr}</p>}
    </>
  )
  // Only the models that may keep the text get a line under the box; Xenetra needs none.
  const fine = mo.by ? <p className="cx-fine">{tr(`${mo.by} or its cloud can keep what you send. For private chats pick Xenetra.`, `${mo.by} 或其云服务商可能保留您发送的内容。私密对话请选择 Xenetra。`)} <button type="button" onClick={() => setPanel('sealed')}>{tr('Who can read it', '谁能读取')}</button></p> : null

  // Chats grouped by day, newest first.
  const day = (n: number) => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime() - n * 864e5 }
  const groups = ([[tr('Today', '今天'), day(0), Infinity], [tr('Yesterday', '昨天'), day(1), day(0)], [tr('Earlier', '更早'), 0, day(1)]] as [string, number, number][])
    .map(([l, a, b]) => [l, shown.filter((c) => c.at >= a && c.at < b)] as [string, typeof shown]).filter(([, l]) => l.length)
  return (
    <div className="cx" data-open={side} onKeyDown={(e) => { if (e.key === 'Escape') setSide(false) }}>
      <button type="button" className="cx-menu" aria-expanded={side} onClick={() => setSide(true)}><I d={ICON.menu} />{BRAND.name} {tr('chat', '对话')}</button>
      <aside className="cx-side" aria-label={tr('Chats', '对话')}>
        <Link to="/" className="cx-brand"><img src="/brand/avatar-64.webp" alt="" /><span>{BRAND.name}</span></Link>
        <button type="button" className="cx-new" onClick={() => open(null)}><span><I d={ICON.plus} />{tr('New chat', '新对话')}</span></button>
        <label className="cx-find"><I d={ICON.search} /><input value={find ?? ''} onChange={(e) => setFind(e.target.value || null)} aria-label={tr('Search your chats', '搜索您的对话')} placeholder={tr('Search chats', '搜索对话')} /></label>
        <div className="cx-list">
          {groups.map(([label, list]) => (
            <div key={label}>
              <p className="cx-label">{label}</p>
              {list.map((c) => {
                const a = c.agent !== 'general' ? AGENTS.find((x) => x.id === c.agent) : undefined
                return (
                  <div key={c.id} className="cx-row" data-on={c.id === id}>
                    <button type="button" onClick={() => open(c.id)}>{c.title || tr('New chat', '新对话')}</button>
                    {a ? <span className="cx-tag">{tr(a.en, a.zh)}</span> : <span className="cx-ago">{ago(c.at)}</span>}
                    <button type="button" className="cx-del" aria-label={tr('Delete chat', '删除对话')} onClick={() => remove(c.id)}>×</button>
                  </div>
                )
              })}
            </div>
          ))}
          {find && !shown.length && <p className="cx-note">{tr('Nothing found.', '没有结果。')}</p>}
          <p className="cx-sealed"><I d={ICON.lock} />{tr('Sealed post-quantum · stored only in this browser', '后量子加密 · 仅存储在此浏览器')}</p>
        </div>
        <nav aria-label={tr('Wallet', '钱包')}>
          <p className="cx-label">{tr('Wallet', '钱包')}</p>
          <div className="cx-grid">
            <Link to="/swap"><I d={ICON.swap} />{tr('Swap', '兑换')}</Link>
            <Link to="/bridge"><I d={ICON.bridge} />{tr('Bridge', '跨链')}</Link>
            <Link to="/send"><I d={ICON.send} />{tr('Send', '发送')}</Link>
            <Link to="/shares"><I d={ICON.shares} />{tr('Shares', '股票')}</Link>
            <Link to="/launch"><I d={ICON.launch} />{tr('Launch', '发行')}</Link>
            <Link to="/quantum"><I d={ICON.shield} />{tr('Quantum', '量子检测')}</Link>
          </div>
        </nav>
        <div className="cx-token">
          <Link to="/xenetra"><b>${XENETRA.ticker}</b></Link>
          {XENETRA.ca ? <span><code>CA {XENETRA.ca.slice(0, 6)}…{XENETRA.ca.slice(-4)}</code><button type="button" onClick={() => void navigator.clipboard.writeText(XENETRA.ca)}>{tr('Copy', '复制')}</button></span> : <Link to="/xenetra" className="cx-open">{tr('Token page', '代币页面')} →</Link>}
        </div>
        <div className="cx-bottom">
          <button type="button" onClick={() => setPanel('agents')}><I d={ICON.star} />{tr('Agents', '智能体')}</button>
          <Link to="/docs"><I d={ICON.doc} />{tr('Docs', '文档')}</Link>
          <button type="button" onClick={() => setPanel('settings')}><I d={ICON.set} />{tr('Settings', '设置')}</button>
        </div>
      </aside>
      <main className="cx-main">
        {empty ? (
          <div className="cx-col cx-empty">
            <h1 className="cx-h"><img src="/brand/avatar-128.webp" alt="" />{tr('What’s on your mind today?', '今天想聊点什么？')}</h1>
            <p className="cx-sub">{tr('A private chat with six agents. Free, and you never need the token.', '与六个智能体的私密对话。免费，永远不需要代币。')}</p>
            <div className="cx-models" role="radiogroup" aria-label={tr('Model', '模型')}>
              {MODELS.map((m) => <button key={m.id} type="button" role="radio" aria-checked={m.id === mo.id} title={tr(...m.line)} onClick={() => pickModel(m.id)}>{!m.by && <I d={ICON.lock} />}{m.name}</button>)}
            </div>
            <p className="cx-mline">{tr(...mo.line)}</p>
            {composer}
            <div className="cx-chips" role="radiogroup" aria-label={tr('Agent', '智能体')}>
              {AGENTS.filter((a) => a.id !== 'general').map((a) => <button key={a.id} type="button" role="radio" aria-checked={a.id === now} onClick={() => pick(a.id === now ? 'general' : a.id)}><I d={ICON[a.id]} />{tr(a.en, a.zh)}</button>)}
            </div>
            <ul className="cx-try">{TRY.map(([a, en, zh]) => <li key={en}><button type="button" onClick={() => { pick(a); setText(tr(en, zh)) }}>{tr(en, zh)}</button></li>)}</ul>
            {fine}
          </div>
        ) : (
          <>
            <div className="cx-col cx-turns" aria-live="polite">
              {chat.turns.map((x, i) => x.role === 'user' ? <div key={i} className="cx-me">{x.content}</div> : (
                <div key={i} className="cx-ai">
                  {x.tools?.map((tl, j) => <p key={j} className="cx-meta" style={{ margin: '0 0 6px' }}>↳ {tl}</p>)}
                  <div>{x.content || (busy && i === chat.turns.length - 1 && !x.error ? <span style={{ color: '#7C8FA8' }}>{tr('Thinking…', '思考中…')}</span> : null)}</div>
                  {x.second && <div className="cx-second"><b>{tr('Second look', '复核意见')}</b>{x.second}</div>}
                  {x.error && <p role="alert" className="cx-err" style={{ textAlign: 'left' }}>{errText(x.error)}</p>}
                  {x.check && <p className="cx-meta" data-bad={x.check === 'bad'}>{x.check === 'ok' ? `${tr('✓ Sealed both ways · ML-DSA-65 receipt checked', '✓ 双向封存 · ML-DSA-65 回执已验证')} · ${x.model}${x.secondModel ? ` + ${x.secondModel}` : ''}` : tr('✕ The receipt did not check out. Do not trust this answer.', '✕ 回执验证失败，请勿信任此回答。')}</p>}
                </div>
              ))}
              <div ref={end} style={{ scrollMarginBottom: 200 }} />
            </div>
            <div className="cx-col cx-dock">{composer}{fine}</div>
          </>
        )}
      </main>
      <Dialog open={panel === 'agents'} onClose={() => setPanel(null)} title={tr('Agents', '智能体')}>
        {AGENTS.map((a) => <button key={a.id} type="button" className="cx-opt" onClick={() => pick(a.id)}>{tr(a.en, a.zh)}{a.id === now ? ' ✓' : ''}<span>{tr(...a.about)}</span></button>)}
      </Dialog>
      <Dialog open={panel === 'settings'} onClose={() => setPanel(null)} title={tr('Settings', '设置')}>
        <button type="button" className="cx-opt" onClick={() => setLang(isZh ? 'en' : 'zh')}>{isZh ? 'English' : '中文'}<span>{tr('Switch the site to Chinese', '将网站切换为英文')}</span></button>
        <button type="button" className="cx-opt" disabled={!chats.length} onClick={() => { if (confirm(tr('Delete every chat in this browser? This cannot be undone.', '删除此浏览器中的所有对话？此操作无法撤销。'))) { stop.current?.abort(); setChats([]); setId(null); setPanel(null) } }}>{tr('Delete all chats', '删除所有对话')}<span>{tr(`${chats.length} stored in this browser`, `此浏览器中存有 ${chats.length} 个`)}</span></button>
      </Dialog>
      <Dialog open={panel === 'sealed'} onClose={() => setPanel(null)} title={tr('Who can read your message', '谁能读取您的消息')}>
        <p>{tr('It is locked on the way to us and the answer is locked on the way back (ML-KEM-768 + X25519). Xenetra stores no copy.', '发往我们的消息和返回的回答都已上锁（ML-KEM-768 + X25519）。先拓不存储副本。')}</p>
        {mo.by ? <p>{tr(`You picked ${mo.name}. While an answer is written, our server can read the message, and so can OpenRouter and ${mo.by} or a cloud that runs its model. They may keep it for a time under their own policies; we only use ones that say they do not train on it. Pick Xenetra if you want nothing kept.`, `您选择了 ${mo.name}。生成回答期间，我们的服务器、OpenRouter 以及 ${mo.by} 或运行其模型的云服务商都能读取消息，并可能按各自政策保留一段时间；我们只使用声明不将其用于训练的服务商。若不希望保留内容，请选择 Xenetra。`)}</p> : <p>{tr(`While an answer is written, our server can read the message, and so can OpenRouter and the cloud that runs the model, Amazon or Google. They receive it over ordinary encrypted connections, and we ask for zero data retention on every message. You are using the ${ag.en} agent.`, `生成回答期间，我们的服务器、OpenRouter 以及运行模型的云服务商（亚马逊或谷歌）都能读取消息。它们通过普通加密连接接收，我们对每条消息都要求零数据保留。您正在使用${ag.zh}智能体。`)}</p>}
        <p>{tr('Never paste a seed phrase or private key. Answers can be wrong and are not financial advice.', '切勿粘贴助记词或私钥。回答可能有误，不构成投资建议。')}</p>
      </Dialog>
    </div>
  )
}
