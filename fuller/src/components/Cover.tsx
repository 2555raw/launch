// The full-screen cover you land on at the home page. The video does not play by itself: it moves forward as you
// scroll down and back as you scroll up, slowly, eased so it glides. With reduced motion it is a still image.
import { useEffect, useRef, useState } from 'react'
import { Box, Typography } from '@mui/material'
import { BRAND, ZOOM } from '../theme/tokens'
import { Mark } from './Logo'
import { T, tr } from '../lib/i18n'

const LENGTH = 3.2 // the cover is this many screens tall: the longer it is, the slower the video moves

export function Cover() {
  const video = useRef<HTMLVideoElement>(null)
  const box = useRef<HTMLElement>(null)
  const [still] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [p, setP] = useState(0)
  useEffect(() => {
    const v = video.current, el = box.current
    if (!v || !el || still) return
    let target = 0, shown = 0, raf = 0
    const zoom = () => (innerWidth >= 900 ? ZOOM : 1)
    const read = () => {
      const r = el.getBoundingClientRect(), room = Math.max(1, r.height * zoom() - innerHeight)
      const f = Math.min(1, Math.max(0, (-r.top * zoom()) / room))
      target = f * (v.duration || 0)
      setP(f)
      if (!raf) raf = requestAnimationFrame(step)
    }
    // Ease the video toward where the scroll says it should be, a little each frame.
    const step = () => {
      raf = 0
      const d = target - shown
      shown = Math.abs(d) < 0.01 ? target : shown + d * 0.12
      if (v.readyState >= 1 && Math.abs(v.currentTime - shown) > 0.005) v.currentTime = shown
      if (shown !== target) raf = requestAnimationFrame(step)
    }
    v.pause()
    v.addEventListener('loadedmetadata', read)
    addEventListener('scroll', read, { passive: true }); addEventListener('resize', read)
    read()
    return () => { cancelAnimationFrame(raf); v.removeEventListener('loadedmetadata', read); removeEventListener('scroll', read); removeEventListener('resize', read) }
  }, [still])
  const screen = { xs: '100svh', md: `calc(100svh / ${ZOOM})` }
  const down = () => { const el = box.current; if (el) window.scrollTo({ top: (el.offsetTop + el.offsetHeight) * (innerWidth >= 900 ? ZOOM : 1), behavior: still ? 'auto' : 'smooth' }) }
  return (
    <Box ref={box} component="section" aria-label={tr('Cover', '封面')} sx={{ position: 'relative', height: still ? screen : { xs: `${LENGTH * 100}svh`, md: `calc(${LENGTH * 100}svh / ${ZOOM})` }, background: '#02081F', color: '#fff' }}>
      <Box sx={{ position: 'sticky', top: 0, height: screen, minHeight: 480, overflow: 'hidden' }}>
        <Box component="video" ref={video} muted playsInline preload="auto" poster="/media/cover.jpg" aria-hidden
          sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}>
          <source src="/media/cover-scrub.mp4" type="video/mp4" />
        </Box>
        <Box aria-hidden sx={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(2,8,31,.35) 0%, rgba(2,8,31,0) 30%, rgba(2,8,31,0) 55%, rgba(2,8,31,.75) 100%)' }} />
        <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, px: { xs: '20px', sm: '32px', lg: 'max(40px, calc((100vw - 1280px) / 2))' }, pb: { xs: 'calc(58px + 24px + env(safe-area-inset-bottom))', md: 7 }, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 3, flexWrap: 'wrap',
          opacity: Math.max(0, 1 - p * 3), transform: `translateY(${-p * 60}px)` }}>
          <Box>
            <Box translate="no" sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, md: 2.5 }, fontSize: { xs: 52, md: 'min(9vw, 128px)' }, fontWeight: 600, letterSpacing: '-.05em', lineHeight: 0.95 }}>
              <Mark size="0.85em" />{BRAND.name}<Box component="span" lang="zh-CN" sx={{ fontSize: '.5em', fontWeight: 500, letterSpacing: '.02em', opacity: 0.85, alignSelf: 'flex-end', pb: '.12em' }}>{BRAND.zh}</Box>
            </Box>
            <Typography sx={{ mt: 2, fontSize: { xs: 16, md: 20 }, maxWidth: 520, color: 'rgba(255,255,255,.9)' }}><T en="Long or short on China and the US, and launch your own token. All on BNB Chain." zh="做多或做空中美公司，发行您自己的代币。全部在 BNB Chain。" /></Typography>
          </Box>
          <Box component="button" type="button" onClick={down} aria-label={tr('Scroll to the site', '向下进入网站')}
            sx={{ all: 'unset', cursor: 'pointer', display: 'grid', placeItems: 'center', width: 56, height: 56, borderRadius: '50%', border: '1.5px solid rgba(255,255,255,.7)', fontSize: 22, color: '#fff', '&:hover': { background: 'rgba(255,255,255,.12)' }, '&:focus-visible': { outline: '2px solid #7FE3F5', outlineOffset: 3 } }}>↓</Box>
        </Box>
        {!still && <Box aria-hidden sx={{ position: 'absolute', left: 0, bottom: 0, height: 2, width: `${p * 100}%`, background: 'linear-gradient(90deg, #BDF4FF, #1F5EFF)' }} />}
      </Box>
    </Box>
  )
}
