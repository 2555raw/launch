// Quantum check: is this wallet's public key already on a blockchain, and what sits behind it?
// Everything is read in the browser from public nodes; Xenetra stores nothing.
import { useEffect, useState, type ReactNode } from 'react'
import { Box, Button, InputBase, Typography } from '@mui/material'
import { Link, useSearchParams } from 'react-router-dom'
import { erc20Abi, formatUnits, getAddress, isAddress, zeroAddress, type Address } from 'viem'
import { t } from '../theme/tokens'
import { Bt, Lt } from '../theme/styles'
import { Page, PageHero, Panel } from '../components/ui'
import { T, tr } from '../lib/i18n'
import { useWallet } from '../components/WalletProvider'
import { BSC_TOKENS, CHAINS, clientFor } from '../lib/chains'

type Kind = 'exposed' | 'fresh' | 'contract' | 'delegated'
type Result = { address: Address; kind: Kind; sent: { name: string; zh: string; n: number }[]; failed: string[]; holdings: { symbol: string; logo: string; amount: number }[] }

async function check(address: Address): Promise<Result> {
  const code = await clientFor(56).getCode({ address }).catch(() => undefined)
  const counts = await Promise.all(CHAINS.map(async (c) => {
    try { return { c, n: await clientFor(c.id).getTransactionCount({ address }) } } catch { return { c, n: -1 } }
  }))
  const sent = counts.filter((x) => x.n > 0).map((x) => ({ name: x.c.name, zh: x.c.zh, n: x.n }))
  const failed = counts.filter((x) => x.n < 0).map((x) => x.c.name)
  const isCode = !!code && code !== '0x'
  const kind: Kind = isCode ? (code.toLowerCase().startsWith('0xef0100') ? 'delegated' : 'contract') : sent.length ? 'exposed' : 'fresh'
  const bsc = clientFor(56)
  const bals = await Promise.all(BSC_TOKENS.map(async (tk) => {
    try {
      const raw = tk.address === zeroAddress ? await bsc.getBalance({ address }) : await bsc.readContract({ address: tk.address, abi: erc20Abi, functionName: 'balanceOf', args: [address] })
      return { symbol: tk.symbol, logo: tk.logo, amount: +formatUnits(raw, tk.decimals) }
    } catch { return { symbol: tk.symbol, logo: tk.logo, amount: 0 } }
  }))
  return { address, kind, sent, failed, holdings: bals.filter((b) => b.amount > 0) }
}

const fmt = (n: number) => n >= 1000 ? n.toLocaleString('en-US', { maximumFractionDigits: 0 }) : n >= 1 ? n.toLocaleString('en-US', { maximumFractionDigits: 2 }) : n.toPrecision(3)
const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' } as const

const VERDICT: Record<Kind, { tone: 'warn' | 'ok' | 'info'; en: string; zh: string; body: [string, string] }> = {
  exposed: { tone: 'warn', en: 'Public key exposed', zh: '公钥已暴露', body: [
    'This address has signed transactions, so its public key is written on-chain. Today no computer can turn that key back into your private key. A large enough quantum computer, running Shor’s algorithm, could. Nobody has one yet, but the record stays public forever.',
    '该地址已签署过交易，因此其公钥已写在链上。目前没有任何计算机能由此推算出您的私钥，但足够大的量子计算机运行 Shor 算法就可以。现在还没有人拥有这样的计算机，但链上记录会永久公开。'] },
  fresh: { tone: 'ok', en: 'Public key not exposed yet', zh: '公钥尚未暴露', body: [
    'This address has never sent a transaction on the chains we checked, so only a hash of its public key is known. That hash is believed to hold up against quantum computers. The first transaction it signs will reveal the key.',
    '在我们检查的链上，该地址从未发送过交易，因此外界只知道其公钥的哈希值，而该哈希被认为能抵御量子计算机。它签署第一笔交易时，公钥就会暴露。'] },
  contract: { tone: 'info', en: 'This is a contract', zh: '这是一个合约', body: [
    'A contract has no private key of its own. Its safety depends on the keys that control it, such as the owners of a multisig: check those addresses here.',
    '合约本身没有私钥，其安全性取决于控制它的密钥（例如多签钱包的所有者）。请在此检查那些地址。'] },
  delegated: { tone: 'warn', en: 'Delegated wallet (EIP-7702)', zh: '委托钱包（EIP-7702）', body: [
    'This wallet runs smart-account code, but its original key can still sign for it, and that key was revealed when the delegation was signed. It has the same quantum exposure as an ordinary wallet that has sent transactions.',
    '该钱包运行智能账户代码，但原始密钥仍可为其签名，并且在签署委托时已暴露。它与发送过交易的普通钱包面临相同的量子风险。'] },
}
const TONE = { warn: { bg: 'rgba(232,163,23,.12)', fg: '#B7791F', dot: '#E8A317' }, ok: { bg: 'rgba(40,180,120,.12)', fg: '#1F8A5B', dot: '#28B478' }, info: { bg: 'rgba(80,140,230,.12)', fg: '#2F6FCB', dot: '#508CE6' } }

