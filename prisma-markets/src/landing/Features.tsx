import { BlueField } from '../components/BlueField'
import { useState, type ReactNode } from 'react'
import { Avatar, Box, Button, Collapse, Typography } from '@mui/material'
import { Link, useNavigate } from 'react-router-dom'
import { BRAND, ease, fonts, nt, t, z } from '../theme/tokens'
import { Bt, In, Lt, Vg, fH, tn } from '../theme/styles'
import { Reveal, Stagger, StaggerItem } from '../components/motion'
import { ArrowRightIcon, ArrowUpRightIcon, BarsIcon, BuildingIcon, CheckIcon, CloseIcon, LayersIcon, LockIcon, MinusIcon, PlusIcon, SwapIcon, UsersIcon } from '../components/icons'
import { Chip, Container, CountUp, Pill, SectionHead, Tag } from '../components/ui'
import { T } from '../lib/i18n'
import { MarkIcon, Wordmark } from '../components/Logo'
import { WalletVault } from './WalletVault'
import { useTokenLogo, BNB, ISSUER_INFO, ISSUER_LOGOS, chainLogo, toolLogo, useAssets, useChains, useTokens, useTools, type Token } from '../lib/api'
import { resolveImg } from '../lib/img'
import { pub } from '../lib/base'
import { DOC_SECTIONS } from '../data/docs'
import { actions } from '../store'

const line = `1px solid ${t.color.borderPanel}`

function goSwap(tab: 'swap' | 'private' = 'swap') {
  actions.setWelcomeScreenClosed(true)
  actions.setSwapTab(tab)
  window.scrollTo({ top: 0 })
}

// ---------- live widgets (data from the bundled API snapshots and LI.FI) ----------

function WChip({ children, active }: { children: ReactNode; active?: boolean }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1.25, py: 0.5, borderRadius: '8px', fontFamily: fonts.mono, fontSize: 12, letterSpacing: '-0.02em', color: active ? z.primaryText : z.textSecondary, background: active ? z.primaryBg : nt[60], whiteSpace: 'nowrap' }}>
      {children}
    </Box>
  )
}



const TRADE_TABS = [
  { key: 'Stocks', category: 'Stocks', note: 'Chinese companies, ranked by market cap' },
  { key: 'ETFs', category: 'ETFs and Index Funds', note: 'The iShares China Large-Cap ETF' },
  { key: 'Commodities', category: 'Commodities', note: 'Gold, silver, oil, copper and metals, ranked by market cap' },
  { key: 'Stablecoins', category: '', note: 'Dollar stablecoins on BNB Chain' },
] as const

function TradableNow() {
  const [tab, setTab] = useState<(typeof TRADE_TABS)[number]['key']>('Stocks')
  const { data } = useTokens([BNB])
  const { data: assets } = useAssets()
  const logoOf = useTokenLogo()
  const pick = (chain: number, symbols: string[]) => symbols.map((s) => data?.tokens[chain]?.find((tk) => tk.symbol === s)).filter(Boolean) as Token[]
  const current = TRADE_TABS.find((x) => x.key === tab)!
  const inCat = (assets?.assets ?? []).filter((a) => a.category === current.category).sort((a, b) => b.marketCap - a.marketCap)
  const items = current.category
    ? inCat.slice(0, 8).map((a) => ({ id: a.ticker, logo: resolveImg(a.logo), label: a.ticker, sub: a.name, price: a.price }))
    : pick(BNB, ['USDT', 'USDC', 'BNB', 'FDUSD']).map((tk) => ({ id: `${tk.chainId}-${tk.address}`, logo: logoOf(tk), label: tk.symbol, sub: tk.name, price: undefined as number | undefined }))
  return (
    <Box sx={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box>
        <Typography sx={{ ...t.type.body, color: t.color.text }}>Tradable right now</Typography>
        <Typography sx={{ ...t.type.small, color: t.color.textMuted }}>{current.note}</Typography>
      </Box>
      <Box role="tablist" sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        {TRADE_TABS.map((x) => (
          <Box key={x.key} component="button" type="button" role="tab" aria-selected={tab === x.key} onClick={() => setTab(x.key)} sx={{ border: 0, p: 0, background: 'none', cursor: 'pointer', borderRadius: '8px', '&:focus-visible': { outline: `2px solid ${BRAND}`, outlineOffset: 2 } }}>
            <WChip active={tab === x.key}>{x.key}</WChip>
          </Box>
        ))}
      </Box>
      <Stagger key={tab} stagger={0.04} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
        {items.map((it) => (
          <StaggerItem key={it.id} y={8}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, borderRadius: '10px', background: nt[60], minWidth: 0 }}>
              <Avatar src={it.logo} alt="" sx={{ width: 28, height: 28, background: z.surface2, fontSize: 12 }}>{it.label[0]}</Avatar>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography noWrap sx={{ fontSize: 14, fontWeight: 500, letterSpacing: '-0.03em', color: t.color.text }}>{it.label}</Typography>
                <Typography noWrap sx={{ fontSize: 11, color: t.color.textMuted }}>{it.sub}</Typography>
              </Box>
              {it.price != null && <Typography sx={{ fontFamily: fonts.mono, fontSize: 12, color: z.textSecondary }}>${it.price.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}</Typography>}
            </Box>
          </StaggerItem>
        ))}
      </Stagger>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center', pt: 2, borderTop: line }}>
        {current.category ? (
          <Link to={`/assets?category=${encodeURIComponent(current.category)}`} style={{ textDecoration: 'none' }}>
            <WChip active>View all {inCat.length || '-'} {current.key === 'ETFs' ? 'ETFs' : current.key.toLowerCase()}</WChip>
          </Link>
        ) : (
          <WChip>{data?.tokens[BNB]?.length ?? '-'} tokens on BNB Chain</WChip>
        )}
      </Box>
    </Box>
  )
}

