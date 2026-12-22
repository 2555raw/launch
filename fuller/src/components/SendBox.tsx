// Send BNB, a stablecoin or a share token on BNB Chain to another address, from your own wallet.
import { useState } from 'react'
import { Avatar, Box, Button, Dialog, InputBase, Typography } from '@mui/material'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { encodeFunctionData, erc20Abi, formatUnits, getAddress, isAddress, isAddressEqual, parseUnits, zeroAddress, type Address, type Hex } from 'viem'
import { t } from '../theme/tokens'
import { Bt, Ct, Lt } from '../theme/styles'
import { T, tr } from '../lib/i18n'
import { useWallet } from './WalletProvider'
import { errText } from '../lib/perpFormat'
import { BSC_TOKENS, clientFor, isNative, type Token } from '../lib/chains'
import { balanceOf, ensureChain } from '../lib/swap'
import type { Phase } from '../lib/bsc'
import { ChevronDownIcon } from './icons'
import { ModeTabs } from './SwapBox'

const num = { fontVariantNumeric: 'tabular-nums' } as const
const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' } as const
const fmt = (v: bigint, d: number) => (+formatUnits(v, d)).toLocaleString('en-US', { maximumFractionDigits: 6 })
const parse = (s: string, d: number) => { try { const v = parseUnits(s.replace(/,/g, '').trim() || '0', d); return v > 0n ? v : 0n } catch { return 0n } }
const field = { p: 1.75, borderRadius: '12px', background: t.color.tile } as const

