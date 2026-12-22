// The dark entrance after the cover video: five short chapters on the left while a field of points glows and
// shifts behind them as you scroll. Drawn on one canvas, paused when out of view, still with reduced motion.
import { useEffect, useRef, type ReactNode } from 'react'
import { Box, Button, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import { gutter, ZOOM } from '../theme/tokens'
import { T } from '../lib/i18n'

const NIGHT = '#02081F'
const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace'

type Chapter = { n: string; tag: [string, string]; title: [string, string]; body: [string, string]; cta?: boolean }
const CHAPTERS: Chapter[] = [
  { n: '01', tag: ['Launch', '发行'], title: ['Launched in one transaction.', '一笔交易，即刻发行。'], body: ['Your token goes live on Flap’s bonding curve, paired with BNB, USDT or USDC. Your browser signs its terms with ML-DSA-65, a post-quantum signature.', '您的代币在 Flap 联合曲线上线，可与 BNB、USDT 或 USDC 配对。浏览器用抗量子签名 ML-DSA-65 签署发行条款。'] },
  { n: '02', tag: ['Trade', '交易'], title: ['Long or short, China or the US.', '做多做空，中国或美国。'], body: ['Alibaba, Tencent, Xiaomi, Tesla, NVIDIA and more, with USDT on BNB Chain. Orders fill on Aster’s order book.', '阿里巴巴、腾讯、小米、特斯拉、英伟达等，用 BNB Chain 上的 USDT 交易，在 Aster 订单簿成交。'] },
  { n: '03', tag: ['Shares', '股票'], title: ['Real shares, in your own wallet.', '真实股票，就在您自己的钱包。'], body: ['Tokens that each track one share, issued by Ondo. Bought here with USDT and kept by you, not by us.', '每个代币对应一股，由 Ondo 发行。在这里用 USDT 买入，由您自己保管，而不是我们。'] },
  { n: '04', tag: ['Move', '转移'], title: ['Swap, bridge and send.', '兑换、跨链、发送。'], body: ['Bring funds from Ethereum, Arbitrum, Base, Optimism or Polygon, swap at the best route, and send to any address. Every step is signed by your wallet.', '从以太坊、Arbitrum、Base、Optimism 或 Polygon 转入资金，以最佳路线兑换，发送到任意地址。每一步都由您的钱包签名。'] },
  { n: '05', tag: ['Proof', '证明'], title: ['Signed, and anyone can check it.', '已签名，任何人都能验证。'], body: ['Every launch and every trade comes with a certificate. Paste it in and it is checked in the browser and against BNB Chain.', '每次发行、每笔交易都附带证书。粘贴进来，即可在浏览器中对照 BNB Chain 验证。'], cta: true },
]

// A wavy plane of points seen in perspective, a soft light above it and a few rings floating over it.
function startField(c: HTMLCanvasElement, progress: { current: number }) {
  {
    const g = c.getContext('2d')!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0, visible = true, w = 0, h = 0
    const dpr = Math.min(2, devicePixelRatio || 1)
    const size = () => { w = c.clientWidth; h = c.clientHeight; c.width = w * dpr; c.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0) }
    size()
    const ro = new ResizeObserver(size); ro.observe(c)
    const COLS = 70, ROWS = 34
    const draw = (time: number) => {
      const p = progress.current // 0..1 through the chapters
      g.clearRect(0, 0, w, h)
      // the light
      const cx = w * (0.58 + 0.08 * Math.sin(p * Math.PI)), cy = h * 0.2
      const glow = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.45)
      glow.addColorStop(0, 'rgba(225,248,255,.55)'); glow.addColorStop(0.08, 'rgba(127,227,245,.28)'); glow.addColorStop(0.4, 'rgba(31,94,255,.08)'); glow.addColorStop(1, 'rgba(2,8,31,0)')
      g.fillStyle = glow; g.fillRect(0, 0, w, h)
      g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(cx, cy, 3.5, 0, Math.PI * 2); g.fill()
      // the plane of points
      const tilt = 0.55 + p * 0.35, amp = 26 + 40 * Math.sin(p * Math.PI), spin = p * 0.9, t = time / 1000
      for (let j = 0; j < ROWS; j++) {
        const z = j / (ROWS - 1) // 0 far .. 1 near
        for (let i = 0; i < COLS; i++) {
          const x0 = (i / (COLS - 1) - 0.5) * 2
          const xr = x0 * Math.cos(spin) - (z - 0.5) * Math.sin(spin) * 0.6
          const wave = Math.sin(x0 * 3 + t * 0.6 + z * 4) * Math.cos(z * 5 - t * 0.4) * amp
          const depth = 0.35 + z * 0.9
          const sx = w * 0.58 + xr * w * 0.55 * depth
          const sy = h * (0.42 + z * tilt * 0.62) - wave * depth
          if (sx < -10 || sx > w + 10 || sy > h + 10) continue
          const a = 0.08 + z * 0.5
          g.fillStyle = `rgba(${170 + z * 85},${225 + z * 30},255,${a})`
          g.fillRect(sx, sy, 1.1 + z * 1.2, 1.1 + z * 1.2)
        }
      }
      // floating rings, one per chapter, gathering as you scroll
      for (let k = 0; k < 6; k++) {
        const ang = k * 1.7 + t * 0.15 + p * 2
        const r = (1 - p * 0.55) * w * 0.22
        const rx = w * 0.6 + Math.cos(ang) * r, ry = h * 0.5 + Math.sin(ang * 1.3) * r * 0.35 - 20
        g.strokeStyle = `rgba(230,250,255,${0.55 + 0.3 * Math.sin(t + k)})`; g.lineWidth = 1.2
        g.beginPath(); g.ellipse(rx, ry, 9 + (k % 3) * 3, 9 + (k % 3) * 3, 0, 0, Math.PI * 2); g.stroke()
        g.beginPath(); g.ellipse(rx, ry, 4, 4, t + k, 0, Math.PI * 1.3); g.stroke()
      }
    }
    const loop = () => { cancelAnimationFrame(raf); const f = (tm: number) => { draw(tm); if (visible) raf = requestAnimationFrame(f) }; raf = requestAnimationFrame(f) }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !still) loop() }, { threshold: 0 })
    io.observe(c)
    if (still) draw(0); else loop()
    const onScroll = () => { if (still) draw(0) }
    addEventListener('scroll', onScroll, { passive: true })
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener('scroll', onScroll) }
  }
}