function RouteCompare() {
  const { data } = useTools()
  const all = [...(data?.bridges ?? []), ...(data?.exchanges ?? [])]
  const find = (key: string, name: string) => all.find((x) => x.key === key) ?? { key, name, logoURI: undefined }
  const rows = [
    { tool: find('across', 'Across'), sub: 'Bridge', highlight: false },
    { tool: find('relaydepository', 'Relay'), sub: 'Intent solver', highlight: true },
    { tool: find('kyberswap', 'KyberSwap'), sub: 'DEX aggregator', highlight: false },
  ]
  return (
    <Box sx={{ width: '100%', display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 1fr) auto' }, alignItems: 'center', gap: { xs: 1.5, sm: 3 } }}>
      <Stagger style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {rows.map(({ tool, sub, highlight }) => (
          <StaggerItem key={tool.key} x={-20} y={0}>
            <Box sx={{ ...fH, ml: highlight ? { sm: 3 } : 0, background: highlight ? z.primaryBg : nt[35], transition: `transform .25s ${ease}`, '&:hover': { transform: 'translateX(4px)' } }}>
              <Avatar src={toolLogo(tool as { key: string; logoURI: string })} alt="" sx={{ width: 36, height: 36, borderRadius: '10px', background: highlight ? 'rgba(0,0,0,.08)' : z.surface2, color: z.text }}>
                {tool.name[0]}
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: 14, fontWeight: 500, color: highlight ? z.primaryText : z.text }}>
                  {tool.name}
                </Typography>
                <Typography noWrap sx={{ fontSize: 14, color: highlight ? 'rgba(0,0,0,.6)' : z.textMuted }}>
                  {sub}
                </Typography>
              </Box>
            </Box>
          </StaggerItem>
        ))}
      </Stagger>
      <Reveal delay={0.35} y={12}>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'row', sm: 'column' }, gap: 1, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <WChip>Compared live</WChip>
          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1.5, py: 0.75, borderRadius: '8px', background: z.accent, color: z.primaryText, fontSize: 14, fontWeight: 500 }}>
            <CheckIcon size={14} /> Best Return
          </Box>
          <WChip>Fastest</WChip>
        </Box>
      </Reveal>
    </Box>
  )
}

const GRID_CHAINS = [BNB, 1, 8453, 42161, 10, 137, 43114, 999, 59144, 324, 534352, 5000]

