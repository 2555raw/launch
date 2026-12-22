// Xenetra Chat: talk to an agent, with every message sealed on this device with post-quantum encryption. Free, no
// account, no token needed. Chats are kept in this browser only.
import { useEffect, useRef, useState } from 'react'
import { Box, Button, IconButton, InputBase, Typography } from '@mui/material'
import { gutter, mono, t } from '../theme/tokens'
import { Bt } from '../theme/styles'
import { T, tr } from '../lib/i18n'
import { send, serverKey, type Msg, type ServerKey } from '../lib/seal'

type Turn = Msg & { tools?: string[]; check?: 'ok' | 'bad'; model?: string; error?: string }
type Chat = { id: string; agent: string; title: string; at: number; turns: Turn[] }
const STORE = 'xenetra-chats'

const AGENTS: { id: string; en: string; zh: string; about: [string, string] }[] = [
  { id: 'general', en: 'General', zh: '通用', about: ['Anything you want to ask.', '想问什么都可以。'] },
  { id: 'markets', en: 'Markets', zh: '市场', about: ['The 29 companies, live prices, longs and shorts.', '29 家公司、实时价格、做多与做空。'] },
  { id: 'launch', en: 'Launch', zh: '发行', about: ['Plan a token on Flap: name, pair, description.', '在 Flap 规划代币：名称、配对、介绍。'] },
  { id: 'quantum', en: 'Quantum', zh: '量子', about: ['Post-quantum cryptography in plain words.', '用简单的话讲抗量子密码。'] },
  { id: 'code', en: 'Code', zh: '代码', about: ['Write and review code, Solidity included.', '编写与审查代码，包括 Solidity。'] },
  { id: 'writing', en: 'Writing', zh: '写作', about: ['Drafts, edits, Chinese ↔ English.', '起草、润色、中英互译。'] },
]

const load = (): Chat[] => { try { return JSON.parse(localStorage.getItem(STORE) ?? '[]') } catch { return [] } }
const save = (c: Chat[]) => { try { localStorage.setItem(STORE, JSON.stringify(c.slice(0, 50))) } catch { /* storage full */ } }
const newChat = (agent = 'general'): Chat => ({ id: crypto.randomUUID(), agent, title: '', at: Date.now(), turns: [] })

const ERR: Record<string, [string, string]> = {
  'not-configured': ['The chat is not switched on yet on this server.', '此服务器尚未开启对话。'],
  'rate-limited': ['You have sent a lot in the last hour. Try again a little later.', '过去一小时发送太多，请稍后再试。'],
  busy: ['The model is busy right now. Try again in a moment.', '模型繁忙，请稍后再试。'],
  failed: ['The answer could not be finished. Try again.', '回答未能完成，请重试。'],
  refused: ['The model declined to answer this.', '模型拒绝回答此问题。'],
}
const errText = (e: string) => tr(...(ERR[e] ?? ['Something went wrong. Try again.', '出错了，请重试。']))

