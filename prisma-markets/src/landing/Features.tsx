import { BlueField } from '../components/BlueField'
import { useState, type ReactNode } from 'react'
import { Avatar, Box, Button, Collapse, Typography } from '@mui/material'
import { Link, useNavigate } from 'react-router-dom'
import { BRAND, ease, fonts, nt, t, z } from '../theme/tokens'
import { Bt, In, Lt, Vg, fH, tn } from '../theme/styles'
import { Reveal, Stagger, StaggerItem } from '../components/motion'
import { ArrowRightIcon, ArrowUpRightIcon, BarsIcon, BuildingIcon, CheckIcon, CloseIcon, GlobeIcon, LayersIcon, LockIcon, MinusIcon, PlusIcon, ShieldIcon, SwapIcon, UsersIcon, VaultIcon, WalletIcon } from '../components/icons'
import { Container, CountUp, Pill, SectionHead, Tag } from '../components/ui'
import { T } from '../lib/i18n'
import { Wordmark } from '../components/Logo'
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
              <Box title={c!.name} sx={{ aspectRatio: '1', display: 'grid', placeItems: 'center', borderRadius: '12px', border: `1px solid ${c!.id === BNB ? 'rgba(253,154,116,.5)' : 'transparent'}`, background: nt[35], transition: `transform .25s ${ease}, background .25s ${ease}`, '&:hover': { transform: 'translateY(-2px)', background: nt[60] } }}>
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
            {/* Always in the brand orange on black, in both schemes: the card has its own black ground and is isolated,
                so the blend never reaches the page behind it and the fade-in does not change its colour. */}
            <Box aria-hidden sx={{ position: 'absolute', inset: 0, background: t.color.accent, mixBlendMode: 'color' }} />
            <Box aria-hidden sx={{ position: 'absolute', inset: 0, background: 'rgba(252,120,74,.22)', mixBlendMode: 'screen' }} />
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
  { n: '01', title: { en: 'Buy', zh: '买入' }, icon: BarsIcon, tags: ['Chinese stocks', 'China ETF', 'Commodities', 'Stablecoins'], body: { en: 'Alibaba, PDD, Tencent, gold, silver and oil as tokens, from every issuer that lists them, next to the stablecoins you pay with.', zh: '阿里巴巴、拼多多、腾讯、黄金、白银和原油的代币，来自所有上架它们的发行方，旁边就是你用来付款的稳定币。' }, cta: { en: 'Open the markets', zh: '打开行情' }, to: '/assets', widget: <TradableNow /> },
  { n: '02', title: { en: 'Compare', zh: '比价' }, icon: SwapIcon, tags: ['DEXs', 'Bridges', 'Solvers'], body: { en: 'Before you sign, each order is quoted across DEXs, bridges and solvers. You see the routes ranked by what you get back.', zh: '签名之前，每笔订单都会在 DEX、跨链桥和求解器之间报价，按你实际到手的金额排序。' }, cta: { en: 'Start a swap', zh: '开始兑换' }, widget: <RouteCompare /> },
  { n: '03', title: { en: 'Bring funds', zh: '转入资金' }, icon: LayersIcon, tags: ['Ethereum', 'Base', 'Arbitrum', 'More'], body: { en: 'Money on Ethereum, Base or Arbitrum? Move it to BNB Chain and buy in the same step, no separate bridge to learn.', zh: '资金在以太坊、Base 或 Arbitrum 上？一步转到 BNB Chain 并完成买入，不用另外学跨链桥。' }, cta: { en: 'Start a swap', zh: '开始兑换' }, widget: <ChainGrid /> },
  { n: '04', title: { en: 'Follow', zh: '跟踪' }, icon: CheckIcon, tags: ['Approval', 'Send', 'Settle', 'Refunds'], body: { en: 'From the approval to the moment it lands, every transfer is followed for you, and anything that needs a hand is flagged.', zh: '从授权到到账，每一笔转账都有人替你盯着，需要处理的地方会提醒你。' }, cta: { en: 'Start a swap', zh: '开始兑换' }, widget: <TrackedSteps /> },
]

