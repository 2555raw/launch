import { Avatar, Box, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import { Container } from '../components/ui'
import { BlueField } from '../components/BlueField'
import { currentLang } from '../lib/translate'
import { useAssets } from '../lib/api'
import { resolveImg } from '../lib/img'
import { fonts } from '../theme/tokens'
import { GOLD, OIL, Pixels, SILVER, type Sprite } from '../components/PixelSprite'

const line = 'rgba(255,255,255,.22)'

// The three best-known Chinese stocks on the site, then gold, silver and oil as pixel sprites.
const ITEMS: { ticker: string; en: string; zh: string; sprite?: Sprite; w?: { xs: number; md: number } }[] = [
  { ticker: 'BABA', en: 'Alibaba', zh: '阿里巴巴' },
  { ticker: 'TCENT', en: 'Tencent', zh: '腾讯' },
  { ticker: 'PDD', en: 'PDD', zh: '拼多多' },
  { ticker: 'XAUT', en: 'Gold', zh: '黄金', sprite: GOLD, w: { xs: 78, md: 124 } },
  { ticker: 'SLV', en: 'Silver', zh: '白银', sprite: SILVER, w: { xs: 78, md: 124 } },
  { ticker: 'USO', en: 'Oil', zh: '原油', sprite: OIL, w: { xs: 50, md: 80 } },
]
const usd = (n: number) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: n < 1000 ? 2 : 0, maximumFractionDigits: n < 1000 ? 2 : 0 })

// Closing panel: a brown field with white grid lines, three Chinese stocks and three commodities, each a way into its page.
export function CtaPanel() {
  const zh = currentLang() === 'zh'
  const { data } = useAssets()
  return (
    <Container sx={{ py: { xs: 6, md: 10 } }}>
      <Box sx={{ position: 'relative', overflow: 'hidden', borderRadius: { xs: '16px', md: '20px' }, border: 'none', minHeight: { xs: 260, md: 420 }, display: 'grid', placeItems: 'center', py: { xs: 4, md: 6 } }}>
        <BlueField lines={false} />
        <Box aria-hidden sx={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {['19%', '28%', '84%'].map((x) => (
            <Box key={x} sx={{ position: 'absolute', top: 0, bottom: 0, left: x, borderLeft: `1px solid ${line}`, display: { xs: x === '28%' ? 'none' : 'block', md: 'block' } }} />
          ))}
          <Box sx={{ position: 'absolute', left: 0, right: 0, top: '61%', borderTop: `1px solid ${line}` }} />
        </Box>
        <Box sx={{ position: 'relative', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', columnGap: { xs: 1, sm: 3, md: 3.5 }, rowGap: { xs: 2, md: 3 }, flexWrap: 'wrap', px: 2, maxWidth: { xs: 360, sm: 'none' } }}>
          {ITEMS.map((it) => {
            const a = data?.assets.find((x) => x.ticker === it.ticker)
            return (
            <Box key={it.en} component={Link} to={`/assets/${it.ticker}`} aria-label={`${it.en}: open`} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: { xs: 1.25, md: 2 }, textDecoration: 'none', color: '#FFFFFF', borderRadius: '16px', p: { xs: 1, md: 2 }, transition: 'transform .25s, background .25s', '&:hover, &:focus-visible': { transform: 'translateY(-6px)', background: 'rgba(255,255,255,.1)', outline: 'none' } }}>
              {it.sprite ? (
                <Box sx={{ height: { xs: 64, md: 104 }, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', '& svg': { width: it.w, height: 'auto', display: 'block', filter: 'drop-shadow(0 14px 22px rgba(30,16,10,.35))' } }}><Pixels sprite={it.sprite} /></Box>
              ) : (
              <Avatar variant="rounded" src={a ? resolveImg(a.logo) : undefined} alt="" sx={{ width: { xs: 64, md: 104 }, height: { xs: 64, md: 104 }, borderRadius: { xs: '16px', md: '24px' }, background: '#FFFFFF', color: '#111', fontSize: 28, boxShadow: '0 14px 34px rgba(30,16,10,.35)', '& img': { objectFit: 'contain', p: { xs: 1, md: 1.75 } } }}>{it.en[0]}</Avatar>
              )}
              {zh ? (
                <Typography component="span" className="notranslate" translate="no" lang="zh-CN" sx={{ fontSize: { xs: 15, md: 20 }, fontWeight: 600 }}>{it.zh}</Typography>
              ) : (
                <Typography component="span" sx={{ fontSize: { xs: 15, md: 20 }, fontWeight: 600, letterSpacing: '-0.02em' }}>{it.en}</Typography>
              )}
              <Typography component="span" sx={{ mt: { xs: -0.75, md: -1.25 }, fontFamily: fonts.code, fontSize: { xs: 12, md: 14 }, color: 'rgba(255,255,255,.85)', fontVariantNumeric: 'tabular-nums' }}>{a?.price ? usd(a.price) : '-'}</Typography>
            </Box>
            )
          })}
        </Box>
      </Box>
    </Container>
  )
}