function Card({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <Panel sx={{ p: { xs: 2, md: 2.5 } }}>
      <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600, mb: 1.25 }}>{title}</Typography>
      <Box sx={{ fontSize: 14, lineHeight: 1.6, color: t.color.textSoft }}>{children}</Box>
    </Panel>
  )
}

export default function QuantumPage() {
  const w = useWallet()
  const [params, setParams] = useSearchParams()
  const [input, setInput] = useState(params.get('a') ?? '')
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<Result | null>(null)
  const [err, setErr] = useState('')

  const run = async (raw: string) => {
    const a = raw.trim()
    setErr(''); setRes(null)
    if (!isAddress(a, { strict: false })) { setErr(tr('That is not a valid address. It starts with 0x and has 40 more characters.', '地址无效。地址以 0x 开头，后面跟 40 个字符。')); return }
    const address = getAddress(a)
    setParams({ a: address }, { replace: true }); setBusy(true)
    try { setRes(await check(address)) } catch { setErr(tr('Could not reach BNB Chain. Try again in a moment.', '无法连接 BNB Chain，请稍后重试。')) } finally { setBusy(false) }
  }
  // A shared link (?a=0x…) checks straight away.
  useEffect(() => { const a = params.get('a'); if (a) void run(a) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const mine = w.account?.address

  const v = res && VERDICT[res.kind], tone = v && TONE[v.tone]
  return (
    <Page>
      <PageHero
        title={<T en="Quantum check" zh="量子检测" />}
        lead={<T en="See whether a wallet’s public key is already on-chain, where a future quantum computer could attack it, and what that wallet holds on BNB Chain." zh="查看钱包公钥是否已在链上公开（未来的量子计算机可能借此发起攻击），以及该钱包在 BNB Chain 上持有的资产。" />}
      />
      <Box sx={{ maxWidth: 860, display: 'grid', gap: 2, pb: 6 }}>
        <Panel sx={{ p: { xs: 2, md: 2.5 } }}>
          <Box component="form" onSubmit={(e) => { e.preventDefault(); void run(input) }} sx={{ display: 'flex', gap: 1, flexWrap: { xs: 'wrap', sm: 'nowrap' } }}>
            <InputBase value={input} onChange={(e) => setInput(e.target.value)} placeholder="0x…" inputProps={{ 'aria-label': tr('Wallet address', '钱包地址'), spellCheck: false, autoComplete: 'off' }} sx={{ ...mono, flex: 1, minWidth: 0, width: { xs: '100%', sm: 'auto' }, height: 46, px: 2, borderRadius: t.radius.input, background: t.color.tile, fontSize: 15 }} />
            <Button type="submit" disabled={busy} sx={{ ...Bt, height: 46, px: 2.5, fontSize: 15 } as object}>{busy ? tr('Checking…', '检测中…') : tr('Check', '检测')}</Button>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, mt: 1.25, flexWrap: 'wrap', alignItems: 'center' }}>
            {mine
              ? <Button onClick={() => { setInput(mine); void run(mine) }} sx={{ ...Lt, height: 34, px: 1.5, fontSize: 13 } as object}><T en="Check my connected wallet" zh="检测我已连接的钱包" /></Button>
              : <Button onClick={w.openWalletMenu} sx={{ ...Lt, height: 34, px: 1.5, fontSize: 13 } as object}><T en="Connect a wallet to check it" zh="连接钱包进行检测" /></Button>}
            <Typography sx={{ fontSize: 12, color: t.color.textLabel }}><T en="Read-only. Nothing is signed, sent or stored." zh="只读操作。不会签名、发送或存储任何内容。" /></Typography>
          </Box>
          {err && <Typography role="alert" sx={{ mt: 1.25, fontSize: 14, color: t.color.red }}>{err}</Typography>}
        </Panel>

        {res && v && tone && <>
          <Panel sx={{ p: { xs: 2, md: 2.5 }, background: tone.bg, borderColor: 'transparent' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ width: 10, height: 10, borderRadius: '50%', background: tone.dot, flex: 'none' }} />
              <Typography component="h2" sx={{ fontSize: 20, fontWeight: 600, color: tone.fg }}><T en={v.en} zh={v.zh} /></Typography>
            </Box>
            <Typography sx={{ ...mono, mt: 0.75, fontSize: 13, color: t.color.textMuted, wordBreak: 'break-all' }}>{res.address}</Typography>
            <Typography sx={{ mt: 1.25, fontSize: 15, lineHeight: 1.6, color: t.color.text }}>{tr(...v.body)}</Typography>
            {res.sent.length > 0 && <Typography sx={{ mt: 1.25, fontSize: 13, color: t.color.textMuted }}>
              <T en="Transactions sent: " zh="已发送交易：" />{res.sent.map((s) => `${tr(s.name, s.zh)} ${s.n}`).join(' · ')}
            </Typography>}
            {res.failed.length > 0 && <Typography sx={{ mt: 0.5, fontSize: 12, color: t.color.textLabel }}>
              <T en="Could not check: " zh="无法检测：" />{res.failed.join(', ')}
            </Typography>}
          </Panel>

          <Card title={<T en="Held at this address on BNB Chain" zh="该地址在 BNB Chain 上的资产" />}>
            {res.holdings.length === 0
              ? <T en="Nothing we track: no BNB, stablecoins or share tokens." zh="未发现我们追踪的资产：没有 BNB、稳定币或股票代币。" />
              : <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, 1fr)' }, gap: 1 }}>
                  {res.holdings.map((h) => (
                    <Box key={h.symbol} sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.25, borderRadius: '10px', background: t.color.tile }}>
                      <Box component="img" src={h.logo} alt="" sx={{ width: 22, height: 22, borderRadius: '50%' }} />
                      <Box sx={{ minWidth: 0 }}><Box sx={{ fontSize: 13, color: t.color.textMuted }}>{h.symbol}</Box><Box sx={{ fontSize: 15, fontWeight: 600, color: t.color.text, fontVariantNumeric: 'tabular-nums' }}>{fmt(h.amount)}</Box></Box>
                    </Box>
                  ))}
                </Box>}
          </Card>

          <Card title={<T en="What you can do now" zh="现在可以做什么" />}>
            <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 0.75 }}>
              {res.kind === 'fresh'
                ? <>
                    <li><T en="Keep this address for holding only: receive into it, and send from it as rarely as you can." zh="将此地址仅用于存放：只接收转入，尽量少从中转出。" /></li>
                    <li><T en="When you must spend, move everything you are keeping to another fresh address in the same step." zh="必须转出时，在同一步中把要保留的资产全部转到另一个全新地址。" /></li>
                  </>
                : <>
                    <li><T en="For savings you plan to hold for years, use a fresh address that has never sent a transaction, and only receive into it." zh="对于计划长期持有的资产，使用一个从未发送过交易的全新地址，并且只向其中转入。" /></li>
                    <li><T en="Keep this address for everyday use. There is no urgency: no quantum computer can attack it today." zh="此地址可继续日常使用，无需着急：目前没有量子计算机能攻击它。" /></li>
                  </>}
              <li><T en="Never type your seed phrase into any site that offers to “check” or “protect” it, this one included." zh="切勿在任何声称可以“检测”或“保护”助记词的网站输入助记词，包括本站。" /></li>
            </Box>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 1.75 }}>
              <Button component={Link} to="/chat?agent=quantum" sx={{ ...Bt, height: 38, px: 2, fontSize: 14 } as object}><T en="Ask the Quantum agent" zh="询问量子智能体" /></Button>
              <Button component="a" href={`https://bscscan.com/address/${res.address}`} target="_blank" rel="noopener noreferrer" sx={{ ...Lt, height: 38, px: 2, fontSize: 14 } as object}>BscScan ↗</Button>
            </Box>
          </Card>
        </>}

        <Card title={<T en="How this check works" zh="检测原理" />}>
          <Box sx={{ display: 'grid', gap: 1 }}>
            <span><T en="An EVM wallet is an ECDSA key pair. Your address is only a hash of the public key, but the first transaction you sign puts the full public key on-chain. Shor’s algorithm on a large quantum computer could derive the private key from it." zh="EVM 钱包是一对 ECDSA 密钥。地址只是公钥的哈希值，但您签署的第一笔交易会把完整公钥写到链上。在大型量子计算机上运行 Shor 算法，可以由公钥推算出私钥。" /></span>
            <span><T en="We count the transactions sent from the address on BNB Chain, Ethereum, Arbitrum, Base, Optimism and Polygon, since the same key is used on all of them. A signature on any other chain, or an off-chain signed message, would also reveal it, and we cannot see those." zh="我们统计该地址在 BNB Chain、以太坊、Arbitrum、Base、Optimism 和 Polygon 上发送的交易数，因为同一密钥在这些链上通用。在其他链上的签名或链下签名消息同样会暴露公钥，而这些我们无法查到。" /></span>
            <span><T en="Your browser asks public BNB Chain and EVM nodes directly. Xenetra does not receive or store the address." zh="由您的浏览器直接查询公共 BNB Chain 和 EVM 节点。先拓不会接收或存储该地址。" /></span>
          </Box>
        </Card>
      </Box>
    </Page>
  )
}