function ChainGrid() {
  const { data } = useChains()
  const mainnet = (data ?? []).filter((c) => c.mainnet && c.chainType === 'EVM')
  const shown = GRID_CHAINS.map((id) => mainnet.find((c) => c.id === id)).filter(Boolean)
  return (
    <Box sx={{ width: '100%' }}>
      <Stagger stagger={0.04}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(4, 1fr)', sm: 'repeat(6, 1fr)' }, gap: 1.25 }}>
          {shown.map((c) => (
            <StaggerItem key={c!.id} y={12}>
              <Box title={c!.name} sx={{ aspectRatio: '1', display: 'grid', placeItems: 'center', borderRadius: '12px', border: `1px solid ${c!.id === BNB ? 'rgba(176,123,87,.5)' : 'transparent'}`, background: nt[35], transition: `transform .25s ${ease}, background .25s ${ease}`, '&:hover': { transform: 'translateY(-2px)', background: nt[60] } }}>
                <Avatar src={chainLogo(c!)} alt={c!.name} sx={{ width: { xs: 28, sm: 32 }, height: { xs: 28, sm: 32 }, background: 'transparent' }} />
              </Box>
            </StaggerItem>
          ))}
        </Box>
      </Stagger>
      <Typography sx={{ mt: 2.5, ...t.type.caption, color: z.textMuted }}>Bring funds to BNB Chain from {mainnet.length || '-'} chains</Typography>
      <Box sx={{ mt: 1.25, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <WChip>Everything lands on BNB Chain</WChip>
      </Box>
    </Box>
  )
}

function StepRow({ label, sub, icon, highlight, muted }: { label: string; sub?: string; icon: ReactNode; highlight?: boolean; muted?: boolean }) {
  return (
    <Box sx={{ ...fH, py: 1.25, opacity: muted ? 0.7 : 1 }}>
      <Box sx={{ width: 28, height: 28, flexShrink: 0, borderRadius: '8px', display: 'grid', placeItems: 'center', fontSize: 14, fontWeight: 500, background: highlight ? z.accent : nt[60], color: highlight ? z.primaryText : z.text }}>{icon}</Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography noWrap sx={{ fontSize: 14, fontWeight: 500 }}>
          {label}
        </Typography>
        {sub && (
          <Typography noWrap sx={{ fontSize: 12, color: z.textMuted }}>
            {sub}
          </Typography>
        )}
      </Box>
    </Box>
  )
}

const TRACKED = [
  { label: 'Token approval', sub: 'Only when the token needs it' },
  { label: 'Send on source chain', sub: 'One signature from your own address' },
  { label: 'Bridge and swap', sub: 'Status tracked until settled' },
  { label: 'Received on destination', sub: 'Refund status shown if a route fails' },
]

function TrackedSteps() {
  return (
    <Box sx={{ width: '100%' }}>
      <Stagger stagger={0.12} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {TRACKED.map((s, i) => (
          <StaggerItem key={s.label} x={-16} y={0}>
            <StepRow label={s.label} sub={s.sub} icon={<CheckIcon size={15} />} highlight={i === TRACKED.length - 1} />
          </StaggerItem>
        ))}
      </Stagger>
    </Box>
  )
}

// ---------- sections ----------

const cover = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' } as const

// Sentira "About" block: image card with the headline number, text card with three live stats.
function MarketsSection() {
  const navigate = useNavigate()
  const { data: assets } = useAssets()
  const { data: chains } = useChains()
  const { data: tools } = useTools()
  const assetCount = assets?.assets.length ?? 0
  const mainnet = (chains ?? []).filter((c) => c.mainnet && c.chainType === 'EVM').length
  const routes = (tools?.bridges.length ?? 0) + (tools?.exchanges.length ?? 0)
  const issuers = new Set((assets?.assets ?? []).flatMap((a) => a.issuers)).size || '-'
  const rows = [
    { label: <T en="Chains you can bring funds from" zh="可转入资金的链" />, key: 'chains', value: mainnet ? `${mainnet}` : '-' },
    { label: <T en="Bridges and DEXs" zh="跨链桥与 DEX" />, key: 'routes', value: routes ? `${routes}` : '-' },
    { label: <T en="Issuers side by side" zh="并列比较的发行方" />, key: 'issuers', value: `${issuers}` },
  ]
  return (
    <Container>
      <SectionHead
        id="markets"
        label={<T en="Markets" zh="行情" />}
        title={
          <T
            en={<>Every issuer. One chain.<br />Best price.</>}
            zh={<>所有发行方，一条链。<br />最优价格。</>}
          />
        }
        action={
          <Button onClick={() => navigate('/assets')} sx={Bt}>
            <T en="Explore Assets" zh="浏览资产" />
          </Button>
        }
      />
      <Box sx={{ display: 'grid', gap: '16px', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '2fr 1fr' } }}>
        <Box>
          <Box className="force-dark" sx={{ position: 'relative', overflow: 'hidden', isolation: 'isolate', background: '#060606', borderRadius: t.radius.card, minHeight: { xs: 340, md: 400 }, p: { xs: 2.5, md: 3 }, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
            <Box component="img" src={pub('/wallstreet.webp')} alt="" loading="lazy" sx={{ ...cover, filter: 'grayscale(1) brightness(1.55) contrast(1.1)' }} />
            {/* Always in the brand brown on black, in both schemes: the card has its own black ground and is isolated,
                so the blend never reaches the page behind it and the fade-in does not change its colour. */}
            <Box aria-hidden sx={{ position: 'absolute', inset: 0, background: t.color.accentGrad, mixBlendMode: 'color' }} />
            <Box aria-hidden sx={{ position: 'absolute', inset: 0, background: 'rgba(112,69,45,.22)', mixBlendMode: 'screen' }} />
            <Box aria-hidden sx={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,6,6,0) 45%, rgba(6,6,6,.55) 75%, rgba(6,6,6,.88) 100%)' }} />
            <Box sx={{ position: 'relative' }}>
              <Typography sx={{ ...t.type.stat, color: t.color.text }}>{assetCount ? <CountUp value={`${assetCount}+`} /> : '-'}</Typography>
              <Typography sx={{ ...t.type.body, color: t.color.text, mt: 1.5 }}><T en="Tokenized assets" zh="代币化资产" /></Typography>
              <Typography sx={{ ...t.type.small, color: t.color.textMuted, mt: 0.5, maxWidth: 520 }}><T en="Chinese stocks, the China ETF and commodities from every issuer, on BNB Chain." zh="BNB Chain 上来自所有发行方的中国股票、中国 ETF 和大宗商品。" /></Typography>
            </Box>
          </Box>
        </Box>
        <Reveal delay={0.1} y={20} style={{ height: '100%' }}>
          <Box sx={{ background: t.color.raised, borderRadius: t.radius.card, p: { xs: 3, md: 3.25 }, minHeight: { md: 400 }, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 4 }}>
            <Typography sx={{ ...t.type.body, color: t.color.textSoft }}><T en="Tokenized Chinese stocks, gold, oil and any other token, priced across every DEX, bridge and solver, and the best return comes first." zh="代币化的中国股票、黄金、原油及任何其他代币，在所有 DEX、跨链桥和求解器之间比价，最优回报排在最前。" /></Typography>
            <Box>
              {rows.map((r) => (
                <Box key={r.key} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, py: 2, borderTop: line }}>
                  <Typography sx={{ ...t.type.lead, color: t.color.text }}>{r.label}</Typography>
                  <Typography sx={{ ...t.type.lead, color: t.color.textLabel, whiteSpace: 'nowrap' }}>{r.value === '-' ? '-' : <CountUp value={r.value} />}</Typography>
                </Box>
              ))}
            </Box>
          </Box>
        </Reveal>
      </Box>
    </Container>
  )
}

const SERVICES = [
  { n: '01', title: 'Trade', icon: BarsIcon, tags: ['Chinese stocks', 'China ETF', 'Commodities', 'Stablecoins'], body: 'Tokenized Chinese stocks like Alibaba and PDD, gold, silver and oil, from every issuer, next to stablecoins.', cta: 'Explore Assets', to: '/assets', widget: <TradableNow /> },
  { n: '02', title: 'Route', icon: SwapIcon, tags: ['DEXs', 'Bridges', 'Solvers'], body: 'Every trade is priced across DEXs, bridges and solvers, and the best return comes first.', cta: 'Swap and Bridge', widget: <RouteCompare /> },
  { n: '03', title: 'Bridge in', icon: LayersIcon, tags: ['Ethereum', 'Base', 'Arbitrum', 'More'], body: 'Already holding funds on Ethereum, Base or Arbitrum? Bring them to BNB Chain in one step, without learning a new bridge.', cta: 'Swap and Bridge', widget: <ChainGrid /> },
  { n: '04', title: 'Track', icon: CheckIcon, tags: ['Approval', 'Send', 'Settle', 'Refunds'], body: `${BRAND.name} follows every transfer from approval to arrival and shows you if anything needs attention.`, cta: 'Swap and Bridge', widget: <TrackedSteps /> },
]