// Four steps as tabs on the left; the open one fills the panel on the right with its live widget.
function ServicesSection() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(0)
  const s = SERVICES[open]
  return (
    <Container>
      <SectionHead id="trade" label={<T en="How you trade" zh="交易方式" />} title={<T en="Four steps, one signature each." zh="四步走，步步由你签。" />} />
      <Box sx={{ display: 'grid', gap: { xs: 2, md: 3 }, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 0.9fr) minmax(0, 1.6fr)' }, alignItems: 'stretch' }}>
        <Box role="tablist" sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: '1fr' } }}>
          {SERVICES.map((x, i) => {
            const on = open === i
            const Icon = x.icon
            return (
              <Box key={x.n} component="button" type="button" role="tab" aria-selected={on} onClick={() => setOpen(i)} sx={{ all: 'unset', boxSizing: 'border-box', cursor: 'pointer', borderRadius: t.radius.card, p: { xs: 2, md: 2.5 }, background: on ? t.color.accent : t.color.raised, color: on ? '#FFF8F2' : t.color.text, transition: `background ${t.motion.base}, transform ${t.motion.base}`, '&:hover': { transform: on ? 'none' : 'translateX(4px)' }, '&:focus-visible': { outline: `2px solid ${t.color.mark}`, outlineOffset: 2 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Icon size={22} strokeWidth={1.7} />
                    <Typography component="h3" sx={{ fontFamily: fonts.serif, fontSize: { xs: 22, md: 28 }, lineHeight: 1.1 }}><T en={x.title.en} zh={x.title.zh} /></Typography>
                  </Box>
                  <Typography component="span" sx={{ fontFamily: fonts.code, fontSize: 13, opacity: 0.6 }}>{x.n}</Typography>
                </Box>
                <Box sx={{ display: { xs: 'none', md: 'flex' }, gap: 0.75, flexWrap: 'wrap', mt: 1.75 }}>
                  {x.tags.map((tag) => (
                    <Box key={tag} component="span" sx={{ fontSize: 12, fontWeight: 500, px: 1, py: 0.35, borderRadius: '6px', background: on ? 'rgba(255,248,242,.16)' : t.color.chip, color: 'inherit' }}>{tag}</Box>
                  ))}
                </Box>
              </Box>
            )
          })}
        </Box>
        <Box sx={{ ...In, borderRadius: t.radius.card, p: { xs: 2.5, md: 3.5 }, display: 'flex', flexDirection: 'column', gap: 3, minHeight: { md: 480 } }}>
          <Box key={s.n} sx={{ flex: 1, display: 'flex', alignItems: 'center', animation: 'fadeUp .4s ease both', '@keyframes fadeUp': { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } } }}>{s.widget}</Box>
          <Box sx={{ display: 'flex', gap: 3, alignItems: { md: 'flex-end' }, justifyContent: 'space-between', flexDirection: { xs: 'column', md: 'row' }, borderTop: line, pt: 2.5 }}>
            <Typography sx={{ ...t.type.body, color: t.color.textMuted, maxWidth: 460 }}><T en={s.body.en} zh={s.body.zh} /></Typography>
            <Button onClick={() => (s.to ? navigate(s.to) : goSwap())} sx={{ ...Bt, flexShrink: 0 }}><T en={s.cta.en} zh={s.cta.zh} /></Button>
          </Box>
        </Box>
      </Box>
    </Container>
  )
}

const STEPS = [
  { n: '01', title: <T en="Connect" zh="连接" />, tag: <T en="Any wallet" zh="任意钱包" />, body: <T en="Open MetaMask, Trust Wallet or any wallet on BNB Chain. No sign-up, no email." zh="打开 MetaMask、Trust Wallet 或任何 BNB Chain 钱包。无需注册，无需邮箱。" /> },
  { n: '02', title: <T en="Choose" zh="选择" />, tag: <T en="Live quotes" zh="实时报价" />, body: <T en="Pick a stock, the China ETF or a commodity. Routes are priced as you type, best first." zh="选择一只股票、中国 ETF 或一种大宗商品。边输入边报价，最优的排在最前。" /> },
  { n: '03', title: <T en="Hold" zh="持有" />, tag: <T en="Your address" zh="你的地址" />, body: <T en="The token lands in your wallet. Keep it, sell it, or put it in an index whenever you like." zh="代币直接到你的钱包。持有、卖出，或随时放进一个指数。" /> },
]

