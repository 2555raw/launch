// A live, testnet-only run of BNB Chain's open-source post-quantum ERC-4337 wallet demo, in the browser.
// The contracts and bundler are BNB Chain's demo deployment on BSC Testnet; Baoqi only provides this page.
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Box, Button, InputBase, Typography } from '@mui/material'
import { formatEther, isAddress, keccak256, parseEther, type Address } from 'viem'
import { bscTestnet } from 'viem/chains'
import { t } from '../theme/tokens'
import { Bt, Lt } from '../theme/styles'
import { Page, PageHero, Panel } from './common'
import { T } from '../lib/i18n'
import { useWallet } from '../components/wallet/WalletProvider'
import { GAS_BUDGET, PQ_TESTNET, SCHEMES, accountState, loadKey, newKey, saveKey, sendFromAccount, type PQKey, type Scheme, type Step } from '../lib/pq4337'

const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }
const input = { width: '100%', height: 40, px: 1.5, borderRadius: t.radius.input, background: t.color.hover, fontSize: 13 }
const short = (a: string) => `${a.slice(0, 10)}…${a.slice(-8)}`
const STEP: Record<Step, { en: string; zh: string }> = {
  building: { en: 'Building the UserOperation…', zh: '正在构建 UserOperation…' },
  estimating: { en: 'Asking the bundler for gas…', zh: '正在向 bundler 估算 gas…' },
  signing: { en: 'Signing with your post-quantum key…', zh: '正在用抗量子密钥签名…' },
  submitting: { en: 'Sending to the bundler…', zh: '正在发送到 bundler…' },
  waiting: { en: 'Waiting for BSC Testnet…', zh: '正在等待 BSC 测试网确认…' },
}
const tx = (h: string) => `${PQ_TESTNET.explorer}/tx/${h}`
const addr = (a: string) => `${PQ_TESTNET.explorer}/address/${a}`
const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Box component="a" href={href} target="_blank" rel="noopener noreferrer" sx={{ color: t.color.text }}>{children}</Box>
)