// Sentira "Services" accordion, each row opening onto a live widget.
function ServicesSection() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(0)
  return (
    <Box>
      <Container>
        <SectionHead id="trade" center label={<T en="Trade" zh="交易" />} title={<T en="Every stock on BNB Chain, best price on every trade." zh="BNB Chain 上的每一只股票，每一笔交易都是最优价格。" />} />
      </Container>
      <Box sx={{ borderBottom: line }}>
        {SERVICES.map((s, i) => {
          const on = open === i
          const Icon = s.icon
          return (
            <Box key={s.n} sx={{ borderTop: line, background: on ? 'rgba(var(--ink),.015)' : 'transparent', transition: `background ${t.motion.base}` }}>
              <Container>
                <Box component="button" type="button" aria-expanded={on} onClick={() => setOpen(on ? -1 : i)} sx={{ all: 'unset', boxSizing: 'border-box', cursor: 'pointer', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 3, pt: { xs: 3, md: 4 }, pb: on ? 3 : { xs: 3, md: 4 } }}>
                  <Box sx={{ minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                      <Box sx={{ display: 'flex', color: t.color.text, mt: { xs: 0.5, md: 1 } }}>
                        <Icon size={34} strokeWidth={1.6} />
                      </Box>
                      <Typography component="h3" sx={{ ...t.type.h3, color: t.color.text }}>
                        {s.title}
                      </Typography>
                      <Typography component="span" sx={{ ...t.type.body, color: t.color.textLabel, mt: 0.5 }}>
                        {s.n}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 2.5 }}>
                      {s.tags.map((tag) => (
                        <Chip key={tag}>{tag}</Chip>
                      ))}
                    </Box>
                  </Box>
                  <Box sx={{ width: 44, height: 44, flexShrink: 0, borderRadius: '50%', display: 'grid', placeItems: 'center', background: t.color.chip, color: t.color.text, transition: `transform ${t.motion.base}, background ${t.motion.base}`, transform: on ? 'rotate(45deg)' : 'none' }}>
                    <PlusIcon size={20} />
                  </Box>
                </Box>
                <Collapse in={on} timeout={360} unmountOnExit>
                  <Box sx={{ display: 'grid', gap: { xs: 3, md: 4 }, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.9fr) minmax(0, 1fr)' }, alignItems: 'end', pb: { xs: 4, md: 5 } }}>
                    <Box sx={{ ...In, p: { xs: 2.5, sm: 3.5 }, minHeight: { md: 350 }, display: 'flex', alignItems: 'center' }}>{s.widget}</Box>
                    <Box sx={{ maxWidth: 380 }}>
                      <Typography sx={{ ...t.type.body, color: t.color.textMuted }}>{s.body}</Typography>
                      <Button fullWidth onClick={() => (s.to ? navigate(s.to) : goSwap())} sx={{ ...tn, mt: 3 }}>
                        {s.cta}
                      </Button>
                    </Box>
                  </Box>
                </Collapse>
              </Container>
            </Box>
          )
        })}
      </Box>
    </Box>
  )
}

// The sky palette as a pixel mosaic: blue, warm white and brown, drawn once per card as an SVG of squares.
const SKY_STOPS: [number, number, number][] = [[63, 130, 196], [120, 170, 214], [196, 218, 236], [243, 233, 224], [201, 168, 143], [138, 87, 57], [112, 69, 45]]
function skyAt(v: number) {
  const x = Math.max(0, Math.min(0.999, v)) * (SKY_STOPS.length - 1)
  const i = Math.floor(x)
  const f = x - i
  const [a, b] = [SKY_STOPS[i], SKY_STOPS[i + 1]]
  return `rgb(${a.map((c, k) => Math.round(c + (b[k] - c) * f)).join(',')})`
}
function mosaic(seed: number, angle: number) {
  const cols = 22
  const rows = 16
  let r = seed * 9301 + 49297
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280)
  const [ca, sa] = [Math.cos(angle), Math.sin(angle)]
  let rects = ''
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const u = x / (cols - 1) - 0.5
      const w = y / (rows - 1) - 0.5
      const v = 0.5 + (u * ca + w * sa) * 0.95 + Math.sin(x * 0.7 + seed) * 0.05 + (rnd() - 0.5) * 0.12
      rects += `<rect x='${x}' y='${y}' width='1.02' height='1.02' fill='${skyAt(v)}'/>`
    }
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${cols} ${rows}' preserveAspectRatio='none' shape-rendering='crispEdges'>${rects}</svg>`)}")`
}

type Row = { k: string; v: ReactNode; hi?: 'warm' | 'cool' }
const STEPS: { title: ReactNode; tag: ReactNode; body: ReactNode; foot: ReactNode; win: string; badge: string; note: [ReactNode, ReactNode]; seed: number; angle: number }[] = [
  {
    title: <T en="Connect and pick" zh="连接并选择" />, tag: <T en="Any wallet" zh="任意钱包" />, foot: <T en="Connect" zh="连接" />,
    body: <T en="Connect a wallet and pick a tokenized Chinese stock, the China ETF or a commodity on BNB Chain." zh="连接钱包，在 BNB Chain 上选择代币化的中国股票、中国 ETF 或大宗商品。" />,
    win: 'wallet.connect', badge: 'BSC', seed: 3, angle: 0.5,
    note: [<T en="Nothing to sign yet" zh="此时无需签名" />, <T en="Connecting only reads your address. Nothing moves until you confirm a swap." zh="连接只读取你的地址。在你确认兑换之前，资产不会有任何变动。" />],
  },
  {
    title: <T en="Compare and swap" zh="比较并兑换" />, tag: <T en="One signature" zh="一次签名" />, foot: <T en="Swap" zh="兑换" />,
    body: <T en="Every route is priced live across DEXs, bridges and solvers. The best return comes first." zh="每条路径都在 DEX、跨链桥和求解器之间实时报价，最优回报排在最前。" />,
    win: 'route USDT → BABA', badge: 'LIVE', seed: 11, angle: 2.2,
    note: [<T en="Preview first, then sign" zh="先预览，再签名" />, <T en="Price, slippage and fees are shown before you confirm." zh="确认前会显示价格、滑点和费用。" />],
  },
  {
    title: <T en="Track and hold" zh="跟踪并持有" />, tag: <T en="Non-custodial" zh="非托管" />, foot: <T en="Hold" zh="持有" />,
    body: <T en="Tracked until it lands. Then add it to an index or a basket, from your own address." zh="全程跟踪直到到账。之后可从你自己的地址加入指数或组合。" />,
    win: 'order.status', badge: 'BSC', seed: 29, angle: 4.1,
    note: [<T en="Your keys, your assets" zh="你的私钥，你的资产" />, <T en="Tokens land at your own address. Every step can be checked on BscScan." zh="代币直接到达你自己的地址，每一步都可在 BscScan 上查看。" />],
  },
]

