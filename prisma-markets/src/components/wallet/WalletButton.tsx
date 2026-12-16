import { T } from '../../lib/i18n'
import { useState } from 'react'
import { Avatar, Box, Button, Dialog, Divider, Menu, MenuItem, Typography } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { fonts, t, z } from '../../theme/tokens'
import { Ct, Lt, tn } from '../../theme/styles'
import { ChevronDownIcon, CheckIcon, CloseIcon, CopyIcon, WalletIcon } from '../icons'
import { shortAddress, useWallet, type DetectedWallet } from './WalletProvider'
import { useChains, chainLogo } from '../../lib/api'
import { pub } from '../../lib/base'

function CopyButton({ address }: { address: string }) {
  const [done, setDone] = useState(false)
  return (
    <Box
      component="button"
      type="button"
      aria-label="Copy address"
      onClick={(e: React.MouseEvent) => {
        e.stopPropagation()
        navigator.clipboard?.writeText(address).then(() => {
          setDone(true)
          setTimeout(() => setDone(false), 1200)
        })
      }}
      sx={{ all: 'unset', cursor: 'pointer', display: 'flex', p: 0.5, borderRadius: '6px', color: z.textMuted, '&:hover': { color: z.text, background: 'rgba(var(--ink),.06)' } }}
    >
      {done ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
    </Box>
  )
}

// The four wallets we name, MetaMask first: it is the default, shown on top and marked as recommended.
// When one is not installed it is still listed, with its own logo and a link to install it on a computer
// or, on a phone, to open this page inside the wallet's own browser.
const icon = (file: string) => pub(`/logos/wallets/${file}`)
const here = () => location.href
const FEATURED = [
  { name: 'MetaMask', rdns: 'io.metamask', icon: icon('metamask.png'), install: 'https://metamask.io/download/', open: () => `https://metamask.app.link/dapp/${here().replace(/^https?:\/\//, '')}` },
  { name: 'Rabby', rdns: 'io.rabby', icon: icon('rabby.png'), install: 'https://rabby.io/', open: null },
  { name: 'Coinbase Wallet', rdns: 'com.coinbase.wallet', icon: icon('coinbase-wallet.svg'), install: 'https://www.coinbase.com/wallet/downloads', open: () => `https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(here())}` },
  { name: 'Phantom', rdns: 'app.phantom', icon: icon('phantom.png'), install: 'https://phantom.com/download', open: () => `https://phantom.app/ul/browse/${encodeURIComponent(here())}?ref=${encodeURIComponent(location.origin)}` },
] as const
const isPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
const matches = (w: DetectedWallet, f: (typeof FEATURED)[number]) => w.rdns === f.rdns || w.name.toLowerCase().startsWith(f.name.toLowerCase().split(' ')[0])

const rowSx = { all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1.5, px: 1.5, py: 1.25, borderRadius: '12px', background: t.color.tile, '&:hover': { background: t.color.chip }, '&:disabled': { opacity: 0.6, cursor: 'default' }, '&:focus-visible': { outline: `2px solid ${t.color.mark}` } } as const

export function WalletDialog() {
  const { menuOpen, closeWalletMenu } = useWallet()
  return (
    <Dialog open={menuOpen} onClose={closeWalletMenu} slotProps={{ paper: { sx: { ...Ct, width: 360, maxWidth: 'calc(100vw - 32px)', p: 2 } } }} sx={{ zIndex: 1500 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
        <Typography sx={{ fontSize: 16, fontWeight: 500 }}>Connect a wallet</Typography>
        <Box component="button" aria-label="Close" onClick={closeWalletMenu} sx={{ all: 'unset', cursor: 'pointer', display: 'grid', placeItems: 'center', width: 28, height: 28, borderRadius: '50%', color: t.color.textLabel, '&:hover': { color: t.color.text, background: t.color.hover } }}>
          <CloseIcon size={14} />
        </Box>
      </Box>
      <WalletList />
      <Typography sx={{ ...t.type.caption, color: t.color.textLabel, mt: 2 }}>Non-custodial. Your keys never leave your wallet.</Typography>
    </Dialog>
  )
}

const DEFAULT_WALLET = 'io.metamask'

function WalletList() {
  const { wallets, connect, connecting } = useWallet()
  const [error, setError] = useState<string | null>(null)
  const phone = isPhone()
  // One row per named wallet, in our order (installed or not), then any other wallet the browser found.
  const rows = [
    ...FEATURED.map((f) => ({ f, w: wallets.find((w) => matches(w, f)) })),
    ...wallets.filter((w) => !FEATURED.some((f) => matches(w, f))).map((w) => ({ f: undefined, w })),
  ]
  const missingAll = rows.every((r) => !r.w)
  const tag = (
    <Box component="span" sx={{ fontSize: 11, fontWeight: 500, color: t.color.mark, border: `1px solid ${t.color.mark}`, borderRadius: '6px', px: '6px', py: '1px', ml: 1 }}>
      Recommended
    </Box>
  )
  return (
    <Box sx={{ display: 'grid', gap: 1 }}>
      {rows.map(({ f, w }) => {
        const isDefault = f?.rdns === DEFAULT_WALLET
        const highlight = isDefault ? { boxShadow: `inset 0 0 0 1px ${t.color.mark}` } : {}
        const logo = (
          <Avatar src={f?.icon ?? w?.icon} sx={{ width: 32, height: 32, background: z.surface2, borderRadius: '8px' }}>
            <WalletIcon size={16} />
          </Avatar>
        )
        if (w) {
          return (
            <Box
              key={w.uuid}
              component="button"
              type="button"
              autoFocus={isDefault}
              disabled={connecting}
              onClick={() => { setError(null); connect(w).catch((e: { code?: number; message?: string }) => setError(e?.code === 4001 ? 'The request was declined in the wallet.' : 'The wallet could not connect. Unlock it and try again.')) }}
              sx={{ ...rowSx, ...highlight }}
            >
              {logo}
              <Box sx={{ fontSize: 14, fontWeight: 500, display: 'flex', alignItems: 'center' }}>{f?.name ?? w.name}{isDefault && tag}</Box>
              <Box sx={{ ml: 'auto', fontSize: 12, color: z.textMuted }}>{connecting ? 'Connecting…' : 'Detected'}</Box>
            </Box>
          )
        }
        if (!f) return null
        const href = phone && f.open ? f.open() : f.install
        return (
          <Box key={f.rdns} component="a" href={href} target={phone ? undefined : '_blank'} rel="noopener noreferrer" sx={{ ...rowSx, ...highlight, textDecoration: 'none', color: 'inherit' }}>
            {logo}
            <Box sx={{ fontSize: 14, fontWeight: 500, display: 'flex', alignItems: 'center' }}>{f.name}{isDefault && tag}</Box>
            <Box sx={{ ml: 'auto', fontSize: 12, color: z.textMuted }}>{phone && f.open ? 'Open in app' : 'Install'}</Box>
          </Box>
        )
      })}
      {error && <Typography role="alert" sx={{ ...t.type.small, color: z.error, mt: 0.5 }}>{error}</Typography>}
      {phone && missingAll && (
        <Typography sx={{ ...t.type.caption, color: t.color.textLabel }}>On a phone, open this page inside your wallet’s app to connect.</Typography>
      )}
    </Box>
  )
}

export function WalletButton({ full }: { full?: boolean } = {}) {
  const { account, openWalletMenu, disconnect } = useWallet()
  const navigate = useNavigate()
  const { data: chains } = useChains()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  if (!account) {
    return (
      <Button
        id="connect-wallet-button"
        onClick={(e) => {
          e.stopPropagation()
          openWalletMenu()
        }}
        sx={{ ...tn, ...(full && { width: '100%', height: 44, fontSize: 16 }) }}
      >
        <T en="Connect wallet" zh="连接钱包" />
      </Button>
    )
  }
  const chain = chains?.find((c) => c.id === account.chainId)
  const chainName = chain?.name ?? 'EVM'
  const close = () => setAnchor(null)
  return (
    <>
      <Button id="wallet-account-button" aria-haspopup="menu" aria-expanded={!!anchor} onClick={(e) => setAnchor(e.currentTarget)} sx={{ ...Lt, height: 37, px: '12px', gap: 1, fontSize: 14, backdropFilter: 'none', background: t.color.chip, '&:hover': { background: '#2A2A2A' }, ...(full && { width: '100%', justifyContent: 'center' }) }}>
        <Avatar src={account.connector.icon} alt="" sx={{ width: 18, height: 18, background: z.surface2, fontSize: 10 }}>
          {account.connector.name[0]}
        </Avatar>
        {shortAddress(account.address)}
        <Box component="span" sx={{ display: { xs: 'none', sm: 'inline-flex' }, alignItems: 'center', gap: '6px', pl: 1, borderLeft: `1px solid ${t.color.border}`, color: t.color.textMuted }}>
          <Avatar src={chainLogo(chain)} alt="" sx={{ width: 16, height: 16, background: 'transparent', fontSize: 9 }}>
            {chainName[0]}
          </Avatar>
          {chainName}
        </Box>
        <ChevronDownIcon size={12} />
      </Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={close} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }} slotProps={{ paper: { sx: { mt: 1, minWidth: 260, ...Ct } } }} sx={{ zIndex: 1400 }}>
        <Box sx={{ px: 2, pt: 1, pb: 1.25 }}>
          <Typography sx={{ fontSize: 12, color: z.textMuted, mb: 1 }}>Connected addresses</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 0.75 }}>
            <Avatar src={account.connector.icon} sx={{ width: 24, height: 24, background: z.surface2 }} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontFamily: fonts.code, fontSize: 14, color: z.text }}>{shortAddress(account.address)}</Typography>
              <Typography sx={{ fontSize: 12, color: z.textMuted }}>
                {account.connector.name} · EVM
              </Typography>
            </Box>
            <CopyButton address={account.address} />
          </Box>
        </Box>
        <Divider sx={{ borderColor: z.borderSoft }} />
        <MenuItem
          onClick={() => {
            close()
            navigate('/portfolio')
          }}
          sx={{ fontSize: 14, py: 1.25 }}
        >
          Portfolio
        </MenuItem>
        <MenuItem
          onClick={() => {
            close()
            openWalletMenu()
          }}
          sx={{ fontSize: 14, py: 1.25 }}
        >
          Connect another
        </MenuItem>
        <Divider sx={{ borderColor: z.borderSoft }} />
        <MenuItem
          onClick={() => {
            close()
            disconnect()
          }}
          sx={{ fontSize: 14, py: 1.25, color: z.error }}
        >
          Disconnect
        </MenuItem>
      </Menu>
    </>
  )
}
