// A launched token's own page: its contract address, a live chart, links, and its post-quantum certificate.
import { useEffect, useState, type ReactNode } from 'react'
import { Avatar, Box, Button, Typography } from '@mui/material'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getAddress, isAddress, parseAbi, type Address } from 'viem'
import { gutter, t } from '../theme/tokens'
import { Bt, Lt } from '../theme/styles'
import { T, tr } from '../lib/i18n'
import { bscClient } from '../lib/bsc'
import { COMPANY_TAG, GATEWAYS, PAIR_TAG, PQ_TAG, flapUrl, loadLaunches } from '../lib/launchpad'
import { marketOf } from '../lib/aster'
import { SPOT } from '../lib/spot'
import { stockOf } from '../lib/stocks'
import { ChartPanel } from '../components/ChartPanel'
import { SwapDialog } from '../components/SwapDialog'
import { BRAND_LINE } from '../components/Header'

type Meta = { description?: string; image?: string; website?: string; twitter?: string; telegram?: string }
const read = parseAbi(['function name() view returns (string)', 'function symbol() view returns (string)', 'function metaURI() view returns (string)'])
const ipfs = (x?: string) => (!x ? undefined : /^https:\/\//.test(x) ? x : /^(ipfs:\/\/)?[a-z0-9]{46,100}$/i.test(x) ? GATEWAYS[0] + x.replace(/^ipfs:\/\//, '') : undefined)
// Links in token metadata are written by whoever launched it: only plain web links are shown.
const safe = (u?: string) => { try { const x = new URL(u ?? ''); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : undefined } catch { return undefined } }
const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }

async function loadToken(token: Address) {
  const c = bscClient()
  const [name, symbol, metaURI] = await Promise.all((['name', 'symbol', 'metaURI'] as const).map((functionName) => c.readContract({ address: token, abi: read, functionName })))
  let meta: Meta = {}
  const cid = metaURI.replace(/^ipfs:\/\//, '').split('/').pop() ?? ''
  // Older Flap tokens store a short id rather than an IPFS hash; those have no metadata to read here.
  if (/^[a-z0-9]{46,100}$/i.test(cid)) for (const g of GATEWAYS) {
    try {
      const r = await fetch(g + cid, { signal: AbortSignal.timeout(8000) })
      if (r.ok) { meta = (await r.json()) as Meta; break }
    } catch { /* next gateway */ }
  }
  return { name, symbol, meta }
}

// The launch key's hash, as the launchpad writes it into the token's description.
// Also the pair and linked company, which it writes just above the key.
function launchKey(description?: string) {
  const i = description?.indexOf(PQ_TAG) ?? -1
  if (!description || i < 0) return { key: undefined, about: description?.trim() }
  const key = description.slice(i + PQ_TAG.length).match(/^[0-9a-f]{64}/)?.[0]
  let about = description.slice(0, i).trim()
  const tag = (name: string) => { const m = about.match(new RegExp(`(?:^|\\n)${name} ([A-Za-z0-9]{1,12})\\s*$`, 'm')); if (m) about = about.replace(m[0], '').trim(); return m?.[1] }
  const company = tag(COMPANY_TAG), pair = tag(PAIR_TAG)
  return { key, about, company: marketOf(company) ? company : undefined, pair: pair === 'USDT' || pair === 'USDC' || stockOf(pair) ? pair : undefined }
}

function Pill({ href, children }: { href: string; children: ReactNode }) {
  return <Box component="a" href={href} target="_blank" rel="noopener noreferrer" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, height: 38, px: 2, borderRadius: '999px', border: `1px solid ${t.color.border}`, color: t.color.text, textDecoration: 'none', fontSize: 14, fontWeight: 500, '&:hover': { background: t.color.hover } }}>{children} ↗</Box>
}