export function SendBox() {
  const w = useWallet(), qc = useQueryClient()
  const user = w.account?.address
  const [tk, setTk] = useState<Token>(BSC_TOKENS[1])
  const [to, setTo] = useState('')
  const [text, setText] = useState('')
  const [picking, setPicking] = useState(false)
  const [review, setReview] = useState(false)
  const [phase, setPhase] = useState<Phase>('idle')
  const [msg, setMsg] = useState<{ ok: boolean; text: string; hash?: Hex } | null>(null)

  const amount = parse(text, tk.decimals)
  const side = { chainId: 56, address: tk.address }
  const bal = useQuery({ queryKey: ['bal', 56, tk.address, user], enabled: !!user, queryFn: () => balanceOf(side, user!), refetchInterval: 20_000 })
  const valid = isAddress(to.trim(), { strict: false })
  const dest = valid ? getAddress(to.trim()) : undefined
  // A contract at the address is worth a warning: tokens sent to most contracts cannot be got back.
  const code = useQuery({ queryKey: ['code', dest], enabled: !!dest, queryFn: () => clientFor(56).getCode({ address: dest! }) })
  const isContract = !!code.data && code.data !== '0x'
  const bad = !!dest && (dest === zeroAddress || BSC_TOKENS.some((x) => !isNative(x) && isAddressEqual(x.address, dest)))
  const self = !!dest && !!user && isAddressEqual(dest, user)
  const short = !!user && bal.data != null && amount > bal.data
  const busy = phase !== 'idle' && phase !== 'done'
  const ready = !!user && !!dest && !bad && amount > 0n && !short

  const send = async () => {
    if (!w.account || !w.walletClient || !dest) return
    setMsg(null)
    try {
      const ctx = { walletClient: w.walletClient, account: w.account, switchChain: w.switchChain, onPhase: setPhase }
      await ensureChain(ctx, 56)
      if ((await balanceOf(side, w.account.address)) < amount) throw new Error(tr('Your wallet does not hold that much.', '钱包余额不足。'))
      setPhase('confirming')
      const hash = isNative(tk)
        ? await w.walletClient.sendTransaction({ account: w.account.address, chain: null, to: dest, value: amount })
        : await w.walletClient.sendTransaction({ account: w.account.address, chain: null, to: tk.address, data: encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [dest as Address, amount] }) })
      setPhase('pending')
      const r = await clientFor(56).waitForTransactionReceipt({ hash, timeout: 180_000 })
      if (r.status !== 'success') throw new Error(tr('The transfer failed onchain. Nothing was sent; only gas was spent.', '转账在链上失败，资金未发出，仅消耗了 Gas。'))
      setPhase('done'); setReview(false); setText('')
      setMsg({ ok: true, hash, text: tr(`Sent ${fmt(amount, tk.decimals)} ${tk.symbol}.`, `已发送 ${fmt(amount, tk.decimals)} ${tk.symbol}。`) })
      void qc.invalidateQueries({ queryKey: ['bal'] }); void qc.invalidateQueries({ queryKey: ['spot-balances'] })
    } catch (e) { setMsg({ ok: false, text: errText(e) }) } finally { setPhase((p) => (p === 'done' ? 'done' : 'idle')) }
  }

  const label = phase === 'switching' ? tr('Switching to BNB Chain…', '切换到 BNB Chain…') : phase === 'confirming' ? tr('Confirm in your wallet…', '请在钱包中确认…') : phase === 'pending' ? tr('Waiting for BNB Chain…', '等待 BNB Chain 确认…') : tr('Send', '发送')

  return (
    <Box sx={{ ...Ct, p: { xs: 2, sm: 2.5 }, borderRadius: '16px', width: '100%', maxWidth: 480 }}>
      <ModeTabs mode="send" />
      <Box sx={{ ...field, display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 13, color: t.color.textMuted, mb: 0.5 }}><T en="Amount" zh="数量" /></Typography>
          <InputBase value={text} disabled={busy} onChange={(e) => { if (/^[0-9]*[.,]?[0-9]*$/.test(e.target.value)) setText(e.target.value.replace(',', '.')) }} placeholder="0.00" inputProps={{ inputMode: 'decimal', autoComplete: 'off', 'aria-label': tr(`Amount of ${tk.symbol}`, `${tk.symbol} 数量`) }} sx={{ width: '100%', fontSize: 28, ...num, color: short ? t.color.red : t.color.text }} />
        </Box>
        <Box component="button" type="button" disabled={busy} onClick={() => setPicking(true)} aria-label={tr(`Token: ${tk.symbol}. Change`, `代币：${tk.symbol}。更改`)} sx={{ all: 'unset', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 0.75, height: 36, pl: 0.75, pr: 1, borderRadius: '999px', background: t.color.page, border: `1px solid ${t.color.border}`, fontSize: 14, fontWeight: 600 }}>
          <Avatar src={tk.logo} alt="" sx={{ width: 24, height: 24, background: '#fff' }}>{tk.symbol[0]}</Avatar>{tk.symbol}<ChevronDownIcon size={14} />
        </Box>
      </Box>
      <Typography sx={{ mt: 0.75, mb: 1.5, fontSize: 12, color: short ? t.color.red : t.color.textLabel, ...num }}>
        {user ? <>{tr('Balance: ', '余额：')}{bal.data != null ? `${fmt(bal.data, tk.decimals)} ${tk.symbol}` : '…'}
          {bal.data != null && bal.data > 0n && !busy && <Box component="button" type="button" onClick={() => setText(formatUnits(isNative(tk) ? (bal.data! > 3n * 10n ** 15n ? bal.data! - 3n * 10n ** 15n : 0n) : bal.data!, tk.decimals))} sx={{ all: 'unset', cursor: 'pointer', ml: 1, fontWeight: 600, color: t.color.text }}>Max</Box>}</>
          : <T en="Connect a wallet to send." zh="连接钱包后即可发送。" />}
      </Typography>

      <Box sx={field}>
        <Typography component="label" htmlFor="send-to" sx={{ display: 'block', fontSize: 13, color: t.color.textMuted, mb: 0.5 }}><T en="To address on BNB Chain" zh="BNB Chain 收款地址" /></Typography>
        <InputBase id="send-to" value={to} disabled={busy} onChange={(e) => setTo(e.target.value)} placeholder="0x…" inputProps={{ spellCheck: false, autoComplete: 'off' }} sx={{ width: '100%', fontSize: 15, ...mono }} />
      </Box>
      <Box sx={{ mt: 0.75, minHeight: 20, fontSize: 12, lineHeight: 1.5 }}>
        {to.trim() && !valid && <Box sx={{ color: t.color.red }}><T en="This is not a BNB Chain address." zh="这不是有效的 BNB Chain 地址。" /></Box>}
        {bad && <Box sx={{ color: t.color.red }}><T en="That is a token contract, not a wallet. Anything sent there is lost." zh="这是代币合约而不是钱包，发送到这里的资产将会丢失。" /></Box>}
        {!bad && isContract && <Box sx={{ color: t.color.red }}><T en="This address is a contract. Only send to it if you are sure it can receive tokens." zh="该地址是合约。请确认它可以接收代币后再发送。" /></Box>}
        {self && <Box sx={{ color: t.color.textLabel }}><T en="This is your own address." zh="这是您自己的地址。" /></Box>}
      </Box>

      <Button fullWidth disabled={busy || (!!user && !ready)} onClick={() => (user ? setReview(true) : w.openWalletMenu())} sx={{ ...Bt, mt: 1.5, height: 50, fontSize: 15 } as object}>
        {!user ? tr('Connect wallet', '连接钱包') : short ? tr(`Not enough ${tk.symbol}`, `${tk.symbol} 余额不足`) : tr('Review', '核对')}
      </Button>
      {msg && (
        <Typography role={msg.ok ? 'status' : 'alert'} sx={{ mt: 1.5, fontSize: 13, color: msg.ok ? t.color.up : t.color.red }}>
          {msg.text}{msg.hash && <> <Box component="a" href={`https://bscscan.com/tx/${msg.hash}`} target="_blank" rel="noopener noreferrer" sx={{ color: t.color.text }}>BscScan ↗</Box></>}
        </Typography>
      )}

      <Dialog open={review} onClose={busy ? undefined : () => setReview(false)} aria-labelledby="send-review" slotProps={{ paper: { sx: { ...Ct, width: 400, maxWidth: 'calc(100vw - 24px)', m: 1.5, p: 2.5 } } }}>
        <Typography id="send-review" sx={{ fontSize: 17, fontWeight: 600, mb: 1.5 }}><T en="Check before sending" zh="发送前请核对" /></Typography>
        <Box sx={{ fontSize: 13, color: t.color.textMuted }}><T en="You send" zh="发送" /></Box>
        <Box sx={{ fontSize: 24, fontWeight: 600, ...num, mb: 1.5 }}>{fmt(amount, tk.decimals)} {tk.symbol}</Box>
        <Box sx={{ fontSize: 13, color: t.color.textMuted }}><T en="To" zh="收款地址" /></Box>
        <Box sx={{ ...mono, fontSize: 14, wordBreak: 'break-all', p: 1.25, mt: 0.5, borderRadius: '8px', background: t.color.tile }}>{dest}</Box>
        <Typography sx={{ mt: 1.25, fontSize: 12, lineHeight: 1.6, color: t.color.textSoft }}><T en="Check every character. Transfers on BNB Chain cannot be reversed. Send only to an address on BNB Chain; an exchange deposit address must be for the BNB Smart Chain (BEP20) network." zh="请逐字核对。BNB Chain 上的转账无法撤回。只发送到 BNB Chain 地址；交易所充值地址必须是 BNB Smart Chain (BEP20) 网络。" /></Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, mt: 2 }}>
          <Button disabled={busy} onClick={() => setReview(false)} sx={{ ...Lt, height: 46 } as object}><T en="Back" zh="返回" /></Button>
          <Button disabled={busy} onClick={() => void send()} sx={{ ...Bt, height: 46 } as object}>{label}</Button>
        </Box>
        {msg && !msg.ok && <Typography role="alert" sx={{ mt: 1.5, fontSize: 13, color: t.color.red }}>{msg.text}</Typography>}
      </Dialog>

      <Dialog open={picking} onClose={() => setPicking(false)} slotProps={{ paper: { sx: { ...Ct, width: 380, maxWidth: 'calc(100vw - 24px)', maxHeight: '75vh', m: 1.5, p: 2 } } }}>
        <Typography sx={{ fontSize: 16, fontWeight: 600, mb: 1 }}><T en="Token to send" zh="要发送的代币" /></Typography>
        <Box sx={{ overflowY: 'auto', mx: -1 }}>
          {BSC_TOKENS.map((x) => (
            <Box key={x.address} component="button" type="button" onClick={() => { setTk(x); setText(''); setPicking(false) }} sx={{ all: 'unset', boxSizing: 'border-box', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1.25, width: '100%', px: 1, py: 1, borderRadius: '8px', '&:hover, &:focus-visible': { background: t.color.hover } }}>
              <Avatar src={x.logo} alt="" sx={{ width: 30, height: 30, background: '#fff', border: `1px solid ${t.color.border}` }}>{x.symbol[0]}</Avatar>
              <Box><Box sx={{ fontSize: 14, fontWeight: 600 }}>{x.symbol}</Box><Box sx={{ fontSize: 12, color: t.color.textLabel }}>{tr(x.name, x.zh ?? x.name)}</Box></Box>
            </Box>
          ))}
        </Box>
      </Dialog>
    </Box>
  )
}
