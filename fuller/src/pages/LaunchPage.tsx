// The launchpad: a token on Flap in one transaction, with a post-quantum launch certificate anyone can check.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Avatar, Box, Button, InputBase, ListSubheader, MenuItem, Select, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link, useLocation } from 'react-router-dom'
import { erc20Abi, formatEther, parseEther } from 'viem'
import { t } from '../theme/tokens'
import { Bt, Lt } from '../theme/styles'
import { Page, PageHero, Panel } from '../components/ui'
import { T, tr } from '../lib/i18n'
import { useWallet } from '../components/WalletProvider'
import { bscClient } from '../lib/bsc'
import { errText } from '../lib/perpFormat'
import { isTradeCertificate, verifyTrade, type TradeVerdict } from '../lib/tradeCert'
import { marketOf, PERP_MARKETS } from '../lib/aster'
import { STOCKS, stockOf, useStockPairs, useStockPrices } from '../lib/stocks'
import { QUOTES, type QuoteKey, flapUrl, launch, launchFee, loadLaunches, parseCertificate, verifyCertificate, type Launched, type Step, type Verdict } from '../lib/launchpad'

const STEP: Record<Step, [string, string]> = {
  address: ['Finding the token address…', '正在生成代币地址…'], upload: ['Uploading the image to Flap…', '正在上传图片到 Flap…'], approve: ['Approve the first buy in your wallet…', '请在钱包中授权首次买入金额…'], simulate: ['Test-running the launch…', '正在模拟发行…'],
  switch: ['Switch to BNB Chain in your wallet…', '请在钱包中切换到 BNB Chain…'], confirm: ['Confirm in your wallet…', '请在钱包中确认…'], pending: ['Waiting for BNB Chain…', '等待 BNB Chain 确认…'],
}
const box = { px: 1.75, borderRadius: t.radius.input, background: t.color.tile, fontSize: 15, width: '100%' } as const
const option = (on: boolean) => ({ all: 'unset', boxSizing: 'border-box', cursor: 'pointer', display: 'flex', alignItems: 'center', minWidth: 0, borderRadius: t.radius.input, background: on ? t.color.page : t.color.tile, border: `1.5px solid ${on ? t.color.accent : 'transparent'}`, '&:disabled': { cursor: 'not-allowed' }, '&:focus-visible': { outline: `2px solid ${t.color.accent}` } } as const)
const bnb = (v: bigint) => (+formatEther(v)).toLocaleString('en-US', { maximumFractionDigits: 6 })
const isUrl = (s: string) => { try { return ['https:', 'http:'].includes(new URL(s).protocol) } catch { return false } }

function Field({ label, hint, error, children }: { label: ReactNode; hint?: ReactNode; error?: string | null; children: ReactNode }) {
  return (
    <Box component="label" sx={{ display: 'grid', gap: 0.75, minWidth: 0 }}>
      <Box component="span" sx={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span>{label}</span><Box component="span" sx={{ color: t.color.textLabel }}>{hint}</Box></Box>
      {children}
      {error && <Box component="span" role="alert" sx={{ fontSize: 12, color: t.color.red }}>{error}</Box>}
    </Box>
  )
}

const download = (l: Launched) => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...l.cert, transaction: l.hash }, null, 2)], { type: 'application/json' }))
  a.download = `${l.cert.terms.symbol.replace(/[^\w-]/g, '') || 'token'}-launch-certificate.json`
  a.click()
  URL.revokeObjectURL(a.href)
}