function ProcessSection() {
  return (
    <Container>
      <SectionHead id="how-it-works" center label={<T en="Getting started" zh="开始使用" />} title={<T en="From zero to holding in three moves." zh="三步，从零到持有。" />} />
      <Box sx={{ display: 'grid', gap: '16px', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(3, minmax(0, 1fr))' } }}>
        {STEPS.map((s, i) => (
          <Reveal key={s.n} delay={i * 0.08} y={20}>
            <Box sx={{ ...In, height: 250, display: 'grid', placeItems: 'center' }}>
              <Box sx={{ position: 'relative', width: 140, height: 140, borderRadius: '50%', overflow: 'hidden', display: 'grid', placeItems: 'center' }}>
                <BlueField lines={false} />
                <Typography sx={{ ...t.type.h1, position: 'relative', color: 'rgba(var(--ink),.85)', lineHeight: 1 }}>{s.n}</Typography>
              </Box>
            </Box>
            <Box sx={{ textAlign: 'center', mt: 3, px: 2 }}>
              <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25 }}>
                <Typography component="h3" sx={{ ...t.type.cardTitle, color: t.color.text }}>
                  {s.title}
                </Typography>
                <Tag>{s.tag}</Tag>
              </Box>
              <Typography sx={{ ...t.type.body, color: t.color.textMuted, mt: 1, maxWidth: 320, mx: 'auto' }}>{s.body}</Typography>
            </Box>
          </Reveal>
        ))}
      </Box>
    </Container>
  )
}


// Sentira "Case studies": sticky, stacking full-width cards, one per basket.

const WITH = [
  { key: 'a', icon: <SwapIcon size={18} />, text: <T en="Every DEX and bridge quoted for you" zh="所有 DEX 和跨链桥替你报价" /> },
  { key: 'b', icon: <BuildingIcon size={18} />, text: <T en="All issuers compared at once" zh="所有发行方一次比完" /> },
  { key: 'c', icon: <LayersIcon size={18} />, text: <T en="One chain: BNB Chain" zh="只用一条链：BNB Chain" /> },
  { key: 'd', icon: <CheckIcon size={18} />, text: <T en="Each transfer followed to the end" zh="每笔转账跟踪到底" /> },
  { key: 'e', icon: <LockIcon size={18} />, text: <T en="Your keys stay yours" zh="私钥始终属于你" /> },
]
const WITHOUT = [<T key="a" en="One venue, one price" zh="一个平台，一个价格" />, <T key="b" en="Checking issuers one by one" zh="逐个查看发行方" />, <T key="c" en="Assets spread over many chains" zh="资产分散在多条链上" />, <T key="d" en="Watching transfers yourself" zh="自己盯着转账" />, <T key="e" en="Someone else holding your funds" zh="资金由别人保管" />]

const SAFE = [
  { icon: ShieldIcon, chip: 'ML-DSA-65', h: { en: 'Signed at the source', zh: '源头签名' }, p: { en: 'Prices, pools and charts are signed on our server and checked in your browser before they appear. A number that was changed on the way never reaches your screen.', zh: '价格、资金池和图表在服务器端签名，在你的浏览器里验证后才会显示。途中被篡改的数字永远到不了你的屏幕。' }, to: '/quantum' },
  { icon: LockIcon, chip: 'ML-KEM-768 + X25519', h: { en: 'Sealed on the way', zh: '传输加密' }, p: { en: 'Anything personal, like the wallets you follow, is encrypted in your browser before it leaves, so a copy recorded today cannot be opened later.', zh: '任何私人请求，比如你关注的钱包，都会在离开浏览器前加密，今天被录下的副本以后也无法打开。' } },
  { icon: VaultIcon, chip: 'AES-256-GCM', h: { en: 'Locked on this device', zh: '本机加密' }, p: { en: 'Your private settings are kept under a key your browser creates and can never export.', zh: '你的私人设置由浏览器生成、且永远无法导出的密钥加密保存。' } },
  { icon: WalletIcon, chip: 'Non-custodial', h: { en: 'Only you can sign', zh: '只有你能签名' }, p: { en: 'We never hold your funds or keys. Each trade is shown in full first, then your own wallet asks you.', zh: '我们从不持有你的资金或私钥。每笔交易先完整展示，再由你自己的钱包请你确认。' } },
]
const FLOW = [
  { icon: BuildingIcon, en: 'Our server', zh: '我们的服务器', sub: { en: 'signs every number', zh: '为每个数字签名' } },
  { icon: GlobeIcon, en: 'Your browser', zh: '你的浏览器', sub: { en: 'checks the signature', zh: '验证签名' } },
  { icon: WalletIcon, en: 'Your wallet', zh: '你的钱包', sub: { en: 'you approve the trade', zh: '由你批准交易' } },
]