export default function TokenPage() {
  const { address } = useParams()
  const [copied, setCopied] = useState(false)
  const [buying, setBuying] = useState(false)
  const ok = !!address && isAddress(address)
  const token = ok ? getAddress(address) : undefined
  const q = useQuery({ queryKey: ['token', token], enabled: ok, queryFn: () => loadToken(token!), staleTime: 60_000, retry: 1 })
  const sym = q.data?.symbol
  useEffect(() => { if (sym) document.title = `$${sym} · Xenetra 先拓` }, [sym])
  if (!ok) return <Navigate to="/launch" replace />
  const mine = loadLaunches().find((l) => l.token.toLowerCase() === token!.toLowerCase())
  const m = q.data?.meta
  const { key, about, company, pair } = launchKey(m?.description)
  const stock = stockOf(pair)
  const cm = marketOf(company), share = cm && SPOT.find((s) => s.m.ticker === cm.ticker)
  const copy = () => { void navigator.clipboard.writeText(token!); setCopied(true); setTimeout(() => setCopied(false), 1500) }
  const download = () => {
    if (!mine) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...mine.cert, transaction: mine.hash }, null, 2)], { type: 'application/json' }))
    a.download = `${mine.cert.terms.symbol.replace(/[^\w-]/g, '') || 'token'}-launch-certificate.json`
    a.click()
  }
  const label = { fontSize: 14, fontWeight: 600, mb: 1.25 }
  return (
    <Box sx={{ maxWidth: 880, mx: 'auto', px: gutter, pt: { xs: 4, md: 8 } }}>
      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, height: 32, px: 1.25, borderRadius: '8px', background: t.color.tile, fontSize: 14, fontWeight: 500 }}>
        {m?.image && <Box component="img" src={ipfs(m.image)} alt="" sx={{ width: 18, height: 18, borderRadius: '4px', objectFit: 'cover' }} />}<T en="Token · Flap" zh="代币 · Flap" />
      </Box>
      <Typography component="h1" sx={{ mt: 2.5, fontSize: { xs: 52, md: 76 }, fontWeight: 600, letterSpacing: '-0.045em', lineHeight: 1, overflowWrap: 'anywhere' }}>{q.data ? `$${q.data.symbol}` : q.isError ? tr('Not a Flap token', '不是 Flap 代币') : '…'}</Typography>
      <Box aria-hidden sx={{ mt: 2, width: 120, height: 3, borderRadius: 2, background: BRAND_LINE }} />
      <Typography sx={{ mt: 3, fontSize: 18, lineHeight: 1.6, color: t.color.textSoft, maxWidth: 620, whiteSpace: 'pre-line' }}>
        {q.data ? <>{q.data.name}{about ? ` · ${about}` : ''}</> : q.isError ? <T en="This address could not be read as a Flap token on BNB Chain." zh="无法在 BNB Chain 上将此地址读取为 Flap 代币。" /> : <T en="Reading BNB Chain…" zh="正在读取 BNB Chain…" />}
      </Typography>

      <Box sx={{ mt: 5 }}>
        <Typography sx={label}><T en="Contract address (CA)" zh="合约地址（CA）" /></Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 0.75, pl: 2, borderRadius: '12px', border: `1px solid ${t.color.border}`, background: t.color.panel }}>
          <Box component="code" sx={{ ...mono, flex: 1, fontSize: { xs: 13, md: 16 }, overflowWrap: 'anywhere', py: 1 }}>{token}</Box>
          <Button onClick={copy} sx={{ ...Lt, height: 38, px: 2, fontSize: 14, flexShrink: 0 } as object}>{copied ? <T en="Copied" zh="已复制" /> : <T en="Copy" zh="复制" />}</Button>
        </Box>
        <Typography sx={{ mt: 1, fontSize: 13, color: t.color.textLabel }}>BNB Chain · Chain ID 56{q.data && <> · {tr('Pair', '交易对')} {pair ?? 'BNB'}</>}</Typography>
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.25, mt: 3 }}>
        <Pill href={flapUrl(token!)}><T en="Buy on Flap" zh="在 Flap 购买" /></Pill>
        <Pill href={`https://bscscan.com/token/${token}`}>BscScan</Pill>
        {safe(m?.website) && <Pill href={safe(m?.website)!}><T en="Website" zh="网站" /></Pill>}
        {safe(m?.twitter) && <Pill href={safe(m?.twitter)!}>X</Pill>}
        {safe(m?.telegram) && <Pill href={safe(m?.telegram)!}>Telegram</Pill>}
      </Box>

      {stock && (
        <Box sx={{ mt: 4, p: { xs: 2, md: 2.5 }, borderRadius: '14px', border: `1px solid ${t.color.border}`, background: t.color.panel, display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
          <Avatar src={stock.logo} alt="" sx={{ width: 36, height: 36, background: '#fff', border: `1px solid ${t.color.border}` }}>{stock.name[0]}</Avatar>
          <Box sx={{ flex: 1, minWidth: 180 }}>
            <Typography sx={{ fontSize: 17, fontWeight: 600 }}><T en={`Trades against ${stock.name} stock`} zh={`与${stock.zh}股票代币配对交易`} /></Typography>
            <Typography sx={{ fontSize: 13, color: t.color.textMuted }}><T en={`Priced in ${stock.key}, a ${stock.issuer} token. The pair does not mean the company is involved.`} zh={`以 ${stock.key}（${stock.issuer} 代币）计价。配对并不代表该公司参与其中。`} /></Typography>
          </Box>
          <Button component={Link} to={`/swap?to=${stock.key}`} sx={{ ...Bt, height: 40, px: 2.25, fontSize: 14 } as object}><T en={`Get ${stock.key}`} zh={`获取 ${stock.key}`} /></Button>
        </Box>
      )}

      {cm && (
        <Box sx={{ mt: 6, p: { xs: 2, md: 2.5 }, borderRadius: '14px', border: `1px solid ${t.color.border}`, background: t.color.panel }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap', mb: 2 }}>
            <Avatar src={cm.logo} alt="" sx={{ width: 36, height: 36, background: '#fff', border: `1px solid ${t.color.border}` }}>{cm.ticker[0]}</Avatar>
            <Box sx={{ flex: 1, minWidth: 160 }}>
              <Typography sx={{ fontSize: 12, color: t.color.textLabel }}><T en="Linked company" zh="关联公司" /> · {cm.region === 'cn' ? tr('China', '中国') : tr('United States', '美国')}</Typography>
              <Typography sx={{ fontSize: 17, fontWeight: 600 }}>{tr(cm.name, cm.zh)} <Box component="span" sx={{ fontWeight: 400, color: t.color.textMuted }}>{cm.ticker}</Box></Typography>
            </Box>
            {share && !stock && <Button onClick={() => setBuying(true)} sx={{ ...Bt, height: 40, px: 2.25, fontSize: 14 } as object}><T en={`Buy ${share.symbol}`} zh={`买入 ${share.symbol}`} /></Button>}
          </Box>
          <ChartPanel m={cm} height={{ xs: 260, md: 340 }} />
          <Typography sx={{ mt: 1.5, fontSize: 12, color: t.color.textLabel }}><T en="Chosen by the token’s creator and written into its metadata. It does not mean the company is involved with this token." zh="由代币创建者选择并写入元数据，并不代表该公司与此代币有任何关系。" /></Typography>
          {buying && share && <SwapDialog s={share} side="buy" onClose={() => setBuying(false)} />}
        </Box>
      )}

      <Box sx={{ mt: 6 }}>
        <Typography sx={label}><T en="Chart" zh="图表" /></Typography>
        <Box sx={{ position: 'relative', height: { xs: 420, md: 520 }, borderRadius: '14px', overflow: 'hidden', border: `1px solid ${t.color.border}`, background: t.color.panel }}>
          <Typography sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 14, color: t.color.textMuted, p: 3, textAlign: 'center' }}><T en="The chart appears once the first trades are indexed." zh="首批交易被收录后将显示图表。" /></Typography>
          <Box component="iframe" title={tr('Price chart', '价格图表')} loading="lazy" src={`https://dexscreener.com/bsc/${token}?embed=1&loadChartSettings=0&trades=0&tabs=0&info=0&chartLeftToolbar=0&chartTheme=light&theme=light&chartStyle=1&chartType=usd&interval=15`} sx={{ position: 'relative', width: '100%', height: '100%', border: 0 }} />
        </Box>
        <Typography sx={{ mt: 1, fontSize: 12, color: t.color.textLabel }}><T en="Chart by DEX Screener. While the token is on Flap’s bonding curve, Flap’s own page has the most complete chart." zh="图表来自 DEX Screener。代币仍在 Flap 联合曲线阶段时，Flap 自己的页面图表最完整。" /></Typography>
      </Box>

      <Box sx={{ mt: 6, p: { xs: 2.5, md: 3 }, borderRadius: '14px', background: t.color.tile }}>
        <Typography sx={label}><T en="Post-quantum certificate" zh="抗量子证书" /></Typography>
        <Typography sx={{ fontSize: 14, lineHeight: 1.7, color: t.color.textSoft }}>
          {key ? <><T en="This token’s own metadata records an ML-DSA-65 launch key:" zh="该代币的元数据记录了一把 ML-DSA-65 发行密钥：" /> <Box component="span" sx={{ ...mono, fontSize: 12 }}>{key.slice(0, 16)}…</Box> <T en="A certificate from its creator can be checked on the launch page." zh="创建者提供的证书可以在发行页面验证。" /></>
            : q.data ? <T en="This token’s metadata records no post-quantum launch key." zh="该代币的元数据中没有抗量子发行密钥。" /> : '…'}
        </Typography>
        {mine && <Box component="button" type="button" onClick={download} sx={{ all: 'unset', cursor: 'pointer', mt: 1.5, display: 'inline-block', fontSize: 14, fontWeight: 600, textDecoration: 'underline' }}><T en="Download your certificate" zh="下载您的证书" /></Box>}
      </Box>

      <Box sx={{ mt: 6 }}>
        <Typography sx={label}><T en="Before you buy" zh="购买前请注意" /></Typography>
        <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 1, fontSize: 15, color: t.color.textSoft }}>
          <li><T en="Check the address character by character. Copies with similar names appear after every launch." zh="逐字核对地址。每次发行后都会出现名称相似的仿冒代币。" /></li>
          <li><T en="Tokens are created by Flap’s contract and are not reviewed or endorsed by Xenetra. Most new tokens lose their value." zh="代币由 Flap 合约创建，未经先拓审核或背书。大多数新代币会失去价值。" /></li>
        </Box>
      </Box>
    </Box>
  )
}