function Block({ c, children }: { c: Chapter; children?: ReactNode }) {
  return (
    <Box sx={{ minHeight: { xs: '80vh', md: `calc(100vh / ${ZOOM})` }, display: 'flex', alignItems: 'center' }}>
      <Box sx={{ maxWidth: 380 }}>
        <Typography component="h2" sx={{ fontSize: { xs: 34, md: 44 }, fontWeight: 400, letterSpacing: '-.035em', lineHeight: 1.05 }}><T en={c.title[0]} zh={c.title[1]} /></Typography>
        <Typography sx={{ mt: 1.5, fontFamily: mono, fontSize: 11, letterSpacing: '.2em', color: 'rgba(200,235,255,.7)' }}>{c.n} · <T en={c.tag[0].toUpperCase()} zh={c.tag[1]} /></Typography>
        <Typography sx={{ mt: 2, fontSize: 15, lineHeight: 1.65, color: 'rgba(225,240,255,.78)' }}><T en={c.body[0]} zh={c.body[1]} /></Typography>
        {children}
      </Box>
    </Box>
  )
}

export function Story() {
  const box = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), progress = useRef(0)
  useEffect(() => {
    const on = () => { const r = box.current?.getBoundingClientRect(); if (r) progress.current = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight / (innerWidth >= 900 ? ZOOM : 1)))) }
    on(); addEventListener('scroll', on, { passive: true }); return () => removeEventListener('scroll', on)
  }, [])
  useEffect(() => { const c = canvas.current; return c ? startField(c, progress) : undefined }, [])
  const btn = { height: 40, px: 2.25, borderRadius: '2px', fontSize: 12, fontWeight: 600, letterSpacing: '.14em' }
  return (
    <Box ref={box} component="section" aria-label="Xenetra" sx={{ position: 'relative', background: NIGHT, color: '#fff' }}>
      <Box sx={{ position: 'sticky', top: 0, height: { xs: '100vh', md: `calc(100vh / ${ZOOM})` }, mb: { xs: '-100vh', md: `calc(-100vh / ${ZOOM})` }, overflow: 'hidden' }}>
        <Box component="canvas" ref={canvas} aria-hidden sx={{ width: '100%', height: '100%', display: 'block', opacity: { xs: 0.45, md: 1 } }} />
      </Box>
      <Box sx={{ position: 'relative', px: gutter }}>
        {CHAPTERS.map((c) => (
          <Block key={c.n} c={c}>
            {c.cta && (
              <Box sx={{ mt: 3, display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                <Button component={Link} to="/markets" sx={{ ...btn, background: '#fff', color: NIGHT, '&:hover': { background: '#DDF6FD' } }}><T en="OPEN MARKETS" zh="查看市场" /></Button>
                <Button component={Link} to="/about" sx={{ ...btn, color: '#fff', '&:hover': { background: 'rgba(255,255,255,.08)' } }}><T en="HOW IT WORKS" zh="如何运作" /></Button>
              </Box>
            )}
          </Block>
        ))}
      </Box>
    </Box>
  )
}
