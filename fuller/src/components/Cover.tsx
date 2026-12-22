// The full-screen cover video you land on at the home page. Scrolling down (or the arrow) brings in the site.
import { useEffect, useRef, useState } from 'react'
import { Box, Typography } from '@mui/material'
import { BRAND, ZOOM } from '../theme/tokens'
import { Mark } from './Logo'
import { T, tr } from '../lib/i18n'

export function Cover() {
  const video = useRef<HTMLVideoElement>(null)
  const box = useRef<HTMLElement>(null)
  const [still] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  // Pause the video once it is scrolled out of view, so it costs nothing while you use the site.
  useEffect(() => {
    const v = video.current, el = box.current
    if (!v || !el || still) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) void v.play().catch(() => {}); else v.pause() }, { threshold: 0.05 })
    io.observe(el)
    return () => io.disconnect()
  }, [still])
  const down = () => window.scrollTo({ top: (box.current?.offsetHeight ?? innerHeight) * (innerWidth >= 900 ? ZOOM : 1), behavior: still ? 'auto' : 'smooth' })
  return (
    <Box ref={box} component="section" aria-label={tr('Cover', '封面')} sx={{ position: 'relative', height: { xs: '100svh', md: `calc(100svh / ${ZOOM})` }, minHeight: 480, overflow: 'hidden', background: '#02081F', color: '#fff' }}>
      <Box component="video" ref={video} autoPlay={!still} muted loop playsInline preload="auto" poster="/media/cover.jpg" aria-hidden
        sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}>
        <source src="/media/cover.mp4" type="video/mp4" />
      </Box>
      <Box aria-hidden sx={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(2,8,31,.35) 0%, rgba(2,8,31,0) 30%, rgba(2,8,31,0) 55%, rgba(2,8,31,.75) 100%)' }} />
      <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, px: { xs: '20px', sm: '32px', lg: 'max(40px, calc((100vw - 1280px) / 2))' }, pb: { xs: 'calc(58px + 24px + env(safe-area-inset-bottom))', md: 7 }, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 3, flexWrap: 'wrap' }}>
        <Box>
          <Box translate="no" sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, md: 2.5 }, fontSize: { xs: 52, md: 'min(9vw, 128px)' }, fontWeight: 600, letterSpacing: '-.05em', lineHeight: 0.95 }}>
            <Mark size="0.85em" />{BRAND.name}<Box component="span" lang="zh-CN" sx={{ fontSize: '.5em', fontWeight: 500, letterSpacing: '.02em', opacity: 0.85, alignSelf: 'flex-end', pb: '.12em' }}>{BRAND.zh}</Box>
          </Box>
          <Typography sx={{ mt: 2, fontSize: { xs: 16, md: 20 }, maxWidth: 520, color: 'rgba(255,255,255,.9)' }}><T en="Long or short on China and the US, and launch your own token. All on BNB Chain." zh="做多或做空中美公司，发行您自己的代币。全部在 BNB Chain。" /></Typography>
        </Box>
        <Box component="button" type="button" onClick={down} aria-label={tr('Scroll to the site', '向下进入网站')}
          sx={{ all: 'unset', cursor: 'pointer', display: 'grid', placeItems: 'center', width: 56, height: 56, borderRadius: '50%', border: '1.5px solid rgba(255,255,255,.7)', fontSize: 22, color: '#fff', '&:hover': { background: 'rgba(255,255,255,.12)' }, '&:focus-visible': { outline: '2px solid #7FE3F5', outlineOffset: 3 },
            '@media (prefers-reduced-motion: no-preference)': { animation: 'coverBob 2.2s ease-in-out infinite' }, '@keyframes coverBob': { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(6px)' } } }}>↓</Box>
      </Box>
    </Box>
  )
}