// Security: the path a price takes drawn as three steps, then the four protections as cards.
function SecuritySection() {
  return (
    <Container>
      <SectionHead center id="security" label={<T en="Security" zh="安全" />} title={<T en="Nothing reaches you unchecked." zh="不经验证，绝不展示。" />} lead={<T en="Data is post-quantum signed. Your wallet and keys stay with you." zh="数据经过后量子签名，钱包和私钥始终在你手里。" />} />
      <Reveal y={18}>
        <Box className="force-dark" sx={{ position: 'relative', overflow: 'hidden', isolation: 'isolate', borderRadius: t.radius.card, p: { xs: 2.5, md: 4 }, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr auto 1fr auto 1fr' }, alignItems: 'center', gap: { xs: 1.5, md: 2 } }}>
          <BlueField lineX={[]} lineY={['50%']} />
          {FLOW.map((f, i) => {
            const Icon = f.icon
            return [
              <Box key={f.en} sx={{ position: 'relative', textAlign: 'center', p: { xs: 2, md: 2.5 }, borderRadius: '16px', background: 'rgba(70,26,10,.45)', border: '1px solid rgba(255,240,228,.14)' }}>
                <Box sx={{ width: 56, height: 56, mx: 'auto', borderRadius: '50%', display: 'grid', placeItems: 'center', background: '#FFF8F2', color: '#FC784A' }}><Icon size={24} /></Box>
                <Typography sx={{ fontFamily: fonts.serif, fontSize: { xs: 22, md: 26 }, color: '#FFF8F2', mt: 1.5 }}><T en={f.en} zh={f.zh} /></Typography>
                <Typography sx={{ ...t.type.small, color: 'rgba(255,248,242,.7)', mt: 0.5 }}><T en={f.sub.en} zh={f.sub.zh} /></Typography>
              </Box>,
              i < FLOW.length - 1 && (
                <Box key={`${f.en}-arrow`} aria-hidden sx={{ position: 'relative', display: 'grid', placeItems: 'center', color: '#FFF8F2', transform: { xs: 'rotate(90deg)', md: 'none' } }}>
                  <ArrowRightIcon size={22} />
                </Box>
              ),
            ]
          })}
        </Box>
      </Reveal>
      <Box sx={{ display: 'grid', gap: '16px', mt: '16px', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' } }}>
        {SAFE.map((x, i) => {
          const Icon = x.icon
          return (
            <Reveal key={x.chip} delay={i * 0.06} y={16}>
              <Box sx={{ height: '100%', boxSizing: 'border-box', background: t.color.raised, borderRadius: t.radius.card, p: { xs: 2.5, md: 3 }, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                  <Box sx={{ width: 44, height: 44, borderRadius: '12px', display: 'grid', placeItems: 'center', background: t.color.accent, color: '#FFF8F2' }}><Icon size={20} /></Box>
                  <Box component="span" className="notranslate" translate="no" sx={{ fontFamily: fonts.code, fontSize: 11, px: 1, py: 0.4, borderRadius: '6px', background: t.color.markBg, color: t.color.mark }}>{x.chip}</Box>
                </Box>
                <Typography component="h3" sx={{ ...t.type.lead, color: t.color.text, mt: 1 }}><T en={x.h.en} zh={x.h.zh} /></Typography>
                <Typography sx={{ ...t.type.small, color: t.color.textMuted }}><T en={x.p.en} zh={x.p.zh} /></Typography>
                {x.to && (
                  <Box component={Link} to={x.to} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, mt: 'auto', pt: 1, ...t.type.small, color: t.color.mark, fontWeight: 600 }}>
                    <T en="How it works" zh="了解原理" /> <ArrowRightIcon size={12} />
                  </Box>
                )}
              </Box>
            </Reveal>
          )
        })}
      </Box>
    </Container>
  )
}

function WhySection() {
  return (
    <Container>
      <SectionHead id="why" center label={<T en={`Why ${BRAND.name}`} zh={`为什么选择 ${BRAND.name}`} />} title={<T en="The short version." zh="一句话说清楚。" />} />
      <Reveal y={20}>
        <Box sx={{ position: 'relative', maxWidth: 910, mx: 'auto', background: t.color.chip, borderRadius: '18px', p: '5px', display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' }, gap: '5px' }}>
          <Box className="force-dark" sx={{ position: 'relative', overflow: 'hidden', borderRadius: t.radius.card, p: { xs: 3, md: 3.5 }, minHeight: { md: 370 }, display: 'flex', flexDirection: 'column', gap: { xs: 4, md: 9 } }}>
            <BlueField lineX={['86%']} lineY={['82%']} />
            <Typography sx={{ ...t.type.h4, color: t.color.text, position: 'relative' }}>With {BRAND.name}</Typography>
            <Stagger stagger={0.08} style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 16 }}>
              {WITH.map((w) => (
                <StaggerItem key={w.key} x={-12} y={0}>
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
              {WITHOUT.map((w, i) => (
                <StaggerItem key={i} x={12} y={0}>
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
          <Box aria-hidden sx={{ position: 'absolute', left: '50%', top: { xs: '50%', md: 'calc(50% - 12px)' }, transform: 'translate(-50%, -50%)', px: '14px', pt: '5px', pb: '4px', borderRadius: '11px', background: t.color.accent, color: t.color.onAccent, ...t.type.lead, fontSize: 18 }}>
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
          title={<T en="Who issues the tokens." zh="代币由谁发行。" />}
          action={<Button component={Link} to="/issuers" sx={Bt}><T en="All issuers" zh="全部发行方" /></Button>}
        />
      <Box sx={{ display: { xs: 'flex', lg: 'grid' }, gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 2, overflowX: { xs: 'auto', lg: 'visible' }, scrollSnapType: 'x mandatory', mx: { xs: `-${t.layout.gutter.xs}`, sm: `-${t.layout.gutter.sm}`, lg: 0 }, px: { xs: t.layout.gutter.xs, sm: t.layout.gutter.sm, lg: 0 }, pb: { xs: 1, lg: 0 }, scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
        {names.map((name, i) => {
          const info = ISSUER_INFO[name]
          const n = count(name)
          return (
            <Box key={name} sx={{ ...In, background: t.color.raised, borderRadius: '12px', width: { xs: 260, lg: 'auto' }, minWidth: 0, flexShrink: 0, scrollSnapAlign: 'start', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <Box className="force-dark" sx={{ position: 'relative', height: 180, display: 'grid', placeItems: 'center' }}>
                <Box aria-hidden sx={{ ...cover, background: `linear-gradient(${135 + i * 25}deg, #FC784A 0%, #A9714F 55%, #FEDDD0 100%)` }} />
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
                  <Box component="a" href={info.url} target="_blank" rel="noopener noreferrer" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, ...t.type.caption, fontSize: 13, color: t.color.text, textDecoration: 'none', '&:hover': { color: t.color.green } }}>
                    <ArrowUpRightIcon size={13} /> Website
                  </Box>
                  <Box component={Link} to="/issuers" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, ...t.type.caption, fontSize: 13, color: t.color.text, textDecoration: 'none', '&:hover': { color: t.color.green } }}>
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
      <SectionHead id="faq" center label={<T en="Questions" zh="问答" />} title={<T en="Questions people ask first." zh="大家最先问的问题。" />} />
      <Box sx={{ maxWidth: 700, mx: 'auto', display: 'grid', gap: 2 }}>
        {FAQ_ITEMS.map((f, i) => (
          <Reveal key={f.q} delay={Math.min(i, 5) * 0.04} y={14}>
            <FaqItem q={f.q} a={f.a} open={open === i} onToggle={() => setOpen(open === i ? null : i)} />
          </Reveal>
        ))}
        <Reveal y={16}>
          <Box sx={{ position: 'relative', overflow: 'hidden', borderRadius: t.radius.panel, px: 3.25, py: 4 }}>
            <BlueField lineX={['70%', '78%']} lineY={[]} />
            <Box sx={{ position: 'relative' }}>
              <Typography component="h3" sx={{ ...t.type.h4, fontSize: 26, color: t.color.text }}>
                Didn’t find it?
              </Typography>
              <Typography sx={{ ...t.type.small, color: t.color.textSoft, mt: 1, maxWidth: 300 }}>Routing, fees, indexes, pools and safety are all explained in the docs.</Typography>
              <Button component={Link} to="/docs" fullWidth sx={{ ...tn, mt: 4 }}>
                Open the docs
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
              <Box sx={{ ...Vg, ml: 0, background: 'rgba(253,154,116,.16)', color: t.color.mark }}>New</Box>
            </Box>
            <Typography component="h2" sx={{ ...t.type.h2, color: t.color.text, mt: 3 }}>
              <T en="Ask in plain words. Sign when ready." zh="用大白话提问，准备好再签名。" />
            </Typography>
            <Typography sx={{ ...t.type.lead, color: t.color.textMuted, mt: 2, maxWidth: 520 }}>
              <T en="Type what you want, like a limit buy or a weekly plan. The agent looks at the market and your wallet and writes it up as a card for you to check. It never places anything itself: you approve, your wallet signs. Use your own Anthropic or OpenAI key, kept in your browser." zh="直接写下你想做的，比如限价买入或每周定投。助手会查看行情和你的钱包，整理成一张卡片给你核对。它从不自己下单：由你批准，由你的钱包签名。使用你自己的 Anthropic 或 OpenAI 密钥，只保存在你的浏览器里。" />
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
            <Box sx={{ justifySelf: 'end', maxWidth: '85%', px: 2, py: 1.25, borderRadius: '16px 16px 4px 16px', background: t.color.accent, color: t.color.onAccent, fontSize: 14, fontWeight: 500 }}>Buy $250 of BABA if it drops 5%</Box>
            {['Pricing BABA', 'Drafting buy order on BABA'].map((l) => (
              <Typography key={l} sx={{ fontSize: 12, color: t.color.textLabel, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', background: t.color.mark }} /> {l}
              </Typography>
            ))}
            <Box sx={{ p: 2, borderRadius: t.radius.card, background: t.color.tile, border: '1px solid rgba(253,154,116,.35)' }}>
              <Typography sx={{ fontSize: 11, color: t.color.textLabel, letterSpacing: '.04em', textTransform: 'uppercase' }}>Order · needs your approval</Typography>
              <Typography sx={{ fontSize: 16, fontWeight: 500, mt: 0.5 }}>Limit buy: $250 below $106</Typography>
              <Typography sx={{ fontSize: 12, color: t.color.textMuted, mt: 0.5 }}>BABA on BNB Chain · paid in USDT · until cancelled · now $111.57</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 1.5 }}>
                <Box sx={{ ...Vg, ml: 0, background: 'rgba(253,154,116,.16)', color: t.color.mark }}>Approved</Box>
                <Typography sx={{ fontSize: 12, color: t.color.textMuted }}>Saved to Orders. The fill is confirmed in your wallet.</Typography>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 0.5, pt: 0.5, fontSize: 13, color: t.color.textMuted }}>
              <span>Proposes. Never places.</span>
              <Box component="span" sx={{ color: t.color.mark, fontWeight: 500 }}>You sign every trade</Box>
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
            <T en="China’s markets are one wallet away." zh="中国市场，离你只差一个钱包。" />
          </Typography>
        </Reveal>
        <Reveal delay={0.12} y={12}>
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', justifyContent: 'center', mt: 4 }}>
            <Button onClick={() => navigate('/assets')} sx={Bt}>
              <T en="See the markets" zh="查看行情" />
            </Button>
            <Button onClick={() => goSwap()} sx={Lt}>
              <T en="Start a swap" zh="开始兑换" />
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
