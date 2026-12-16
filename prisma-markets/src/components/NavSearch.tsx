import { tr } from '../lib/i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Avatar, Box, ClickAwayListener, Paper, Popper } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { t, z } from '../theme/tokens'
import { Ct } from '../theme/styles'
import { SearchIcon } from './icons'
import { useAssets } from '../lib/api'
import { resolveImg } from '../lib/img'

// Search in the nav: stocks by ticker or name, and the index pages. ⌘K (Ctrl+K) focuses it from anywhere,
// arrows move through the results, Enter opens one and Escape closes the list.
const PAGES = [
  { label: 'Index', hint: 'Buy an index of stocks', path: '/index' },
  { label: 'Create index', hint: 'Make your own index', path: '/index/create' },
  { label: 'Community indexes', hint: 'Indexes made by others', path: '/index/community' },
  { label: 'Index baskets', hint: 'Ready-made baskets', path: '/rwa-baskets' },
  { label: 'Pools', hint: 'Stock pools on PancakeSwap', path: '/pools' },
  { label: 'All assets', hint: 'Every tokenized stock', path: '/assets' },
]

type Hit = { key: string; label: string; hint: string; path: string; logo?: string | null }

export function NavSearch({ width = 240 }: { width?: number }) {
  const navigate = useNavigate()
  const { data } = useAssets()
  const input = useRef<HTMLInputElement>(null)
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [sel, setSel] = useState(0)
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        input.current?.focus()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const hits = useMemo<Hit[]>(() => {
    const s = q.trim().toLowerCase()
    const assets = data?.assets ?? []
    const stocks = (s ? assets.filter((a) => a.ticker.toLowerCase().startsWith(s) || a.name.toLowerCase().includes(s)) : assets)
      .slice()
      .sort((a, b) => Number(b.ticker.toLowerCase() === s) - Number(a.ticker.toLowerCase() === s))
      .slice(0, s ? 7 : 5)
      .map((a) => ({ key: a.ticker, label: a.ticker, hint: a.name, path: `/assets/${a.ticker}`, logo: a.logo }))
    const pages = PAGES.filter((p) => !s || p.label.toLowerCase().includes(s) || p.hint.toLowerCase().includes(s)).slice(0, s ? 3 : 3).map((p) => ({ key: p.path, ...p }))
    return [...stocks, ...pages]
  }, [q, data])

  useEffect(() => setSel(0), [q])

  const go = (h: Hit | undefined) => {
    if (!h) return
    setOpen(false)
    setQ('')
    input.current?.blur()
    navigate(h.path)
    window.scrollTo({ top: 0 })
  }

  return (
    <ClickAwayListener onClickAway={() => setOpen(false)}>
      <Box ref={setAnchor} sx={{ position: 'relative', width, flexShrink: 0 }}>
        <Box
          onClick={() => input.current?.focus()}
          sx={{ display: 'flex', alignItems: 'center', gap: 1, height: 34, px: 1.25, borderRadius: '8px', border: `1px solid ${t.color.border}`, background: t.color.page, cursor: 'text', transition: 'border-color .15s', '&:hover, &:focus-within': { borderColor: 'rgba(var(--ink),.28)' } }}
        >
          <Box sx={{ display: 'flex', color: t.color.textMuted }}>
            <SearchIcon size={15} />
          </Box>
          <Box
            component="input"
            ref={input}
            value={q}
            placeholder={width < 240 ? tr("Search stocks", "搜索股票") : tr("Search stocks, indexes", "搜索股票、指数")}
            aria-label="Search stocks and indexes"
            role="combobox"
            aria-expanded={open}
            aria-controls="nav-search-results"
            aria-autocomplete="list"
            onFocus={() => setOpen(true)}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              setQ(e.target.value)
              setOpen(true)
            }}
            onKeyDown={(e: React.KeyboardEvent) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setSel((v) => Math.min(v + 1, hits.length - 1)) }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((v) => Math.max(v - 1, 0)) }
              else if (e.key === 'Enter') { e.preventDefault(); go(hits[sel]) }
              else if (e.key === 'Escape') { setOpen(false); input.current?.blur() }
            }}
            sx={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: 'transparent', color: t.color.text, fontFamily: 'inherit', fontSize: 13, '&::placeholder': { color: t.color.textMuted, opacity: 1 } }}
          />
          <Box component="kbd" className="notranslate" translate="no" sx={{ fontFamily: 'inherit', fontSize: 11, lineHeight: 1, color: t.color.textMuted, px: '6px', py: '3px', borderRadius: '5px', border: `1px solid ${t.color.border}`, background: t.color.panel, whiteSpace: 'nowrap' }}>
            {mac ? '⌘K' : 'Ctrl K'}
          </Box>
        </Box>
        <Popper open={open && hits.length > 0} anchorEl={anchor} placement="bottom-start" disablePortal sx={{ zIndex: 1600, width: Math.max(width, 320) }}>
          <Paper id="nav-search-results" role="listbox" sx={{ ...Ct, mt: 0.75, p: 0.75, maxHeight: 420, overflowY: 'auto' }}>
            {hits.map((h, i) => (
              <Box
                key={h.key}
                role="option"
                aria-selected={i === sel}
                onMouseEnter={() => setSel(i)}
                onMouseDown={(e: React.MouseEvent) => e.preventDefault()}
                onClick={() => go(h)}
                sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 1.25, py: 0.9, borderRadius: '8px', cursor: 'pointer', background: i === sel ? t.color.hover : 'transparent' }}
              >
                {'logo' in h && h.logo !== undefined ? (
                  <Avatar src={resolveImg(h.logo)} sx={{ width: 22, height: 22, background: z.surface2, fontSize: 10 }}>
                    {h.label[0]}
                  </Avatar>
                ) : (
                  <Box sx={{ width: 22, height: 22, borderRadius: '6px', display: 'grid', placeItems: 'center', background: t.color.panel, color: t.color.textMuted }}>
                    <SearchIcon size={12} />
                  </Box>
                )}
                <Box sx={{ fontSize: 14, fontWeight: 500, color: t.color.text, whiteSpace: 'nowrap' }}>{h.label}</Box>
                <Box sx={{ fontSize: 13, color: t.color.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{h.hint}</Box>
              </Box>
            ))}
          </Paper>
        </Popper>
      </Box>
    </ClickAwayListener>
  )
}