export default function ChatPage() {
  const [chats, setChats] = useState<Chat[]>(load)
  const [id, setId] = useState<string | null>(() => load()[0]?.id ?? null)
  const [agent, setAgent] = useState('general')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [key, setKey] = useState<ServerKey | null>(null)
  const [keyErr, setKeyErr] = useState(false)
  const stop = useRef<AbortController | null>(null)
  const end = useRef<HTMLDivElement>(null)
  const chat = chats.find((c) => c.id === id) ?? null
  const now = chat?.agent ?? agent

  useEffect(() => { serverKey().then(setKey, () => setKeyErr(true)) }, [])
  useEffect(() => { save(chats) }, [chats])
  const tail = `${chat?.turns.length}:${chat?.turns.at(-1)?.content.length}`
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [tail])

  const patch = (cid: string, f: (c: Chat) => Chat) => setChats((all) => all.map((c) => (c.id === cid ? f(c) : c)))
  const setLast = (cid: string, f: (x: Turn) => Turn) => patch(cid, (c) => ({ ...c, turns: [...c.turns.slice(0, -1), f(c.turns[c.turns.length - 1])] }))

  async function submit() {
    const q = text.trim()
    if (!q || busy) return
    let c = chat
    if (!c) { c = newChat(agent); const fresh = c; setChats((all) => [fresh, ...all]); setId(c.id) }
    const cid = c.id
    const history: Msg[] = [...c.turns.filter((x) => !x.error && x.content).map(({ role, content }) => ({ role, content })), { role: 'user', content: q }]
    patch(cid, (x) => ({ ...x, title: x.title || q.slice(0, 60), at: Date.now(), turns: [...x.turns, { role: 'user', content: q }, { role: 'assistant', content: '' }] }))
    setText(''); setBusy(true)
    const ac = new AbortController(); stop.current = ac
    try {
      let k = key ?? await serverKey()
      let run
      try { run = await send(k, c.agent, history, ac.signal) } catch (e) {
        if ((e as Error).message !== 'stale-key') throw e
        k = await serverKey(); setKey(k); run = await send(k, c.agent, history, ac.signal)
      }
      let answer = ''
      for await (const p of run.pieces) {
        if (p.t === 'text') { answer += p.d; setLast(cid, (x) => ({ ...x, content: answer })) }
        else if (p.t === 'tool') setLast(cid, (x) => ({ ...x, tools: [...(x.tools ?? []), `${p.name}(${String((p.input as { ticker?: string })?.ticker ?? '')})`] }))
        else if (p.t === 'note' || p.t === 'error') setLast(cid, (x) => ({ ...x, error: p.d }))
        else if (p.t === 'done') { const ok = await run.verify(p.receipt, p.sig, answer); setLast(cid, (x) => ({ ...x, check: ok ? 'ok' : 'bad', model: p.receipt.model })) }
      }
    } catch (e) {
      if (!ac.signal.aborted) setLast(cid, (x) => ({ ...x, error: (e as Error).message }))
    } finally { setBusy(false); stop.current = null }
  }

  const start = (a: string) => { setAgent(a); setId(null) }
  const remove = (cid: string) => { setChats((all) => all.filter((c) => c.id !== cid)); if (cid === id) setId(null) }
  const ready = key?.ready !== false && !keyErr
  const ag = AGENTS.find((a) => a.id === now) ?? AGENTS[0]

  return (
    <Box sx={{ px: gutter, pt: { xs: 3, md: 5 }, pb: 6, display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: '240px minmax(0,1fr)' }, gap: { xs: 2, md: 4 }, alignItems: 'start' }}>
      <Box component="aside" sx={{ display: { xs: chats.length ? 'block' : 'none', md: 'block' } }}>
        <Button onClick={() => setId(null)} sx={{ ...Bt, width: '100%', height: 40, fontSize: 14 }}><T en="New chat" zh="新对话" /></Button>
        <Typography sx={{ mt: 2.5, mb: 1, fontFamily: mono, fontSize: 11, letterSpacing: '.16em', color: t.color.textLabel }}><T en="ON THIS DEVICE" zh="保存在本设备" /></Typography>
        {!chats.length && <Typography sx={{ fontSize: 13, color: t.color.textLabel }}><T en="No chats yet." zh="还没有对话。" /></Typography>}
        <Box sx={{ display: 'grid', gap: 0.25, maxHeight: { md: 420 }, overflowY: 'auto' }}>
          {chats.map((c) => (
            <Box key={c.id} sx={{ display: 'flex', alignItems: 'center', borderLeft: `2px solid ${c.id === id ? t.color.text : 'transparent'}`, '&:hover .del': { opacity: 1 } }}>
              <Box component="button" type="button" onClick={() => setId(c.id)} sx={{ all: 'unset', cursor: 'pointer', flex: 1, minWidth: 0, px: 1.25, py: 0.75, fontSize: 13, color: c.id === id ? t.color.text : t.color.textSoft, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', '&:focus-visible': { outline: `2px solid ${t.color.accent}` } }}>{c.title || tr('New chat', '新对话')}</Box>
              <IconButton className="del" size="small" aria-label={tr('Delete chat', '删除对话')} onClick={() => remove(c.id)} sx={{ opacity: { xs: 1, md: 0 }, fontSize: 14, color: t.color.textLabel, '&:focus-visible': { opacity: 1 } }}>×</IconButton>
            </Box>
          ))}
        </Box>
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontFamily: mono, fontSize: 11, letterSpacing: '.2em', color: t.color.textLabel }}><T en="XENETRA CHAT · SEALED WITH ML-KEM-768 + X25519" zh="先拓对话 · ML-KEM-768 + X25519 封存" /></Typography>
        {!chat?.turns.length ? (
          <>
            <Typography component="h1" sx={{ mt: 1.5, fontSize: { xs: 32, md: 46 }, fontWeight: 500, letterSpacing: '-.04em', lineHeight: 1.05 }}><T en="What are you working on?" zh="您在做什么？" /></Typography>
            <Typography sx={{ mt: 1.5, maxWidth: 620, fontSize: 15, lineHeight: 1.65, color: t.color.textSoft }}><T en="A private AI chat with agents, sealed on your device with post-quantum encryption. Free, with no account. The $XENETRA token is separate: you never need it to use the chat." zh="与智能体的私密 AI 对话，在您的设备上用抗量子加密封存。免费，无需账户。$XENETRA 代币与此无关：使用对话永远不需要它。" /></Typography>
            <Typography sx={{ mt: 4, mb: 1.5, fontSize: 18, fontWeight: 500 }}><T en="Pick an agent for the job." zh="为任务选择一个智能体。" /></Typography>
            <Box role="radiogroup" aria-label={tr('Agent', '智能体')} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(3, 1fr)' }, gap: 1 }}>
              {AGENTS.map((a) => {
                const on = a.id === now
                return (
                  <Box key={a.id} component="button" type="button" role="radio" aria-checked={on} onClick={() => start(a.id)}
                    sx={{ all: 'unset', cursor: 'pointer', p: 1.75, border: `1px solid ${on ? t.color.text : t.color.border}`, background: on ? t.color.tile : 'transparent', borderRadius: '2px', '&:hover': { background: t.color.tile }, '&:focus-visible': { outline: `2px solid ${t.color.accent}`, outlineOffset: 2 } }}>
                    <Box sx={{ fontSize: 15, fontWeight: 600 }}>{tr(a.en, a.zh)}</Box>
                    <Box sx={{ mt: 0.5, fontSize: 13, lineHeight: 1.5, color: t.color.textSoft }}>{tr(...a.about)}</Box>
                  </Box>
                )
              })}
            </Box>
          </>
        ) : (
          <Box aria-live="polite" sx={{ mt: 2, display: 'grid', gap: 2.5 }}>
            {chat.turns.map((x, i) => x.role === 'user' ? (
              <Box key={i} sx={{ justifySelf: 'end', maxWidth: '85%', px: 2, py: 1.25, background: t.color.tile, borderRadius: '2px', fontSize: 15, lineHeight: 1.6, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{x.content}</Box>
            ) : (
              <Box key={i} sx={{ maxWidth: 760 }}>
                {x.tools?.map((tl, j) => <Box key={j} sx={{ fontFamily: mono, fontSize: 12, color: t.color.textLabel, mb: 0.5 }}>↳ {tl}</Box>)}
                <Box sx={{ fontSize: 15, lineHeight: 1.7, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{x.content || (busy && i === chat.turns.length - 1 && !x.error ? <Box component="span" sx={{ color: t.color.textLabel }}><T en="Thinking…" zh="思考中…" /></Box> : null)}</Box>
                {x.error && <Typography role="alert" sx={{ mt: 1, fontSize: 13, color: t.color.red }}>{errText(x.error)}</Typography>}
                {x.check && <Typography sx={{ mt: 1, fontFamily: mono, fontSize: 11, color: x.check === 'ok' ? t.color.up : t.color.red }}>{x.check === 'ok' ? tr(`✓ Sealed both ways · receipt signed with ML-DSA-65 and checked · ${x.model}`, `✓ 双向封存 · 回执经 ML-DSA-65 签名并已验证 · ${x.model}`) : tr('✕ The receipt did not check out. Do not trust this answer.', '✕ 回执验证失败，请勿信任此回答。')}</Typography>}
              </Box>
            ))}
            <div ref={end} />
          </Box>
        )}

        <Box component="form" onSubmit={(e) => { e.preventDefault(); void submit() }} sx={{ mt: 3, p: 1.5, border: `1px solid ${t.color.borderStrong}`, borderRadius: '2px', background: t.color.page }}>
          <InputBase multiline maxRows={8} fullWidth value={text} onChange={(e) => setText(e.target.value.slice(0, 12000))} disabled={!ready}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submit() } }}
            placeholder={ready ? tr(`Ask the ${ag.en} agent…`, `向${ag.zh}智能体提问…`) : tr('The chat is not switched on yet.', '对话尚未开启。')}
            inputProps={{ 'aria-label': tr('Message', '消息') }} sx={{ fontSize: 15, px: 0.5 }} />
          <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
            <Typography sx={{ fontSize: 12, color: t.color.textLabel }}>{tr(ag.en, ag.zh)} · <T en="Sealed before it leaves your device. No account, saved only in this browser." zh="离开设备前即已封存。无需账户，仅保存在本浏览器。" /></Typography>
            {busy ? <Button onClick={() => stop.current?.abort()} sx={{ height: 36, px: 2, fontSize: 13, color: t.color.text, border: `1px solid ${t.color.border}`, borderRadius: '2px' }}><T en="Stop" zh="停止" /></Button>
              : <Button type="submit" disabled={!text.trim() || !ready} sx={{ ...Bt, height: 36, px: 2.25, fontSize: 13 }}><T en="Send" zh="发送" /></Button>}
          </Box>
        </Box>
        {!ready && <Typography role="status" sx={{ mt: 1, fontSize: 13, color: t.color.textSoft }}>{errText('not-configured')}</Typography>}

        <Box sx={{ mt: 4, maxWidth: 760, pl: 2, borderLeft: `2px solid ${t.color.borderStrong}` }}>
          <Typography sx={{ fontSize: 14, fontWeight: 600 }}><T en="Read this first" zh="请先阅读" /></Typography>
          <Typography sx={{ mt: 0.75, fontSize: 13, lineHeight: 1.65, color: t.color.textSoft }}><T en="Your message is sealed on the way there and the answer on the way back, and Xenetra keeps no copy. While an answer is written, the message is readable in our server's memory and by the model provider (Anthropic), which receives it over an ordinary encrypted connection. Do not paste a seed phrase or private key here. Answers can be wrong and are not financial advice." zh="消息去程封存、回答回程封存，先拓不保留任何副本。但在生成回答期间，消息在我们服务器的内存中可读，模型提供方（Anthropic）也会通过普通加密连接收到它。请勿在此粘贴助记词或私钥。回答可能有误，不构成投资建议。" /></Typography>
        </Box>
      </Box>
    </Box>
  )
}