function Receipt({ l }: { l: Launched }) {
  const [copied, setCopied] = useState(false)
  return (
    <Box sx={{ display: 'grid', gap: 1.25, py: 2, borderTop: `1px solid ${t.color.border}` }}>
      <Typography sx={{ fontSize: 16, fontWeight: 600 }}>{l.cert.terms.name} <Box component="span" sx={{ color: t.color.textMuted, fontWeight: 400 }}>{l.cert.terms.symbol}</Box></Typography>
      <Box component="button" type="button" onClick={() => { void navigator.clipboard.writeText(l.token); setCopied(true) }} title={tr('Copy address', '复制地址')} sx={{ all: 'unset', cursor: 'pointer', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12, overflowWrap: 'anywhere', color: t.color.textMuted }}>{l.token} {copied ? '✓' : ''}</Box>
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', fontSize: 13, '& a, & button': { color: t.color.text } }}>
        <Box component={Link} to={`/token/${l.token}`} sx={{ fontWeight: 600 }}><T en="Token page" zh="代币页面" /></Box>
        <a href={flapUrl(l.token)} target="_blank" rel="noopener noreferrer"><T en="Trade on Flap" zh="在 Flap 交易" /></a>
        <a href={`https://bscscan.com/tx/${l.hash}`} target="_blank" rel="noopener noreferrer"><T en="Transaction" zh="交易记录" /></a>
        <Box component="button" type="button" onClick={() => download(l)} sx={{ all: 'unset', cursor: 'pointer', textDecoration: 'underline' }}><T en="Download certificate" zh="下载证书" /></Box>
      </Box>
    </Box>
  )
}

function Mark({ v, yes, no, unknown }: { v: boolean | null; yes: ReactNode; no: ReactNode; unknown: ReactNode }) {
  return <Typography component="li" sx={{ listStyle: 'none', fontSize: 14, color: v === null ? t.color.textMuted : v ? t.color.up : t.color.red }}>{v === null ? '–' : v ? '✓' : '✕'} {v === null ? unknown : v ? yes : no}</Typography>
}

function Verify() {
  const [text, setText] = useState('')
  const [state, setState] = useState<{ busy?: boolean; error?: string; v?: Verdict; tv?: TradeVerdict }>({})
  const run = async (raw: string) => {
    setState({ busy: true })
    try {
      const j = JSON.parse(raw) as unknown
      if (isTradeCertificate(j)) { setState({ tv: await verifyTrade(j) }); return }
      const c = parseCertificate(raw)
      setState({ v: await verifyCertificate(c, (JSON.parse(raw) as { transaction?: `0x${string}` }).transaction) })
    } catch { setState({ error: tr('This is not a valid launch or trade certificate.', '这不是有效的发行或交易证书。') }) }
  }
  return (
    <Panel sx={{ p: { xs: 2.5, md: 3 }, display: 'grid', gap: 1.5, scrollMarginTop: 80 }}>
      <span id="verify" />
      <Typography component="h2" sx={{ fontSize: 18, fontWeight: 500 }}><T en="Check a certificate" zh="验证证书" /></Typography>
      <Typography sx={{ fontSize: 14, color: t.color.textMuted }}><T en="A launch certificate or a trade receipt. Paste it here: it is checked in your browser and against BNB Chain." zh="发行证书或交易收据，粘贴到这里，将在您的浏览器中并对照 BNB Chain 验证。" /></Typography>
      <InputBase multiline minRows={3} maxRows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder='{ "terms": …' inputProps={{ 'aria-label': tr('Certificate', '证书') }} sx={{ ...box, py: 1.25, fontSize: 12, fontFamily: 'ui-monospace, Menlo, monospace' }} />
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button disabled={!text.trim() || state.busy} onClick={() => run(text)} sx={{ ...Bt, height: 40, fontSize: 14 } as object}>{state.busy ? <T en="Checking…" zh="验证中…" /> : <T en="Check" zh="验证" />}</Button>
        <Button component="label" sx={{ ...Lt, height: 40, fontSize: 14 } as object}><T en="Open a file" zh="打开文件" /><input hidden type="file" accept="application/json,.json" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const x = await f.text(); setText(x); void run(x) } e.target.value = '' }} /></Button>
      </Box>
      {state.error && <Typography role="alert" sx={{ fontSize: 14, color: t.color.red }}>{state.error}</Typography>}
      {state.tv && (
        <Box component="ul" role="status" sx={{ m: 0, p: 0, display: 'grid', gap: 0.75 }}>
          <Typography component="li" sx={{ listStyle: 'none', fontSize: 14, fontWeight: 600, overflowWrap: 'anywhere' }}>{state.tv.terms.action === 'open' ? tr('Opened', '开仓') : tr('Closed', '平仓')} {state.tv.terms.side === 'LONG' ? tr('long', '多') : tr('short', '空')} · {tr(marketOf(state.tv.terms.symbol)?.name ?? state.tv.terms.symbol, marketOf(state.tv.terms.symbol)?.zh ?? state.tv.terms.symbol)} · {state.tv.terms.qty} @ {state.tv.terms.price} · {new Date(state.tv.terms.time).toLocaleString()}</Typography>
          <Typography component="li" sx={{ listStyle: 'none', fontSize: 13, color: t.color.textMuted, overflowWrap: 'anywhere' }}>{state.tv.terms.user}</Typography>
          <Mark v={state.tv.signature} yes={<T en="The ML-DSA-65 signature matches this trade" zh="ML-DSA-65 签名与该交易一致" />} no={<T en="The signature does not match: the receipt was changed" zh="签名不匹配：收据已被更改" />} unknown="" />
          <Mark v={state.tv.link} yes={<T en="This wallet signed the post-quantum key" zh="该钱包已签名绑定此抗量子密钥" />} no={<T en="The wallet did not sign this key" zh="该钱包未签名此密钥" />} unknown={<T en="The key was not linked to the wallet when this receipt was made" zh="生成收据时该密钥尚未绑定钱包" />} />
        </Box>
      )}
      {state.v && (
        <Box component="ul" role="status" sx={{ m: 0, p: 0, display: 'grid', gap: 0.75 }}>
          <Typography component="li" sx={{ listStyle: 'none', fontSize: 14, fontWeight: 600, overflowWrap: 'anywhere' }}>{state.v.terms.name} ({state.v.terms.symbol}) · {state.v.terms.token}</Typography>
          <Mark v={state.v.signature} yes={<T en="The ML-DSA-65 signature matches these terms" zh="ML-DSA-65 签名与条款一致" />} no={<T en="The signature does not match: the terms were changed" zh="签名不匹配：条款已被更改" />} unknown="" />
          <Mark v={state.v.onchain} yes={<T en="The token on BNB Chain has these terms" zh="BNB Chain 上的代币与条款一致" />} no={<T en="The token on BNB Chain is different" zh="BNB Chain 上的代币不一致" />} unknown={<T en="The token could not be read from BNB Chain" zh="无法从 BNB Chain 读取该代币" />} />
          <Mark v={state.v.key} yes={<T en="The token’s own metadata names this signing key" zh="代币元数据中记录了该签名密钥" />} no={<T en="The token’s metadata does not name this key" zh="代币元数据中没有该密钥" />} unknown={<T en="The token’s metadata could not be read" zh="无法读取代币元数据" />} />
        </Box>
      )}
    </Panel>
  )
}