function Terminal({ title, badge, rows, note }: { title: string; badge: string; rows: Row[]; note: [ReactNode, ReactNode] }) {
  const hi = { warm: 'rgba(176,123,87,.22)', cool: 'rgba(79,141,203,.24)' }
  return (
    <Box sx={{ position: 'absolute', left: { xs: 18, md: 24 }, top: { xs: 22, md: 26 }, right: -1, bottom: -1, borderRadius: '10px 0 0 0', background: 'rgba(14,16,20,.92)', backdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,.1)', borderRight: 0, borderBottom: 0, boxShadow: '0 20px 50px rgba(10,20,40,.35)', color: '#E8E8EA', overflow: 'hidden', fontFamily: fonts.code, fontSize: 12.5 }}>
      <Box className="notranslate" translate="no" sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.75, py: 1.25, borderBottom: '1px solid rgba(255,255,255,.08)' }}>
        <Box component="span" sx={{ color: '#9DC0E0' }}>◇</Box>
        <Box component="span" sx={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</Box>
        <Box component="span" sx={{ fontSize: 10.5, px: 0.75, py: 0.25, borderRadius: '4px', color: '#F3E9E0', background: 'rgba(176,123,87,.35)' }}>{badge}</Box>
      </Box>
      <Box className="notranslate" translate="no" sx={{ py: 1 }}>
        {rows.map((r, i) => (
          <Box key={i} sx={{ display: 'grid', gridTemplateColumns: '22px 64px 1fr', alignItems: 'center', px: 1.75, py: 0.4, background: r.hi ? hi[r.hi] : 'transparent' }}>
            <Box component="span" sx={{ color: 'rgba(255,255,255,.3)' }}>{i + 1}</Box>
            <Box component="span" sx={{ color: '#9DC0E0' }}>{r.k}</Box>
            <Box component="span" sx={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.v}</Box>
          </Box>
        ))}
      </Box>
      <Box sx={{ mx: 1.75, mt: 0.5, p: 1.5, borderRadius: '6px', background: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,255,255,.08)', fontFamily: fonts.sans }}>
        <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: '#FFFFFF' }}>{note[0]}</Typography>
        <Typography sx={{ fontSize: 12, lineHeight: 1.5, color: 'rgba(255,255,255,.7)', mt: 0.5 }}>{note[1]}</Typography>
      </Box>
    </Box>
  )
}

