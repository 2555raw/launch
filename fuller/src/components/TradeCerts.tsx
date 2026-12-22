// Every filled open or close made on Xenetra gets an ML-DSA-65 receipt; this lists them, newest first.
import { Box, Button, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import type { Address } from 'viem'
import { t } from '../theme/tokens'
import { Lt } from '../theme/styles'
import { T, tr } from '../lib/i18n'
import { marketOf } from '../lib/aster'
import { price } from '../lib/perpFormat'
import { downloadTradeCert, loadTradeCerts, pqFingerprint, pqLinked, pqPublicKey } from '../lib/tradeCert'

const num = { fontVariantNumeric: 'tabular-nums' } as const
const act = { all: 'unset', cursor: 'pointer', textDecoration: 'underline', '&:focus-visible': { outline: `2px solid ${t.color.accent}` } } as const

export function TradeCerts({ user, linking, link }: { user: Address; linking: boolean; link: () => void }) {
  const list = loadTradeCerts(user)
  const linked = pqLinked(user)
  const cell = { ...num, py: 1.1, pr: 2, textAlign: 'left', whiteSpace: 'nowrap', borderTop: `1px solid ${t.color.border}` } as const
  return (
    <Box sx={{ mt: 1.25 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, p: 1.5, borderRadius: '10px', background: t.color.tile, fontSize: 13 }}>
        <Box component="span" sx={{ fontWeight: 600 }}><T en="Your post-quantum key" zh="您的抗量子密钥" /></Box>
        <Box component="span" sx={{ fontFamily: 'ui-monospace, Menlo, monospace', color: t.color.textMuted }}>ML-DSA-65 · {pqFingerprint(pqPublicKey(user))}</Box>
        {linked ? <Box component="span" sx={{ color: t.color.up }}>✓ <T en="Linked to your wallet" zh="已绑定钱包" /></Box>
          : <Button disabled={linking} onClick={link} sx={{ ...Lt, height: 30, fontSize: 13, px: 1.5 } as object}>{linking ? <T en="Confirm in your wallet…" zh="请在钱包中确认…" /> : <T en="Link to wallet (free)" zh="绑定钱包（免费）" />}</Button>}
        <Box component={Link} to="/launch#verify" sx={{ ml: 'auto', color: t.color.text }}><T en="Check a certificate" zh="验证证书" /></Box>
      </Box>
      {list.length ? (
        <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, mt: 1 }}>
          <tbody>{list.map((c) => {
            const pm = marketOf(c.terms.symbol)
            return (
              <tr key={c.terms.orderId + c.terms.action}>
                <Box component="td" sx={cell}>{new Date(c.terms.time).toLocaleString(tr('en-US', 'zh-CN'), { dateStyle: 'medium', timeStyle: 'short' })}</Box>
                <Box component="td" sx={{ ...cell, fontWeight: 600 }}>{pm ? tr(pm.name, pm.zh) : c.terms.symbol}</Box>
                <Box component="td" sx={{ ...cell, color: c.terms.side === 'LONG' ? t.color.up : t.color.red }}>{c.terms.action === 'open' ? tr('Open', '开') : tr('Close', '平')} {c.terms.side === 'LONG' ? tr('long', '多') : tr('short', '空')}</Box>
                <Box component="td" sx={cell}>{c.terms.qty} @ {price(+c.terms.price)}</Box>
                <Box component="td" sx={{ ...cell, pr: 0, textAlign: 'right' }}>
                  <Box component="button" type="button" onClick={() => void navigator.clipboard.writeText(JSON.stringify(c, null, 2))} sx={{ ...act, mr: 2 }}><T en="Copy" zh="复制" /></Box>
                  <Box component="button" type="button" onClick={() => downloadTradeCert(c)} sx={act}><T en="Download" zh="下载" /></Box>
                </Box>
              </tr>
            )
          })}</tbody>
        </Box>
      ) : <Typography sx={{ fontSize: 14, color: t.color.textMuted, py: 3 }}><T en="Each long, short or close that fills here gets a receipt signed with your post-quantum key. None yet." zh="在这里成交的每笔开多、开空或平仓都会获得由您的抗量子密钥签名的收据。暂无。" /></Typography>}
    </Box>
  )
}