export default function LaunchPage() {
  const { hash, search } = useLocation()
  // /launch?company=TENCENT: pair with its stock token if there is one, otherwise link the company.
  const asked = marketOf(new URLSearchParams(search).get('company') ?? '')?.ticker
  const askedStock = STOCKS.find((x) => x.ticker === asked)
  useEffect(() => { if (hash) setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'center' }), 50) }, [hash])
  const w = useWallet()
  const user = w.account?.address
  const [f, setF] = useState({ name: '', symbol: '', description: '', website: '', x: '', telegram: '', buy: '' })
  const [image, setImage] = useState<File | null>(null)
  const [quote, setQuote] = useState<QuoteKey>(askedStock ? askedStock.key as QuoteKey : asked ? 'BNB' : 'BABAB')
  const stock = stockOf(quote), pairs = useStockPairs(), prices = useStockPrices()
  const pick = (k: QuoteKey) => { setQuote(k); setF((v) => ({ ...v, buy: '' })) }
  const [company, setCompany] = useState(!askedStock && asked ? asked : '')
  const [step, setStep] = useState<Step | null>(null)
  const [error, setError] = useState('')
  const [done, setDone] = useState<Launched | null>(null)
  const [mine, setMine] = useState(loadLaunches)
  const preview = useMemo(() => (image ? URL.createObjectURL(image) : null), [image])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])
  const fee = useQuery({ queryKey: ['launch-fee'], queryFn: launchFee, refetchInterval: 30_000 })
  const bal = useQuery({ queryKey: ['bnb-balance', user], enabled: !!user, refetchInterval: 20_000, queryFn: () => bscClient().getBalance({ address: user! }) })
  const qbal = useQuery({ queryKey: ['quote-balance', quote, user], enabled: !!user && quote !== 'BNB', refetchInterval: 20_000, queryFn: () => bscClient().readContract({ address: QUOTES[quote], abi: erc20Abi, functionName: 'balanceOf', args: [user!] }) })

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((v) => ({ ...v, [k]: e.target.value }))
  const buy = (() => { try { return parseEther(f.buy || '0') } catch { return 0n } })()
  const native = quote === 'BNB'
  const total = fee.data != null ? fee.data + (native ? buy : 0n) : undefined
  const shortQuote = !native && buy > 0n && qbal.data != null && qbal.data < buy
  const short = (bal.data != null && total != null && bal.data < total) || shortQuote
  const linkError = (v: string) => (v && !isUrl(v) ? tr('Use a full link, starting with https://', '请输入以 https:// 开头的完整链接') : null)
  const imageError = image && image.size > 4 * 1024 * 1024 ? tr('Use an image under 4 MB.', '请使用小于 4 MB 的图片。') : null
  const ready = f.name.trim() && f.symbol.trim() && image && !imageError && !(stock && pairs.data?.[stock.key] === false) && ![f.website, f.x, f.telegram].some(linkError) && !short
  const busy = step !== null

  const go = async () => {
    if (!w.account || !w.walletClient) return w.openWalletMenu()
    if (!image) return
    setError(''); setDone(null); setStep('address')
    try {
      const r = await launch({ walletClient: w.walletClient, account: w.account, switchChain: w.switchChain, onPhase: () => {} }, { ...f, image, buy, quote, company: (stock ? marketOf(stock.ticker)?.ticker : company) || undefined }, setStep)
      setDone(r)
      setF({ name: '', symbol: '', description: '', website: '', x: '', telegram: '', buy: '' }); setImage(null); setCompany('')
    } catch (e) { setError(errText(e)) } finally { setStep(null); setMine(loadLaunches()) }
  }
  const input = { ...box, height: 46 }

  return (
    <Page>
      <PageHero
        title={<T en="Launch a token on BNB Chain" zh="在 BNB Chain 发行代币" />}
        lead={<T en="Pair it with a Chinese stock such as Alibaba or Tencent. One transaction, trading at once on Flap’s bonding curve. Every launch comes with a certificate signed with post-quantum cryptography." zh="可与阿里巴巴、腾讯等中国股票配对。一笔交易，立即在 Flap 联合曲线上交易。每次发行都附带抗量子密码签名的证书。" />}
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1.35fr) minmax(0,1fr)' }, gap: 2.5, alignItems: 'start' }}>
        <Panel sx={{ p: { xs: 2.5, md: 3 } }}>
          <Box component="fieldset" disabled={busy} sx={{ border: 0, p: 0, m: 0, minWidth: 0, display: 'grid', gap: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, fontSize: 13 }}><Box component="span" sx={{ fontWeight: 600 }}><T en="Pair with a Chinese stock" zh="与中国股票配对" /></Box><Box component="span" sx={{ color: t.color.textLabel, textAlign: 'right' }}><T en="Your token trades against it" zh="您的代币以它计价交易" /></Box></Box>
              <Box role="radiogroup" aria-label={tr('Pair with', '交易对')} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0,1fr))' }, gap: 1 }}>
                {STOCKS.map((s) => {
                  const off = pairs.data?.[s.key] === false, p = prices.data?.[s.key]
                  return (
                    <Box key={s.key} component="button" type="button" role="radio" aria-checked={quote === s.key} disabled={off} onClick={() => pick(s.key)} sx={{ ...option(quote === s.key), gap: 1.25, px: 1.5, height: 60, opacity: off ? 0.45 : 1 }}>
                      <Avatar src={s.logo} alt="" sx={{ width: 32, height: 32, background: '#fff', border: `1px solid ${t.color.border}` }}>{s.name[0]}</Avatar>
                      <Box component="span" sx={{ minWidth: 0, flex: 1, display: 'grid' }}><Box component="span" sx={{ fontSize: 14, fontWeight: 600 }}>{tr(s.name, s.zh)}</Box><Box component="span" sx={{ fontSize: 12, color: t.color.textLabel }}>{s.key} · {s.issuer}</Box></Box>
                      <Box component="span" sx={{ fontSize: 13, fontVariantNumeric: 'tabular-nums', color: t.color.textMuted }}>{off ? tr('Off on Flap', 'Flap 未开放') : p ? `$${p.toFixed(2)}` : ''}</Box>
                    </Box>
                  )
                })}
                <Box sx={{ gridColumn: '1 / -1', mt: 0.5, fontSize: 13, color: t.color.textLabel }}><T en="Or with BNB or dollars" zh="或与 BNB、美元稳定币配对" /></Box>
                <Box sx={{ gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
                  {(['BNB', 'USDT', 'USDC'] as const).map((k) => (
                    <Box key={k} component="button" type="button" role="radio" aria-checked={quote === k} onClick={() => pick(k)} sx={{ ...option(quote === k), justifyContent: 'center', gap: 1, height: 46, fontSize: 15, fontWeight: 600 }}>
                      <Box component="img" src={`/logos/tokens/${k.toLowerCase()}.png`} alt="" sx={{ width: 20, height: 20, borderRadius: '50%' }} />{k}
                    </Box>
                  ))}
                </Box>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
              <Box component="label" sx={{ width: 88, height: 88, flexShrink: 0, borderRadius: '16px', background: t.color.tile, border: `1px dashed ${t.color.borderStrong}`, display: 'grid', placeItems: 'center', cursor: 'pointer', overflow: 'hidden', position: 'relative', fontSize: 13, color: t.color.textMuted, '&:focus-within': { outline: `2px solid ${t.color.accent}` } }}>
                {preview ? <Box component="img" src={preview} alt={tr('Token image', '代币图片')} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <T en="Image" zh="图片" />}
                <Box component="input" type="file" accept="image/png,image/jpeg,image/webp,image/gif" aria-label={tr('Token image', '代币图片')} onChange={(e: React.ChangeEvent<HTMLInputElement>) => { const x = e.target.files?.[0]; if (x) setImage(x) }} sx={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} />
              </Box>
              <Typography sx={{ fontSize: 13, color: imageError ? t.color.red : t.color.textMuted }}>{imageError ?? <T en="Square PNG, JPG, WebP or GIF, up to 4 MB. It is stored publicly on IPFS." zh="方形 PNG、JPG、WebP 或 GIF，最大 4 MB，将公开存储在 IPFS。" />}</Typography>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1.6fr 1fr' }, gap: 2 }}>
              <Field label={<T en="Name" zh="名称" />}><InputBase value={f.name} onChange={set('name')} inputProps={{ maxLength: 32 }} sx={input} /></Field>
              <Field label={<T en="Ticker" zh="代码" />}><InputBase value={f.symbol} onChange={(e) => setF((v) => ({ ...v, symbol: e.target.value.replace(/\s/g, '').toUpperCase() }))} inputProps={{ maxLength: 12 }} sx={input} /></Field>
            </Box>
            <Field label={<T en="Description" zh="简介" />} hint={<T en="Optional" zh="选填" />}><InputBase multiline minRows={3} value={f.description} onChange={set('description')} inputProps={{ maxLength: 500 }} sx={{ ...box, py: 1.25 }} /></Field>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0,1fr))' }, gap: 2 }}>
              <Field label={<T en="Website" zh="网站" />} hint={<T en="Optional" zh="选填" />} error={linkError(f.website)}><InputBase value={f.website} onChange={set('website')} placeholder="https://" sx={input} /></Field>
              <Field label="X" hint={<T en="Optional" zh="选填" />} error={linkError(f.x)}><InputBase value={f.x} onChange={set('x')} placeholder="https://x.com/" sx={input} /></Field>
              <Field label="Telegram" hint={<T en="Optional" zh="选填" />} error={linkError(f.telegram)}><InputBase value={f.telegram} onChange={set('telegram')} placeholder="https://t.me/" sx={input} /></Field>
            </Box>
            {!stock && <Field label={<T en="Link a company" zh="关联公司" />} hint={<T en="Optional" zh="选填" />}>
              <Select value={company} onChange={(e) => setCompany(e.target.value)} displayEmpty inputProps={{ 'aria-label': tr('Link a company', '关联公司') }}
                renderValue={(v) => { const m = marketOf(v); return m ? <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Avatar src={m.logo} alt="" sx={{ width: 22, height: 22, background: '#fff' }} />{tr(m.name, m.zh)} <Box component="span" sx={{ color: t.color.textLabel }}>{m.ticker}</Box></Box> : <Box component="span" sx={{ color: t.color.textLabel }}><T en="None" zh="不关联" /></Box> }}
                MenuProps={{ slotProps: { paper: { sx: { maxHeight: 420 } } } }}
                sx={{ ...input, px: 0, '& .MuiOutlinedInput-notchedOutline': { border: 'none' }, '& .MuiSelect-select': { display: 'flex', alignItems: 'center', px: 1.75 } }}>
                <MenuItem value=""><T en="None" zh="不关联" /></MenuItem>
                {(['cn'] as const).flatMap((r) => [
                  <ListSubheader key={r}>{tr('Chinese companies', '中国公司')}</ListSubheader>,
                  ...PERP_MARKETS.filter((m) => m.region === r).map((m) => <MenuItem key={m.ticker} value={m.ticker} sx={{ gap: 1.25 }}><Avatar src={m.logo} alt="" sx={{ width: 22, height: 22, background: '#fff' }} />{tr(m.name, m.zh)}<Box component="span" sx={{ ml: 'auto', pl: 2, fontSize: 12, color: t.color.textLabel }}>{m.ticker}</Box></MenuItem>),
                ])}
              </Select>
            </Field>}
            {!stock && company && <Typography sx={{ mt: -1, fontSize: 12, color: t.color.textLabel }}><T en="Your token page will show this company’s chart and a button to buy its share token. This is a link only: the trading pair is the one chosen above." zh="您的代币页面将显示该公司的图表和购买其股票代币的按钮。这只是关联，交易对以上方所选为准。" /></Typography>}
            <Field label={<T en={`Your first buy, in ${quote}`} zh={`首次买入（${quote}）`} />} hint={<T en="Optional" zh="选填" />}><InputBase value={f.buy} onChange={(e) => /^\d*\.?\d{0,6}$/.test(e.target.value) && set('buy')(e)} placeholder="0.00" inputProps={{ inputMode: 'decimal' }} sx={input} /></Field>
            {stock && <Typography sx={{ mt: -1, fontSize: 12, color: t.color.textLabel }}><T en={`You need ${stock.key} only for this first buy; launching itself costs just gas.`} zh={`仅首次买入需要 ${stock.key}；发行本身只需网络费。`} /> <Box component={Link} to={`/swap?to=${stock.key}`} target="_blank" sx={{ color: t.color.text }}><T en={`Get ${stock.key} with USDT`} zh={`用 USDT 获取 ${stock.key}`} /></Box></Typography>}
            <Box sx={{ display: 'grid', gap: 0.75, fontSize: 14, '& > div': { display: 'flex', justifyContent: 'space-between', gap: 2 }, fontVariantNumeric: 'tabular-nums' }}>
              <div><Box component="span" sx={{ color: t.color.textMuted }}><T en="Network fee, about" zh="网络费（约）" /></Box><span>{fee.data != null ? `${bnb(fee.data)} BNB` : '-'}</span></div>
              <div><Box component="span" sx={{ color: t.color.textMuted }}><T en="Buy and sell tax" zh="买卖税" /></Box><span>0%</span></div>
              <div><Box component="span" sx={{ color: t.color.textMuted }}><T en="Xenetra fee" zh="先拓费用" /></Box><span><T en="None" zh="无" /></span></div>
              <div><Box component="span" sx={{ fontWeight: 600 }}><T en="You pay, about" zh="合计（约）" /></Box><Box component="span" sx={{ fontWeight: 600 }}>{total != null ? `${bnb(total)} BNB${!native && buy > 0n ? ` + ${bnb(buy)} ${quote}` : ''}` : '-'}</Box></div>
            </Box>
            {shortQuote && <Typography role="alert" sx={{ fontSize: 13, color: t.color.red }}><T en={`Your wallet has ${bnb(qbal.data!)} ${quote}, not enough for the first buy.`} zh={`钱包中有 ${bnb(qbal.data!)} ${quote}，不足以首次买入。`} /></Typography>}
            {short && !shortQuote && <Typography role="alert" sx={{ fontSize: 13, color: t.color.red }}><T en={`Your wallet has ${bnb(bal.data!)} BNB, which does not cover this.`} zh={`钱包中有 ${bnb(bal.data!)} BNB，不足以支付。`} /></Typography>}
            <Button disabled={busy || (!!user && !ready)} onClick={go} sx={{ ...Bt, width: '100%', height: 50 } as object}>{busy ? <T en={STEP[step][0]} zh={STEP[step][1]} /> : user ? <T en="Launch token" zh="发行代币" /> : <T en="Connect wallet" zh="连接钱包" />}</Button>
            {error && <Typography role="alert" sx={{ fontSize: 14, color: t.color.red, overflowWrap: 'anywhere' }}>{error}</Typography>}
          </Box>
          {done && <Box role="status" sx={{ mt: 2 }}><Typography sx={{ fontSize: 15, color: t.color.up, mb: 1 }}><T en="Your token is live on Flap. Keep the certificate: only this browser has a copy." zh="您的代币已在 Flap 上线。请保存证书：只有本浏览器有副本。" /></Typography><Receipt l={done} /></Box>}
        </Panel>

        <Box sx={{ display: 'grid', gap: 2.5, minWidth: 0 }}>
          <Panel sx={{ p: { xs: 2.5, md: 3 }, display: 'grid', gap: 1.25 }}>
            <Typography component="h2" sx={{ fontSize: 18, fontWeight: 500 }}><T en="What the certificate proves" zh="证书证明什么" /></Typography>
            <Typography sx={{ fontSize: 14, color: t.color.textSoft }}><T en="At launch, your browser makes an ML-DSA-65 key (NIST FIPS 204) and signs the token’s address, name, creator and terms. The key’s hash is written into the token’s own metadata, so a copycat cannot produce a matching certificate." zh="发行时，浏览器会生成 ML-DSA-65 密钥（NIST FIPS 204），并对代币地址、名称、创建者和条款签名。密钥哈希写入代币元数据，仿冒者无法生成匹配的证书。" /></Typography>
            <Typography sx={{ fontSize: 14, color: t.color.textMuted }}><T en="It does not make the token quantum-proof. Transfers and trading use BNB Chain’s standard cryptography." zh="它不会让代币本身具备抗量子能力。转账和交易仍使用 BNB Chain 的标准密码学。" /></Typography>
          </Panel>
          {!!mine.length && <Panel sx={{ p: { xs: 2.5, md: 3 }, pb: 1, scrollMarginTop: 80 }}><span id="mine" /><Typography component="h2" sx={{ fontSize: 18, fontWeight: 500, mb: 1.5 }}><T en="Launched from this browser" zh="本浏览器发行的代币" /></Typography>{mine.map((l) => <Receipt key={l.token} l={l} />)}</Panel>}
          <Verify />
        </Box>
      </Box>
      <Typography sx={{ mt: 3, fontSize: 13, color: t.color.textMuted, maxWidth: 760 }}><T en="Tokens are created by Flap’s contract and are not reviewed or endorsed by Xenetra. Most new tokens lose their value. Stock tokens are issued by bStocks and Ondo, are not shares held in your name and are not offered to US persons or everywhere. A pair does not mean the company is involved. Do not use names or logos you have no right to." zh="代币由 Flap 合约创建，先拓不作审核或背书。大多数新代币会失去价值。股票代币由 bStocks 与 Ondo 发行，并非您名下的股票，且不向美国人士及部分地区提供。配对不代表该公司参与。请勿使用您无权使用的名称或标志。" /></Typography>
    </Page>
  )
}