function ProcessSection() {
  const assets = useAssets().data?.assets ?? []
  const px = (k: string) => {
    const p = assets.find((a) => a.ticker === k)?.price
    return p ? `≈$${p >= 1000 ? p.toLocaleString('en-US', { maximumFractionDigits: 0 }) : p.toFixed(2)}` : ''
  }
  const dim = (x: ReactNode) => <Box component="span" sx={{ color: 'rgba(255,255,255,.45)' }}>{x}</Box>
  const tan = (x: ReactNode) => <Box component="span" sx={{ color: '#FFFFFF', fontWeight: 600 }}>{x}</Box>
  const rows: Row[][] = [
    [
      { k: 'wallet', v: <>MetaMask {dim('·')} Trust Wallet</> },
      { k: 'network', v: <>BNB Chain {dim('(56)')}</> },
      { k: 'pick', v: <>{tan('BABA')} Alibaba {dim(px('BABA'))}</>, hi: 'warm' },
      { k: 'pick', v: <>{tan('XAUT')} Gold {dim(px('XAUT'))}</> },
    ],
    [
      { k: 'from', v: <>USDT {dim('· BNB Chain')}</> },
      { k: 'to', v: <>{tan('BABA')} {dim(px('BABA'))}</> },
      { k: 'route', v: <>PancakeSwap {dim('· best')}</>, hi: 'cool' },
      { k: 'route', v: <>LI.FI {dim('· compared')}</> },
    ],
    [
      { k: '✓', v: <>signed {dim('in your wallet')}</> },
      { k: '✓', v: <>sent {dim('to BNB Chain')}</> },
      { k: '✓', v: <>confirmed {dim('on BscScan')}</> },
      { k: '→', v: <>{tan('BABA')} at your address</>, hi: 'warm' },
    ],
  ]
  return (
    <Container>
      <SectionHead id="how-it-works" center label={<T en="How it works" zh="如何运作" />} title={<T en="Getting the best price without the guesswork." zh="无需猜测，自动拿到最优价格。" />} />
      <Box sx={{ display: 'grid', gap: '16px', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(3, minmax(0, 1fr))' } }}>
        {STEPS.map((s, i) => (
          <Reveal key={i} delay={i * 0.08} y={20}>
            <Box sx={{ background: t.color.panel, border: `1px solid ${t.color.borderPanel}`, borderRadius: t.radius.card, p: '10px', display: 'flex', flexDirection: 'column', height: '100%', boxSizing: 'border-box', transition: 'transform .3s, box-shadow .3s', '&:hover': { transform: 'translateY(-3px)', boxShadow: '0 18px 40px rgba(20,30,50,.1)' } }}>
              <Box sx={{ px: 1, pt: 0.75, pb: 1.75 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
                  <Typography component="h3" sx={{ ...t.type.cardTitle, color: t.color.text }}>{s.title}</Typography>
                  <Tag>{s.tag}</Tag>
                </Box>
                <Typography sx={{ ...t.type.body, fontSize: 14, color: t.color.textMuted, mt: 0.75 }}>{s.body}</Typography>
              </Box>
              <Box sx={{ position: 'relative', overflow: 'hidden', borderRadius: '8px', height: { xs: 270, md: 290 }, mt: 'auto', backgroundImage: mosaic(s.seed, s.angle), backgroundSize: '100% 100%' }}>
                <Terminal title={s.win} badge={s.badge} rows={rows[i]} note={s.note} />
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 1, pt: 1.5, pb: 0.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <MarkIcon size={16} />
                  <Typography className="notranslate" translate="no" sx={{ fontSize: 12, fontWeight: 600, letterSpacing: '.06em', color: t.color.text }}>{String(i + 1).padStart(2, '0')}</Typography>
                </Box>
                <Typography sx={{ fontSize: 12.5, color: t.color.textMuted }}>{s.foot}</Typography>
              </Box>
            </Box>
          </Reveal>
        ))}
      </Box>
    </Container>
  )
}


// Sentira "Case studies": sticky, stacking full-width cards, one per basket.

const WITH = [
  { icon: <SwapIcon size={18} />, text: 'Best price across every DEX and bridge' },
  { icon: <BuildingIcon size={18} />, text: 'Every issuer side by side' },
  { icon: <LayersIcon size={18} />, text: 'All on BNB Chain' },
  { icon: <CheckIcon size={18} />, text: 'Tracked until it lands' },
  { icon: <LockIcon size={18} />, text: 'Non-custodial: your keys, your assets' },
]
const WITHOUT = ['One DEX, one price', 'One issuer at a time', 'Assets scattered over many chains', 'Transfers you have to babysit', 'Custody risk on every trade']

const SAFE: { h: string; p: string; to?: string }[] = [
  { h: 'Post-quantum signed data', p: 'Every price, pool and chart we serve is signed with ML-DSA-65, NIST’s post-quantum signature standard, and checked in your browser before you see it.', to: '/quantum' },
  { h: 'A private channel to our server', p: 'Anything personal, like the wallets you follow or a gift claim, is sealed in your browser with ML-KEM-768 and X25519 before it leaves, so a recording of it today cannot be read later.' },
  { h: 'Encrypted on your device', p: 'Private settings are stored with AES-256-GCM under a key your browser creates and can never export.' },
  { h: 'Non-custodial, you sign everything', p: `${BRAND.name} never holds your funds or keys. Each trade is shown in full before your own wallet asks you to approve it.` },
]

function SecuritySection() {
  return (
    <Container>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 0.8fr)' }, alignItems: 'center', columnGap: { md: 10 }, pt: t.layout.sectionTop }}>
        <Box>
          <SectionHead label={<T en="Post-quantum security" zh="后量子安全" />} title={<T en="Your keys never leave your wallet." zh="你的私钥永远不会离开你的钱包。" />} sx={{ pt: 0 }} />
          <Stagger stagger={0.08} style={{ display: 'grid', gap: 28 }}>
            {SAFE.map((s) => (
              <StaggerItem key={s.h} y={12}>
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <Box sx={{ width: 36, height: 36, flexShrink: 0, borderRadius: '10px', display: 'grid', placeItems: 'center', border: `1px solid ${t.color.border}`, color: t.color.text }}>
                    <LockIcon size={16} />
                  </Box>
                  <Box>
                    <Typography sx={{ ...t.type.lead, color: t.color.text, m: 0 }}>{s.h}</Typography>
                    <Typography sx={{ ...t.type.body, color: t.color.textMuted, mt: 0.75 }}>{s.p}</Typography>
                    {s.to && (
                      <Box component={Link} to={s.to} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, mt: 1, ...t.type.small, color: t.color.text }}>
                        How it works <ArrowRightIcon size={12} />
                      </Box>
                    )}
                  </Box>
                </Box>
              </StaggerItem>
            ))}
          </Stagger>
        </Box>
        <Reveal y={20}>
          <Box sx={{ mt: { xs: 6, md: 0 } }}>
            <WalletVault />
          </Box>
        </Reveal>
      </Box>
    </Container>
  )
}

function WhySection() {
  return (
    <Container>
      <SectionHead id="why" center label={<T en={`Why ${BRAND.name}`} zh={`为什么选择 ${BRAND.name}`} />} title={<T en="This is what makes it actually different." zh="这就是我们真正不同的地方。" />} />
      <Reveal y={20}>
        <Box sx={{ position: 'relative', maxWidth: 910, mx: 'auto', background: t.color.chip, borderRadius: '18px', p: '5px', display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' }, gap: '5px' }}>
          <Box className="force-dark" sx={{ position: 'relative', overflow: 'hidden', borderRadius: t.radius.card, p: { xs: 3, md: 3.5 }, minHeight: { md: 370 }, display: 'flex', flexDirection: 'column', gap: { xs: 4, md: 9 } }}>
            <BlueField lineX={['86%']} lineY={['82%']} />
            <Typography sx={{ ...t.type.h4, color: t.color.text, position: 'relative' }}>With {BRAND.name}</Typography>
            <Stagger stagger={0.08} style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 16 }}>
              {WITH.map((w) => (
                <StaggerItem key={w.text} x={-12} y={0}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, color: t.color.text }}>
                    <Box sx={{ display: 'flex', flexShrink: 0 }}>{w.icon}</Box>
                    <Typography sx={{ ...t.type.lead, color: t.color.text }}>{w.text}</Typography>
                  </Box>
                </StaggerItem>
              ))}
            </Stagger>
          </Box>
          <Box sx={{ p: { xs: 3, md: 3.5 }, display: 'flex', flexDirection: 'column', gap: { xs: 4, md: 9 } }}>
            <Typography sx={{ ...t.type.h4, color: t.color.text }}>Without {BRAND.name}</Typography>
            <Stagger stagger={0.08} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {WITHOUT.map((w) => (
                <StaggerItem key={w} x={12} y={0}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, color: t.color.textMuted }}>
                    <Box sx={{ display: 'flex', flexShrink: 0 }}>
                      <CloseIcon size={18} />
                    </Box>
                    <Typography sx={{ ...t.type.lead, color: t.color.textMuted }}>{w}</Typography>
                  </Box>
                </StaggerItem>
              ))}
            </Stagger>
          </Box>
          <Box aria-hidden sx={{ position: 'absolute', left: '50%', top: { xs: '50%', md: 'calc(50% - 12px)' }, transform: 'translate(-50%, -50%)', px: '14px', pt: '5px', pb: '4px', borderRadius: '11px', background: t.color.accentGrad, color: '#FFFFFF', ...t.type.lead, fontSize: 18 }}>
            VS
          </Box>
        </Box>
      </Reveal>
    </Container>
  )
}

