import { useState } from 'react'
import { Avatar, Box, Button, Dialog, Menu, MenuItem, Typography } from '@mui/material'
import { t } from '../theme/tokens'
import { Bt, Ct, Lt } from '../theme/styles'
import { T, tr } from '../lib/i18n'
import { pub } from '../lib/base'
import { ChevronDownIcon, CloseIcon, WalletIcon } from './icons'
import { shortAddress, useWallet, type DetectedWallet } from './WalletProvider'

const here = () => location.href
const KNOWN = [
  { name: 'MetaMask', rdns: 'io.metamask', icon: 'metamask.png', install: 'https://metamask.io/download/', open: () => `https://metamask.app.link/dapp/${here().replace(/^https?:\/\//, '')}` },
  { name: 'Rabby', rdns: 'io.rabby', icon: 'rabby.png', install: 'https://rabby.io/', open: null },
  { name: 'Coinbase Wallet', rdns: 'com.coinbase.wallet', icon: 'coinbase-wallet.svg', install: 'https://www.coinbase.com/wallet/downloads', open: () => `https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(here())}` },
  { name: 'Phantom', rdns: 'app.phantom', icon: 'phantom.png', install: 'https://phantom.com/download', open: () => `https://phantom.app/ul/browse/${encodeURIComponent(here())}?ref=${encodeURIComponent(location.origin)}` },
]
const phone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
const row = { all: 'unset', boxSizing: 'border-box', cursor: 'pointer', width: '100%', display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, borderRadius: '10px', background: t.color.tile, fontSize: 15, fontWeight: 500, '&:hover': { background: t.color.chip }, '&:disabled': { opacity: 0.6 }, '&:focus-visible': { outline: `2px solid ${t.color.accent}` } } as const

export function WalletDialog() {
  const { wallets, connect, connecting, menuOpen, closeWalletMenu } = useWallet()
  const [error, setError] = useState('')
  const is = (w: DetectedWallet, f: (typeof KNOWN)[number]) => w.rdns === f.rdns || w.name.startsWith(f.name.split(' ')[0])
  // MetaMask always comes first, then the wallets this browser has.
  const rows = [...KNOWN.map((f) => ({ f, w: wallets.find((w) => is(w, f)) })), ...wallets.filter((w) => !KNOWN.some((f) => is(w, f))).map((w) => ({ f: undefined, w }))].sort((a, b) => Number(b.f === KNOWN[0]) - Number(a.f === KNOWN[0]) || Number(!!b.w) - Number(!!a.w))
  const go = (w: DetectedWallet) => { setError(''); connect(w).catch((e: { code?: number }) => setError(e?.code === 4001 ? tr('You declined it in the wallet.', '您在钱包中拒绝了请求。') : tr('The wallet could not connect. Unlock it and try again.', '无法连接钱包，请解锁后重试。'))) }
  return (
    <Dialog open={menuOpen} onClose={closeWalletMenu} aria-labelledby="wallet-title" slotProps={{ paper: { sx: { ...Ct, width: 360, maxWidth: 'calc(100vw - 32px)', p: 2, m: 2 } } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Typography id="wallet-title" component="h2" sx={{ fontSize: 17, fontWeight: 600 }}><T en="Connect a wallet" zh="连接钱包" /></Typography>
        <Button aria-label={tr('Close', '关闭')} onClick={closeWalletMenu} sx={{ p: 1, color: t.color.textMuted }}><CloseIcon size={16} /></Button>
      </Box>
      <Box sx={{ display: 'grid', gap: 1 }}>
        {rows.map(({ f, w }) => {
          const body = <><Avatar src={f ? pub(`/logos/wallets/${f.icon}`) : w?.icon} variant="rounded" sx={{ width: 32, height: 32, background: 'transparent', color: t.color.text }}><WalletIcon size={18} /></Avatar>{f?.name ?? w?.name}{f === KNOWN[0] && <Box component="span" sx={{ px: 0.75, py: 0.25, borderRadius: '6px', fontSize: 11, fontWeight: 600, background: t.color.accent, color: '#fff', whiteSpace: 'nowrap' }}><T en="Recommended" zh="推荐" /></Box>}<Box component="span" sx={{ ml: 'auto', fontSize: 13, fontWeight: 400, color: t.color.textMuted }}>{w ? <T en="Detected" zh="已检测到" /> : phone && f?.open ? <T en="Open in app" zh="在应用中打开" /> : <T en="Install" zh="安装" />}</Box></>
          return w ? <Box key={w.uuid} component="button" type="button" disabled={connecting} onClick={() => go(w)} sx={row}>{body}</Box>
            : <Box key={f!.rdns} component="a" href={phone && f!.open ? f!.open() : f!.install} target={phone ? undefined : '_blank'} rel="noopener noreferrer" sx={row}>{body}</Box>
        })}
      </Box>
      {error && <Typography role="alert" sx={{ mt: 1.5, fontSize: 14, color: t.color.red }}>{error}</Typography>}
    </Dialog>
  )
}

export function WalletButton() {
  const { account, openWalletMenu, disconnect } = useWallet()
  const [el, setEl] = useState<HTMLElement | null>(null)
  if (!account) return <Button onClick={openWalletMenu} sx={{ ...Bt, height: 38, px: 1.75, fontSize: 14, whiteSpace: 'nowrap' }}><T en="Connect wallet" zh="连接钱包" /></Button>
  return (
    <>
      <Button aria-haspopup="menu" onClick={(e) => setEl(e.currentTarget)} sx={{ ...Lt, height: 38, px: 1.5, gap: 1, fontSize: 14, whiteSpace: 'nowrap' }}><Avatar src={account.connector.icon} sx={{ width: 18, height: 18, fontSize: 10, display: { xs: 'none', sm: 'flex' } }}>{account.connector.name[0]}</Avatar>{shortAddress(account.address)}<ChevronDownIcon size={12} /></Button>
      <Menu anchorEl={el} open={!!el} onClose={() => setEl(null)} slotProps={{ paper: { sx: { ...Ct, mt: 1 } } }}>
        <MenuItem sx={{ fontSize: 14 }} onClick={() => { void navigator.clipboard.writeText(account.address); setEl(null) }}><T en="Copy address" zh="复制地址" /></MenuItem>
        <MenuItem sx={{ fontSize: 14 }} component="a" href={`https://bscscan.com/address/${account.address}`} target="_blank" rel="noopener noreferrer"><T en="View on BscScan" zh="在 BscScan 查看" /></MenuItem>
        <MenuItem sx={{ fontSize: 14, color: t.color.red }} onClick={() => { setEl(null); disconnect() }}><T en="Disconnect" zh="断开连接" /></MenuItem>
      </Menu>
    </>
  )
}