export default function PqWalletDemoPage() {
  const wallet = useWallet()
  const { account, openWalletMenu } = wallet
  const [key, setKey] = useState<PQKey | null>(() => loadKey())
  const [scheme, setScheme] = useState<Scheme>('ml-dsa-65')
  const [making, setMaking] = useState(false)
  const [st, setSt] = useState<{ address: Address; balance: bigint; deployed: boolean } | null>(null)
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [funding, setFunding] = useState<{ busy: boolean; hash?: string; error?: string }>({ busy: false })
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('0.001')
  const [run, setRun] = useState<{ step?: Step; error?: string; done?: Awaited<ReturnType<typeof sendFromAccount>> }>({})

  const refresh = useCallback(async () => {
    if (!key) return
    try { setSt(await accountState(key)); setLoadErr(null) } catch (e) { setLoadErr((e as Error).message.slice(0, 160)) }
  }, [key])
  useEffect(() => {
    if (!key) { setSt(null); return }
    refresh()
    const id = window.setInterval(refresh, 6000)
    return () => window.clearInterval(id)
  }, [key, refresh])

  const make = () => {
    setMaking(true)
    // Let the button repaint before the key generation blocks the thread (SLH-DSA takes about a second).
    window.setTimeout(() => { const k = newKey(scheme); saveKey(k); setKey(k); setRun({}); setFunding({ busy: false }); setMaking(false) }, 30)
  }

  const fund = async () => {
    if (!account || !wallet.walletClient) return openWalletMenu()
    if (!st) return
    setFunding({ busy: true })
    try {
      await wallet.switchChain(97, { name: 'BNB Smart Chain Testnet', rpcUrls: [PQ_TESTNET.rpc], nativeCurrency: { name: 'tBNB', symbol: 'tBNB', decimals: 18 }, blockExplorerUrls: [PQ_TESTNET.explorer] })
      const hash = await wallet.walletClient.sendTransaction({ account: account.address, chain: bscTestnet, to: st.address, value: GAS_BUDGET + parseEther('0.001') })
      setFunding({ busy: false, hash })
    } catch (e) {
      setFunding({ busy: false, error: ((e as { shortMessage?: string }).shortMessage ?? (e as Error).message).slice(0, 160) })
    }
  }

  const amt = (() => { try { return amount ? parseEther(amount) : 0n } catch { return 0n } })()
  const busy = !!run.step
  const send = async () => {
    if (!key || !isAddress(to) || amt === 0n) return
    setRun({ step: 'building' })
    try {
      const done = await sendFromAccount(key, to, amt, (step) => setRun({ step }))
      setRun({ done })
      refresh()
    } catch (e) {
      const m = (e as { shortMessage?: string; details?: string }).details ?? (e as { shortMessage?: string }).shortMessage ?? (e as Error).message
      setRun({ error: m.replace(/0x[0-9a-f]{65,}/gi, '[hex]').slice(0, 220) })
    }
  }
  const lowFunds = st ? st.balance < amt + GAS_BUDGET / 4n : true

  return (
    <Page maxWidth={860}>
      <PageHero
        label={<T en="BNB Chain demo · BSC Testnet" zh="BNB Chain 演示 · BSC 测试网" />}
        title={<T en="Post-quantum wallet demo" zh="抗量子钱包演示" />}
        lead={<T
          en="Create a smart account on BSC Testnet that only moves with a post-quantum signature, then send tBNB from it. The key is made in this browser; the account checks every transfer with BSC's new ML-DSA-65 or SLH-DSA verifier."
          zh="在 BSC 测试网上创建一个只能用抗量子签名转账的智能账户，然后用它发送 tBNB。密钥在本浏览器中生成，账户通过 BSC 新的 ML-DSA-65 或 SLH-DSA 验证器检查每一笔转账。"
        />}
      />

      <Panel sx={{ p: { xs: 2.5, md: 3 }, display: 'grid', gap: 1 }}>
        <Typography sx={{ fontSize: 14, color: t.color.textMuted }}>
          <T
            en={<>This runs BNB Chain's open-source <A href={PQ_TESTNET.source}>erc4337-pqc-wallet-demo</A> against their demo contracts and bundler on BSC Testnet (chain 97). Baoqi only provides this page and is not affiliated with BNB Chain. Testnet only: test BNB has no value. Never send real BNB to these addresses.</>}
            zh={<>本页面调用 BNB Chain 开源的 <A href={PQ_TESTNET.source}>erc4337-pqc-wallet-demo</A>，使用其部署在 BSC 测试网（链 ID 97）上的演示合约和 bundler。宝启仅提供此页面，与 BNB Chain 无任何关联。仅限测试网：测试 BNB 没有价值，切勿向这些地址发送真实 BNB。</>}
          />
        </Typography>
      </Panel>

      {/* 1. Key */}
      <Panel sx={{ p: { xs: 3, md: 4 }, mt: 3, display: 'grid', gap: 2 }}>
        <Typography component="h2" sx={{ fontSize: 16, fontWeight: 500 }}><T en="1. Generate a post-quantum key" zh="1. 生成抗量子密钥" /></Typography>
        {key ? (
          <>
            <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
              <Box>
                <Typography sx={{ ...t.type.overline, color: t.color.textLabel }}><T en="Scheme" zh="算法" /></Typography>
                <Typography sx={{ fontSize: 16 }}>{SCHEMES[key.scheme].label} <Box component="span" sx={{ color: t.color.textMuted, fontSize: 13 }}>({SCHEMES[key.scheme].family})</Box></Typography>
              </Box>
              <Box>
                <Typography sx={{ ...t.type.overline, color: t.color.textLabel }}><T en="Public key" zh="公钥" /></Typography>
                <Typography sx={{ fontSize: 16 }}>{SCHEMES[key.scheme].pk.toLocaleString()} bytes</Typography>
              </Box>
              <Box>
                <Typography sx={{ ...t.type.overline, color: t.color.textLabel }}><T en="Signature" zh="签名" /></Typography>
                <Typography sx={{ fontSize: 16 }}>{SCHEMES[key.scheme].sig.toLocaleString()} bytes</Typography>
              </Box>
            </Box>
            <Box>
              <Typography sx={{ ...t.type.overline, color: t.color.textLabel }}><T en="Key hash stored in the account" zh="账户中保存的公钥哈希" /></Typography>
              <Box className="notranslate" translate="no" sx={{ ...mono, fontSize: 12, wordBreak: 'break-all' }}>{keccak256(key.publicKey)}</Box>
            </Box>
            <Typography sx={{ fontSize: 13, color: t.color.textMuted }}><T en="The key is kept in this browser so a reload does not lose your testnet account. It is a demo key: do not use it for anything else." zh="密钥保存在本浏览器中，刷新页面不会丢失测试网账户。这是演示密钥，请勿用于其他用途。" /></Typography>
            <Box><Button disabled={busy} onClick={() => { if (confirm('Remove this demo key? Any tBNB left in its account stays there.')) { saveKey(null); setKey(null); setRun({}); setFunding({ busy: false }) } }} sx={{ ...Lt, height: 36 }}><T en="Start over with a new key" zh="重新生成新密钥" /></Button></Box>
          </>
        ) : (
          <>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {(Object.keys(SCHEMES) as Scheme[]).map((s) => (
                <Button key={s} onClick={() => setScheme(s)} aria-pressed={scheme === s} sx={{ ...(scheme === s ? Bt : Lt), height: 40, px: 2 }}>
                  {SCHEMES[s].label}&nbsp;<Box component="span" sx={{ opacity: 0.7, fontWeight: 400 }}>· {SCHEMES[s].family}</Box>
                </Button>
              ))}
            </Box>
            <Typography sx={{ fontSize: 13, color: t.color.textMuted }}>
              <T
                en={scheme === 'ml-dsa-65' ? 'ML-DSA-65 (FIPS 204): smaller signatures, faster to sign. Checked by the precompile at 0x71.' : 'SLH-DSA-SHA2-128s (FIPS 205): security rests only on SHA-2; bigger signatures and about a second to sign. Checked by the precompile at 0x72.'}
                zh={scheme === 'ml-dsa-65' ? 'ML-DSA-65（FIPS 204）：签名更小，签名速度更快。由 0x71 预编译合约验证。' : 'SLH-DSA-SHA2-128s（FIPS 205）：安全性只依赖 SHA-2；签名更大，签名约需一秒。由 0x72 预编译合约验证。'}
              />
            </Typography>
            <Box><Button disabled={making} onClick={make} sx={{ ...Bt, height: 40 }}>{making ? <T en="Generating…" zh="生成中…" /> : <T en="Generate key in this browser" zh="在本浏览器中生成密钥" />}</Button></Box>
          </>
        )}
      </Panel>

      {/* 2. Account + funding */}
      {key && (
        <Panel sx={{ p: { xs: 3, md: 4 }, mt: 3, display: 'grid', gap: 2 }}>
          <Typography component="h2" sx={{ fontSize: 16, fontWeight: 500 }}><T en="2. Your account address, and fund it" zh="2. 你的账户地址，并为其充值" /></Typography>
          {loadErr && <Typography role="alert" sx={{ fontSize: 13, color: t.color.red }}>{loadErr}</Typography>}
          {st ? (
            <>
              <Typography sx={{ fontSize: 14, color: t.color.textMuted }}><T en="Predicted with CREATE2 from the factory. It can receive tBNB before the contract exists; the first transfer deploys it." zh="由工厂合约通过 CREATE2 预先计算。合约部署前即可接收 tBNB，第一次转账时会同时部署。" /></Typography>
              <Box className="notranslate" translate="no" sx={{ ...mono, fontSize: 14, p: 1.5, borderRadius: '10px', background: t.color.hover, wordBreak: 'break-all' }}>{st.address}</Box>
              <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                <Box>
                  <Typography sx={{ ...t.type.overline, color: t.color.textLabel }}><T en="Balance" zh="余额" /></Typography>
                  <Typography sx={{ fontSize: 22 }}>{Number(formatEther(st.balance)).toLocaleString(undefined, { maximumFractionDigits: 6 })} tBNB</Typography>
                </Box>
                <Box>
                  <Typography sx={{ ...t.type.overline, color: t.color.textLabel }}><T en="Contract" zh="合约" /></Typography>
                  <Typography sx={{ fontSize: 22, color: st.deployed ? t.color.up : t.color.text }}>{st.deployed ? <T en="Deployed" zh="已部署" /> : <T en="Not yet" zh="尚未部署" />}</Typography>
                </Box>
              </Box>
              <Typography sx={{ fontSize: 13, color: t.color.textMuted }}><T en="Send it about 0.021 tBNB: 0.02 for gas and 0.001 to transfer." zh="请向其转入约 0.021 tBNB：0.02 用于 gas，0.001 用于转账。" /></Typography>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <Button disabled={funding.busy} onClick={fund} sx={{ ...Bt, height: 40 }}>{account ? <T en="Send 0.021 tBNB from my wallet" zh="从我的钱包转入 0.021 tBNB" /> : <T en="Connect wallet to fund" zh="连接钱包充值" />}</Button>
                <Button component="a" href={PQ_TESTNET.faucet} target="_blank" rel="noopener noreferrer" sx={{ ...Lt, height: 40 }}><T en="Get tBNB from the faucet" zh="从水龙头领取 tBNB" /></Button>
                <Button onClick={() => navigator.clipboard?.writeText(st.address)} sx={{ ...Lt, height: 40 }}><T en="Copy address" zh="复制地址" /></Button>
                <Button component="a" href={addr(st.address)} target="_blank" rel="noopener noreferrer" sx={{ ...Lt, height: 40 }}>BscScan</Button>
              </Box>
              {funding.busy && <Typography sx={{ fontSize: 13, color: t.color.textMuted }}><T en="Confirm in your wallet…" zh="请在钱包中确认…" /></Typography>}
              {funding.error && <Typography role="alert" sx={{ fontSize: 13, color: t.color.red }}>{funding.error}</Typography>}
              {funding.hash && <Typography sx={{ fontSize: 13 }}><T en="Funding sent." zh="充值已发送。" /> <A href={tx(funding.hash)}><T en="View on BscScan" zh="在 BscScan 查看" /></A></Typography>}
            </>
          ) : !loadErr && <Typography sx={{ fontSize: 13, color: t.color.textMuted }}><T en="Reading BSC Testnet…" zh="正在读取 BSC 测试网…" /></Typography>}
        </Panel>
      )}

      {/* 3. Send */}
      {key && st && (
        <Panel sx={{ p: { xs: 3, md: 4 }, mt: 3, display: 'grid', gap: 2 }}>
          <Typography component="h2" sx={{ fontSize: 16, fontWeight: 500 }}><T en="3. Send tBNB with a post-quantum signature" zh="3. 用抗量子签名发送 tBNB" /></Typography>
          <Typography sx={{ fontSize: 14, color: t.color.textMuted }}>
            {st.deployed
              ? <T en="Your browser signs an ERC-4337 UserOperation with the post-quantum key; the bundler submits it and the account checks the signature on chain." zh="浏览器用抗量子密钥签署 ERC-4337 UserOperation；bundler 提交上链，账户在链上验证签名。" />
              : <T en="The first UserOperation deploys the account and sends in one go. Your browser signs it with the post-quantum key; the bundler submits it." zh="第一个 UserOperation 会同时部署账户并完成转账。浏览器用抗量子密钥签名，由 bundler 提交。" />}
          </Typography>
          <InputBase value={to} onChange={(e) => setTo(e.target.value.trim())} placeholder="Recipient (0x…)" inputProps={{ 'aria-label': 'Recipient address', spellCheck: false }} sx={{ ...input, ...mono }} />
          <InputBase value={amount} onChange={(e) => setAmount(e.target.value.replace(',', '.'))} placeholder="Amount in tBNB" inputProps={{ 'aria-label': 'Amount in tBNB', inputMode: 'decimal' }} sx={input} />
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button disabled={busy || !isAddress(to) || amt === 0n || lowFunds} onClick={send} sx={{ ...Bt, height: 40 }}><T en="Sign post-quantum and send" zh="抗量子签名并发送" /></Button>
            {account && <Button disabled={busy} onClick={() => setTo(account.address)} sx={{ ...Lt, height: 40 }}><T en="To my wallet" zh="发到我的钱包" /></Button>}
          </Box>
          {lowFunds && !busy && <Typography sx={{ fontSize: 13, color: t.color.textMuted }}><T en="Fund the account first (step 2)." zh="请先为账户充值（第 2 步）。" /></Typography>}
          {run.step && <Typography sx={{ fontSize: 13, color: t.color.textMuted }}><T en={STEP[run.step].en} zh={STEP[run.step].zh} /></Typography>}
          {run.error && <Typography role="alert" sx={{ fontSize: 13, color: t.color.red, wordBreak: 'break-word' }}>{run.error}</Typography>}
          {run.done && (
            <Box sx={{ display: 'grid', gap: 0.75, p: 2, borderRadius: '10px', background: t.color.hover }}>
              <Typography sx={{ fontSize: 14, fontWeight: 500, color: t.color.up }}><T en="Sent with a post-quantum signature" zh="已用抗量子签名发送" /></Typography>
              {run.done.deployedNow && <Typography sx={{ fontSize: 13 }}><T en="The account was deployed in the same operation." zh="账户已在同一操作中部署。" /></Typography>}
              <Typography sx={{ fontSize: 13 }}><T en="Signature field" zh="签名字段" />: {run.done.sigBytes.toLocaleString()} bytes</Typography>
              <Typography sx={{ fontSize: 13 }}>UserOperation: <Box component="span" className="notranslate" translate="no" sx={mono}>{short(run.done.opHash)}</Box></Typography>
              <Typography sx={{ fontSize: 13 }}><A href={tx(run.done.txHash)}><T en="Transaction on BscScan" zh="在 BscScan 查看交易" /></A></Typography>
            </Box>
          )}
        </Panel>
      )}

      <Panel sx={{ p: { xs: 3, md: 4 }, mt: 3, display: 'grid', gap: 1.25 }}>
        <Typography component="h2" sx={{ fontSize: 15, fontWeight: 500 }}><T en="How it works" zh="工作原理" /></Typography>
        <Typography sx={{ fontSize: 14, color: t.color.textMuted }}>
          <T
            en="After the Hooke hardfork, BSC Testnet has two precompiles that verify post-quantum signatures: ML-DSA-65 at 0x71 and SLH-DSA-SHA2-128s at 0x72. The account contract stores only the keccak256 hash of your public key. Each UserOperation carries the public key followed by the signature over EntryPoint's userOpHash; the account checks the hash, then asks the precompile to verify. No ECDSA key can move the funds."
            zh="Hooke 硬分叉之后，BSC 测试网新增两个验证抗量子签名的预编译合约：0x71 上的 ML-DSA-65 和 0x72 上的 SLH-DSA-SHA2-128s。账户合约只保存公钥的 keccak256 哈希。每个 UserOperation 携带公钥以及对 EntryPoint userOpHash 的签名；账户先核对哈希，再调用预编译合约验证。任何 ECDSA 密钥都无法动用资金。"
          />
        </Typography>
        <Typography sx={{ fontSize: 14, color: t.color.textMuted }}>
          <T
            en={<>Contracts used: EntryPoint v0.8 <A href={addr(PQ_TESTNET.entryPoint)}>{short(PQ_TESTNET.entryPoint)}</A>, PQAccountFactory <A href={addr(PQ_TESTNET.factory)}>{short(PQ_TESTNET.factory)}</A>, and NodeReal's MegaFuel testnet bundler, all as published in BNB Chain's repository. They are a demo deployment and are not audited.</>}
            zh={<>使用的合约：EntryPoint v0.8 <A href={addr(PQ_TESTNET.entryPoint)}>{short(PQ_TESTNET.entryPoint)}</A>、PQAccountFactory <A href={addr(PQ_TESTNET.factory)}>{short(PQ_TESTNET.factory)}</A>，以及 NodeReal 的 MegaFuel 测试网 bundler，均来自 BNB Chain 仓库公布的信息。它们是演示部署，未经审计。</>}
          />
        </Typography>
        <Typography sx={{ fontSize: 14, display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          <A href={PQ_TESTNET.source}><T en="Source code on GitHub" zh="GitHub 源代码" /></A><A href="https://x.com/BNBCHAIN/status/2134969041462907029"><T en="BNB Chain's announcement" zh="BNB Chain 的公告" /></A> · <Box component={Link} to="/quantum" sx={{ color: t.color.text }}><T en="Back to Quantum security" zh="返回量子安全" /></Box>
        </Typography>
      </Panel>
    </Page>
  )
}