// Sentira "Team" carousel, one card per issuer.
function IssuersSection() {
  const { data: assets } = useAssets()
  const count = (name: string) => (assets?.assets ?? []).filter((a) => a.issuers?.includes(name)).length
  // Only the issuers with tokens on BNB Chain, the one with the most assets first.
  const names = Object.keys(ISSUER_INFO).filter((n) => !assets || count(n) > 0).sort((a, b) => count(b) - count(a))
  return (
    <Box>
      <Container>
        <SectionHead
          id="issuers"
          label={<T en="Issuers" zh="发行方" />}
          title={<T en="The issuers behind every asset." zh="每一个资产背后的发行方。" />}
          action={<Button component={Link} to="/issuers" sx={Bt}><T en="All issuers" zh="全部发行方" /></Button>}
        />
      <Box sx={{ display: { xs: 'flex', lg: 'grid' }, gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 2, overflowX: { xs: 'auto', lg: 'visible' }, scrollSnapType: 'x mandatory', mx: { xs: `-${t.layout.gutter.xs}`, sm: `-${t.layout.gutter.sm}`, lg: 0 }, px: { xs: t.layout.gutter.xs, sm: t.layout.gutter.sm, lg: 0 }, pb: { xs: 1, lg: 0 }, scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
        {names.map((name, i) => {
          const info = ISSUER_INFO[name]
          const n = count(name)
          return (
            <Box key={name} sx={{ ...In, background: t.color.raised, borderRadius: '12px', width: { xs: 260, lg: 'auto' }, minWidth: 0, flexShrink: 0, scrollSnapAlign: 'start', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <Box className="force-dark" sx={{ position: 'relative', height: 180, display: 'grid', placeItems: 'center' }}>
                <Box component="img" src={pub('/design/gradient.webp')} alt="" loading="lazy" sx={{ ...cover, opacity: 0.55, filter: `hue-rotate(${i * 30}deg)` }} />
                <Typography sx={{ ...t.type.overline, position: 'absolute', left: 18, top: 16, color: t.color.text }}>
                  {String(i + 1).padStart(2, '0')} / {String(names.length).padStart(2, '0')}
                </Typography>
                <Avatar src={ISSUER_LOGOS[name]} alt={name} sx={{ position: 'relative', width: 76, height: 76, borderRadius: '20px', background: t.color.page, fontSize: 28, boxShadow: '0 12px 30px rgba(0,0,0,.4)' }}>
                  {name[0]}
                </Avatar>
              </Box>
              <Box sx={{ p: 2.25, display: 'flex', flexDirection: 'column', gap: 1, flex: 1 }}>
                <Typography noWrap sx={{ ...t.type.overline, color: t.color.textMuted }}>{info.by}</Typography>
                <Typography component="h3" sx={{ ...t.type.cardTitle, color: t.color.text }}>
                  {name}
                </Typography>
                <Typography sx={{ ...t.type.small, color: t.color.textMuted, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{info.about}</Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 'auto', pt: 1.5 }}>
                  <Box component="a" href={info.url} target="_blank" rel="noopener noreferrer" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, ...t.type.caption, fontSize: 13, color: t.color.text, textDecoration: 'none', '&:hover': { color: t.color.text } }}>
                    <ArrowUpRightIcon size={13} /> Website
                  </Box>
                  <Box component={Link} to="/issuers" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, ...t.type.caption, fontSize: 13, color: t.color.text, textDecoration: 'none', '&:hover': { color: t.color.text } }}>
                    <UsersIcon size={13} /> {n ? `${n} asset${n === 1 ? '' : 's'}` : 'Assets'}
                  </Box>
                </Box>
              </Box>
            </Box>
          )
        })}
      </Box>
      </Container>
    </Box>
  )
}

const FAQ_ITEMS = (() => {
  const section = DOC_SECTIONS.find((s) => s.id === 'faq')
  const block = section?.blocks.find((b) => b.kind === 'faq')
  return block && block.kind === 'faq' ? block.items : []
})()

function FaqItem({ q, a, open, onToggle }: { q: string; a: string; open: boolean; onToggle: () => void }) {
  return (
    <Box sx={{ background: t.color.chip, borderRadius: t.radius.panel, px: 3, py: 2.75 }}>
      <Box component="button" type="button" aria-expanded={open} onClick={onToggle} sx={{ all: 'unset', boxSizing: 'border-box', cursor: 'pointer', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, color: t.color.text, '&:focus-visible': { outline: `1px solid ${t.color.borderButtonHover}`, outlineOffset: 6, borderRadius: '4px' } }}>
        <Typography component="span" sx={{ ...t.type.lead, color: t.color.text }}>
          {q}
        </Typography>
        <Box sx={{ display: 'flex', flexShrink: 0, color: t.color.text }}>{open ? <MinusIcon size={20} /> : <PlusIcon size={20} />}</Box>
      </Box>
      <Collapse in={open} timeout={260}>
        <Typography sx={{ ...t.type.body, color: t.color.textMuted, pt: 2, maxWidth: 560 }}>{a}</Typography>
      </Collapse>
    </Box>
  )
}

function FaqSection() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <Container>
      <SectionHead id="faq" center label={<T en="FAQ" zh="常见问题" />} title={<T en="Answers to what you're wondering about." zh="你想知道的，都在这里。" />} />
      <Box sx={{ maxWidth: 700, mx: 'auto', display: 'grid', gap: 2 }}>
        {FAQ_ITEMS.map((f, i) => (
          <Reveal key={f.q} delay={Math.min(i, 5) * 0.04} y={14}>
            <FaqItem q={f.q} a={f.a} open={open === i} onToggle={() => setOpen(open === i ? null : i)} />
          </Reveal>
        ))}
        <Reveal y={16}>
          <Box className="force-dark" sx={{ position: 'relative', overflow: 'hidden', borderRadius: t.radius.panel, px: 3.25, py: 4 }}>
            <BlueField lineX={['70%', '78%']} lineY={[]} />
            <Box sx={{ position: 'relative' }}>
              <Typography component="h3" sx={{ ...t.type.h4, fontSize: 26, color: t.color.text }}>
                Still have a question?
              </Typography>
              <Typography sx={{ ...t.type.small, color: t.color.textSoft, mt: 1, maxWidth: 300 }}>The docs cover routing, fees, baskets, pools and safety in detail.</Typography>
              <Button component={Link} to="/docs" fullWidth sx={{ ...tn, mt: 4 }}>
                Read the docs
              </Button>
            </Box>
          </Box>
        </Reveal>
      </Box>
    </Container>
  )
}

function NextSection() {
  const navigate = useNavigate()
  const go = (path: string) => { navigate(path); window.scrollTo({ top: 0 }) }
  return (
    <Container sx={{ pt: t.layout.sectionTop }}>
      <Reveal y={16}>
        <Box sx={{ ...In, position: 'relative', overflow: 'hidden', p: { xs: 3, md: 6 }, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.2fr 1fr' }, gap: { xs: 4, md: 6 }, alignItems: 'center' }}>
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Pill>Agent</Pill>
              <Box sx={{ ...Vg, ml: 0, background: 'rgba(176,123,87,.16)', color: t.color.text }}>New</Box>
            </Box>
            <Typography component="h2" sx={{ ...t.type.h2, color: t.color.text, mt: 3 }}>
              Say it. Approve it.
            </Typography>
            <Typography sx={{ ...t.type.lead, color: t.color.textMuted, mt: 2, maxWidth: 520 }}>
              Ask for a limit order, a weekly buy or a whole vault in plain words. The agent reads the market and your wallet and drafts the action as a card. Nothing happens until you approve it and your wallet confirms. Bring your own Anthropic or OpenAI key; it stays in your browser.
            </Typography>
            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mt: 4 }}>
              <Button onClick={() => go('/agent')} sx={{ ...Bt }}>
                Open the agent
              </Button>
              <Button onClick={() => go('/vaults')} sx={{ ...Lt, backdropFilter: 'none' }}>
                Vaults
              </Button>
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gap: 1.25 }}>
            <Box sx={{ justifySelf: 'end', maxWidth: '85%', px: 2, py: 1.25, borderRadius: '16px 16px 4px 16px', background: t.color.accentGrad, color: '#FFFFFF', fontSize: 14, fontWeight: 500 }}>Buy $250 of BABA if it drops 5%</Box>
            {['Pricing BABA', 'Drafting buy order on BABA'].map((l) => (
              <Typography key={l} sx={{ fontSize: 12, color: t.color.textLabel, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', background: t.color.mark }} /> {l}
              </Typography>
            ))}
            <Box sx={{ p: 2, borderRadius: t.radius.card, background: t.color.tile, border: '1px solid rgba(176,123,87,.35)' }}>
              <Typography sx={{ fontSize: 11, color: t.color.textLabel, letterSpacing: '.04em', textTransform: 'uppercase' }}>Order · needs your approval</Typography>
              <Typography sx={{ fontSize: 16, fontWeight: 500, mt: 0.5 }}>Limit buy: $250 below $106</Typography>
              <Typography sx={{ fontSize: 12, color: t.color.textMuted, mt: 0.5 }}>BABA on BNB Chain · paid in USDT · until cancelled · now $111.57</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 1.5 }}>
                <Box sx={{ ...Vg, ml: 0, background: 'rgba(176,123,87,.16)', color: t.color.text }}>Approved</Box>
                <Typography sx={{ fontSize: 12, color: t.color.textMuted }}>Saved to Orders. The fill is confirmed in your wallet.</Typography>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 0.5, pt: 0.5, fontSize: 13, color: t.color.textMuted }}>
              <span>Proposes. Never places.</span>
              <Box component="span" sx={{ color: t.color.text, fontWeight: 500 }}>You sign every trade</Box>
            </Box>
          </Box>
        </Box>
      </Reveal>
    </Container>
  )
}

function CtaSection() {
  const navigate = useNavigate()
  return (
    <Box sx={{ position: 'relative', overflow: 'hidden', pt: t.layout.sectionTop, mt: { xs: 4, md: 6 } }}>
      <Container sx={{ position: 'relative', zIndex: 1, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Reveal y={16}>
          <Wordmark size={22} />
        </Reveal>
        <Reveal delay={0.06} y={20}>
          <Typography component="h2" sx={{ ...t.type.h2, color: t.color.text, mt: 3, maxWidth: 640 }}>
            Every asset. BNB Chain. One order.
          </Typography>
        </Reveal>
        <Reveal delay={0.12} y={12}>
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', justifyContent: 'center', mt: 4 }}>
            <Button onClick={() => navigate('/assets')} sx={Bt}>
              Explore Assets
            </Button>
            <Button onClick={() => goSwap()} sx={Lt}>
              Swap and Bridge
              <Box component="span" className="btn-arrow" sx={{ display: 'grid', placeItems: 'center', width: 18, height: 18, borderRadius: '50%', background: t.color.text, color: t.color.page }}>
                <ArrowRightIcon size={11} strokeWidth={2.5} />
              </Box>
            </Button>
          </Box>
        </Reveal>
      </Container>
    </Box>
  )
}

export function Features() {
  return (
    <Box component="section">
      <MarketsSection />
      <ServicesSection />
      <ProcessSection />
      <SecuritySection />
      <WhySection />
      <IssuersSection />
      <FaqSection />
      <NextSection />
      <CtaSection />
    </Box>
  )
}

export { Pill }
