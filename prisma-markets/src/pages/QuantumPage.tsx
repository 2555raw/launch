import { T } from '../lib/i18n'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { VAULT_ADDRESS } from '../lib/quantumVault'
import { Box, Button, Typography } from '@mui/material'
import { createPublicClient, http, isAddress, type Address, type Chain } from 'viem'
import { arbitrum, base, bsc, mainnet, optimism, polygon } from 'viem/chains'
import { BRAND, t } from '../theme/tokens'
import { Bt, In, Lt } from '../theme/styles'
import { Page, PageHero } from './common'
import { usePq, verifiedJson } from '../lib/pq'
import { channelStats, pqPost } from '../lib/pqChannel'
import { secureStatus } from '../lib/secureStore'
import { pub } from '../lib/base'
import { useWallet } from '../components/wallet/WalletProvider'
import { ShieldIcon } from '../components/icons'

// Quantum security: what the quantum threat means for a crypto wallet, what Baoqi does about it today
// (post-quantum signatures on all of its data, verified live in the browser), a checker that shows whether
// a wallet's public key is already exposed on-chain, and the roadmap.

const CHAINS: { chain: Chain; rpc?: string }[] = [
  { chain: mainnet, rpc: 'https://ethereum-rpc.publicnode.com' },
  { chain: base, rpc: 'https://base-rpc.publicnode.com' },
  { chain: arbitrum, rpc: 'https://arbitrum-one-rpc.publicnode.com' },
  { chain: optimism, rpc: 'https://optimism-rpc.publicnode.com' },
  { chain: polygon, rpc: 'https://polygon-bor-rpc.publicnode.com' },
  { chain: bsc, rpc: 'https://bsc-rpc.publicnode.com' },
]

type Exposure = { name: string; sent?: number; error?: boolean }

async function checkExposure(addr: Address): Promise<Exposure[]> {
  return Promise.all(
    CHAINS.map(async ({ chain, rpc }) => {
      try {
        const c = createPublicClient({ chain, transport: http(rpc, { timeout: 12_000, retryCount: 1 }) })
        const sent = await c.getTransactionCount({ address: addr })
        return { name: chain.name, sent }
      } catch {
        return { name: chain.name, error: true }
      }
    }),
  )
}

const h2 = { ...t.type.h3, fontSize: { xs: 26, md: 32 }, color: t.color.text, m: 0 }
const body = { ...t.type.body, color: t.color.textMuted }

function Live() {
  const pq = usePq()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [chan, setChan] = useState<string | null>(null)
  const store = secureStatus()
  const testChannel = async () => {
    setChan('Sealing…')
    try {
      const probe = { probe: crypto.getRandomValues(new Uint32Array(2)).join('-') }
      const r = await pqPost<{ ok?: boolean; digest?: string }>(pub('/api/pq/echo'), probe)
      if (!r.ok || !r.data.ok) throw new Error('The server could not open the envelope.')
      const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(probe)))), (x) => x.toString(16).padStart(2, '0')).join('').slice(0, 16)
      setChan(r.data.digest === h ? `Round trip sealed and opened · ${channelStats().lastMs} ms · digest ${h} matches` : 'Reply did not match what was sent.')
    } catch (e) {
      setChan(e instanceof Error ? e.message : 'Channel test failed.')
    }
  }
  const again = async () => {
    setBusy(true)
    setNote(null)
    try {
      const r = await fetch(pub('/api'), { cache: 'no-store' })
      await verifiedJson(r, '/api')
      setNote(r.headers.get('x-pq-sig') ? 'Signature valid.' : 'This server did not sign the response (local development).')
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Check failed.')
    } finally {
      setBusy(false)
    }
  }
  const rows: [string, string][] = [
    ['Algorithm', 'ML-DSA-65 · NIST FIPS 204'],
    ['Server key', pq.keyId ? pq.keyId : '—'],
    ['Verified in this browser', String(pq.verified)],
    ['Rejected', String(pq.failed)],
    ['Last check', pq.lastAt ? `${pq.lastUrl} · ${pq.lastMs} ms` : '—'],
    ['Private channel', 'ML-KEM-768 + X25519 → AES-256-GCM · FIPS 203'],
    ['Sealed requests this session', String(channelStats().sealed)],
    ['Storage on this device', store.state === 'encrypted' ? 'AES-256-GCM, non-extractable key' : store.state === 'memory' ? 'Memory only (private window)' : '—'],
  ]
  return (
    <Box sx={{ ...In, p: { xs: 2.5, md: 3.5 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <Box sx={{ width: 10, height: 10, borderRadius: '50%', background: pq.verified ? '#4ADE80' : t.color.textLabel, boxShadow: pq.verified ? '0 0 12px #4ADE80' : 'none' }} />
        <Typography sx={{ ...t.type.lead, color: t.color.text, m: 0 }}>{pq.verified ? 'Live: data verified with post-quantum signatures' : 'Waiting for signed data…'}</Typography>
      </Box>
      <Box sx={{ mt: 2.5, display: 'grid', gap: 0 }}>
        {rows.map(([k, v]) => (
          <Box key={k} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 1.25, borderTop: `1px solid ${t.color.border}`, ...t.type.small }}>
            <span style={{ color: t.color.textMuted }}>{k}</span>
            <span style={{ color: t.color.text, fontVariantNumeric: 'tabular-nums', textAlign: 'right', wordBreak: 'break-all' }}>{v}</span>
          </Box>
        ))}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 2.5, flexWrap: 'wrap' }}>
        <Button onClick={again} disabled={busy} sx={Lt}>
          {busy ? 'Verifying…' : 'Verify again'}
        </Button>
        <Button onClick={testChannel} disabled={chan === 'Sealing…'} sx={Lt}>
          Test private channel
        </Button>
        <Box component="a" href={pub('/api/pq/key')} target="_blank" rel="noopener noreferrer" sx={{ ...t.type.small, color: t.color.textMuted }}>
          Public key
        </Box>
        {note && <Typography sx={{ ...t.type.small, color: t.color.textMuted, m: 0 }}>{note}</Typography>}
      </Box>
      {chan && <Typography sx={{ ...t.type.small, color: chan.startsWith('Round trip') ? t.color.up : t.color.textMuted, mt: 1.5, mb: 0 }}>{chan}</Typography>}
    </Box>
  )
}

function Checker() {
  const { account } = useWallet()
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<{ addr: string; rows: Exposure[] } | null>(null)
  const addr = (input.trim() || account?.address || '') as string
  const run = async () => {
    if (!isAddress(addr)) return
    setBusy(true)
    try {
      setRes({ addr, rows: await checkExposure(addr as Address) })
    } finally {
      setBusy(false)
    }
  }
  const exposed = res?.rows.filter((r) => (r.sent ?? 0) > 0) ?? []
  return (
    <Box sx={{ ...In, p: { xs: 2.5, md: 3.5 } }}>
      <Typography sx={{ ...t.type.lead, color: t.color.text, m: 0 }}>Quantum exposure checker</Typography>
      <Typography sx={{ ...body, mt: 1 }}>An address’s public key becomes visible on-chain the first time it sends a transaction. Those are the keys a future quantum computer could attack. Check any address; nothing is stored.</Typography>
      <Box sx={{ display: 'flex', gap: 1.5, mt: 2.5, flexWrap: 'wrap' }}>
        <Box component="input" value={input} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setInput(e.target.value)} placeholder={account?.address ?? '0x… wallet address'} spellCheck={false} sx={{ flex: '1 1 320px', minWidth: 0, height: 46, px: 2, borderRadius: '10px', border: `1px solid ${t.color.border}`, background: 'rgba(var(--ink),.03)', color: t.color.text, font: 'inherit', fontSize: 15, outline: 'none', '&:focus': { borderColor: t.color.mark } }} />
        <Button onClick={run} disabled={busy || !isAddress(addr)} sx={{ ...Bt, height: 46 }}>
          {busy ? 'Checking…' : account && !input ? 'Check my wallet' : 'Check'}
        </Button>
      </Box>
      {res && (
        <Box sx={{ mt: 3 }}>
          <Box sx={{ p: 2, borderRadius: '10px', border: `1px solid ${exposed.length ? 'rgba(251,191,36,.4)' : 'rgba(74,222,128,.4)'}`, background: exposed.length ? 'rgba(251,191,36,.06)' : 'rgba(74,222,128,.06)' }}>
            <Typography sx={{ ...t.type.body, color: t.color.text, m: 0 }}>
              {exposed.length
                ? `Public key exposed on ${exposed.length} network${exposed.length > 1 ? 's' : ''}. Safe today; for long-term storage, keep funds in an address that has never sent a transaction, and move them to a post-quantum account once your wallet supports one.`
                : 'No outgoing transactions found on these networks: this address’s public key has not been revealed on them.'}
            </Typography>
          </Box>
          <Box sx={{ mt: 1.5 }}>
            {res.rows.map((r) => (
              <Box key={r.name} sx={{ display: 'flex', justifyContent: 'space-between', py: 1.1, borderTop: `1px solid ${t.color.border}`, ...t.type.small }}>
                <span style={{ color: t.color.textMuted }}>{r.name}</span>
                <span style={{ color: r.error ? t.color.textLabel : (r.sent ?? 0) > 0 ? '#FBBF24' : t.color.up }}>{r.error ? 'Could not read' : (r.sent ?? 0) > 0 ? `Exposed · ${r.sent} sent` : 'Not exposed'}</span>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Box>
  )
}

const TODAY = [
  { h: 'Post-quantum signed data', p: `Every price, pool, index and chart that ${BRAND.name} serves is signed with ML-DSA-65, the lattice-based signature standardised by NIST in FIPS 204. Your browser verifies each signature before the data is shown, and rejects anything that does not match.` },
  { h: 'Nothing to harvest', p: `${BRAND.name} is non-custodial: it never holds private keys, seed phrases or funds, so there is no key store that could be collected today and broken later.` },
  { h: 'Private by construction', p: 'Anything personal that reaches our server, the wallets you follow for alerts and gift claims, is sealed in your browser with a hybrid of ML-KEM-768 (FIPS 203) and X25519 before it leaves. A recording of that traffic stays unreadable unless both the lattice and the curve are broken.' },
  { h: 'Encrypted on your device', p: 'The AI model key you give the agent and the wallets you follow are stored with AES-256-GCM under a key your browser generates and can never export. Nothing private sits in plain text in local storage.' },
  { h: 'Signed transaction previews', p: 'Swap routes come from our server with a preview of the exact transaction, signed with ML-DSA-65: chain, contract, value, a hash of the calldata, the token spender and an expiry. Before your wallet is asked to sign, the browser checks the signature and that the transaction matches the preview, and stops if it does not.' },
  { h: 'Open verification', p: 'The public key is published at /api/pq/key and every API response carries its signature in the x-pq-sig header, so anyone can verify our data independently.' },
]

// The key exchange of this very connection, as the edge in front of the site reports it (Cloudflare's
// /cdn-cgi/trace names it, e.g. kex=X25519MLKEM768). Where no such edge answers it stays unknown.
type Kex = { state: 'checking' } | { state: 'known'; kex: string; pq: boolean } | { state: 'unknown' }
function useTlsKex(): Kex {
  const [k, setK] = useState<Kex>({ state: 'checking' })
  useEffect(() => {
    let off = false
    fetch('/cdn-cgi/trace', { cache: 'no-store' })
      .then((r) => (r.ok ? r.text() : ''))
      .then((txt) => {
        const kex = /^kex=(.+)$/m.exec(txt)?.[1]?.trim()
        if (!off) setK(kex ? { state: 'known', kex, pq: /MLKEM|Kyber/i.test(kex) } : { state: 'unknown' })
      })
      .catch(() => !off && setK({ state: 'unknown' }))
    return () => { off = true }
  }, [])
  return k
}

function roadmap(kex: Kex) {
  const tls = kex.state === 'known' && kex.pq
    ? { when: 'Live', h: `Hybrid X25519 + ML-KEM-768 at the TLS layer: your connection to this site right now uses ${kex.kex}, so traffic recorded today cannot be decrypted later by a quantum computer.` }
    : { when: 'Next', h: `Hybrid X25519 + ML-KEM-768 at the TLS layer on every connection to our domain, so traffic recorded today cannot be decrypted later. ${kex.state === 'known' ? `Your connection right now uses ${kex.kex}, which is not post-quantum yet (your browser may not support ML-KEM).` : kex.state === 'checking' ? 'Checking your connection…' : 'Your connection is checked here live as soon as it is switched on for the domain.'}` }
  const vault = VAULT_ADDRESS
    ? { when: 'Live', h: 'Post-quantum accounts: the Quantum Vault on BNB Chain moves funds only with a hash-based Lamport signature made on your device; your normal wallet only pays gas.', link: '/quantum/vault' }
    : { when: 'Ready', h: 'Post-quantum accounts: the Quantum Vault contract (hash-based Lamport signatures over keccak256) is written and tested, and goes live once it is deployed on BNB Chain. You can create your key today.', link: '/quantum/vault' }
  return [
    { when: 'Live', h: 'ML-DSA-65 signatures on all data and the public API, verified in the browser; quantum exposure checker.' },
    { when: 'Live', h: 'Private channel: personal requests sealed with hybrid ML-KEM-768 + X25519 and AES-256-GCM, replies sealed too; encrypted storage on your device.' },
    { when: 'Live', h: 'Signed transaction previews: every swap route is signed with ML-DSA-65, and your browser refuses to send a transaction that differs from it in contract, value, calldata or spender.' },
    tls,
    vault,
  ] as { when: string; h: string; link?: string }[]
}

const SNIPPET = `import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js'

const key = await (await fetch('/api/pq/key')).json()
const res = await fetch('/api/indexes')
const body = new Uint8Array(await res.arrayBuffer())
const sig = Uint8Array.from(atob(res.headers.get('x-pq-sig')), c => c.charCodeAt(0))
const pk = Uint8Array.from(atob(key.publicKey), c => c.charCodeAt(0))
ml_dsa65.verify(sig, body, pk) // true`

export default function QuantumPage() {
  const kex = useTlsKex()
  return (
    <Page>
      <PageHero label="Quantum security" title="Built for the post-quantum era." lead={`${BRAND.name} signs everything it serves with NIST’s post-quantum standard and verifies it in your browser, and shows you where your own wallet stands.`} />

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, gap: 2.5 }}>
        <Live />
        <Checker />
      </Box>

      <Box sx={{ mt: { xs: 8, md: 12 }, display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 0.9fr) minmax(0, 1.1fr)' }, gap: { xs: 3, md: 8 } }}>
        <Box>
          <Typography component="h2" sx={h2}>The quantum threat, in plain terms</Typography>
        </Box>
        <Box sx={{ display: 'grid', gap: 2 }}>
          <Typography sx={body}>Wallets today sign transactions with elliptic-curve cryptography (ECDSA and Ed25519). It cannot be broken by any existing computer. A large enough quantum computer, running Shor’s algorithm, could derive a private key from its public key.</Typography>
          <Typography sx={body}>No such machine exists yet, and estimates of when one might range from years to decades. But blockchains are permanent records and migrations take years, so the work starts now. In 2024 NIST published the first post-quantum standards: ML-KEM for encryption (FIPS 203) and ML-DSA and SLH-DSA for signatures (FIPS 204 and 205).</Typography>
          <Typography sx={body}>Your wallet’s own signatures are set by each blockchain and wallet, not by any app. What an app can do is protect everything it controls with post-quantum cryptography today, and help you understand your exposure. That is what {BRAND.name} does.</Typography>
          <Typography sx={body}>The wider industry is preparing too. In December 2026 Binance published its post-quantum readiness plan: moving cold-wallet funds to addresses whose public keys have never appeared on chain, and a support programme for projects that need to migrate. It also notes there is no public evidence that today’s quantum computers can break the signatures Bitcoin or Ethereum use.</Typography>
          <Box component="a" href="https://www.binance.com/en/post-quantum-security" target="_blank" rel="noopener noreferrer" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, p: 2.25, borderRadius: t.radius.panel, border: `1px solid ${t.color.border}`, background: t.color.panel, color: t.color.text, textDecoration: 'none', transition: 'background .15s, border-color .15s', '&:hover': { background: t.color.panelHover, borderColor: 'rgba(var(--ink),.28)' } }}>
            <Box>
              <Typography sx={{ fontSize: 12, color: t.color.textLabel, m: 0, letterSpacing: '.04em', textTransform: 'uppercase' }}>Further reading · binance.com</Typography>
              <Typography sx={{ fontSize: 16, fontWeight: 600, m: 0, mt: 0.5 }}>Binance: securing your assets in a post-quantum world</Typography>
            </Box>
            <Box component="span" aria-hidden sx={{ fontSize: 18, color: t.color.textMuted }}>↗</Box>
          </Box>
          <Typography sx={body}>BNB Chain is moving the same way. On 21 December 2026 it shared a demo for builders: smart accounts (ERC-4337) that send BNB with quantum-resistant signatures, checked onchain by ML-DSA-65 and SLH-DSA verifiers on BSC Testnet. ML-DSA-65 is the same standard {BRAND.name} uses to sign its data today. The demo runs on testnet, not on BNB Chain mainnet.</Typography>
          <Box component={Link} to="/quantum/testnet" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, p: 2.25, borderRadius: t.radius.panel, background: t.color.text, color: t.color.page, textDecoration: 'none', transition: 'opacity .15s', '&:hover': { opacity: 0.9 } }}>
            <Box>
              <Typography sx={{ fontSize: 12, m: 0, letterSpacing: '.04em', textTransform: 'uppercase', opacity: 0.72 }}><T en="Try it here · BSC Testnet" zh="在这里试用 · BSC 测试网" /></Typography>
              <Typography sx={{ fontSize: 16, fontWeight: 600, m: 0, mt: 0.5 }}><T en="Run the post-quantum wallet demo in your browser" zh="在浏览器中运行抗量子钱包演示" /></Typography>
            </Box>
            <Box component="span" aria-hidden sx={{ fontSize: 18 }}>→</Box>
          </Box>
          <Box component="a" href="https://x.com/BNBCHAIN/status/2134969041462907029" target="_blank" rel="noopener noreferrer" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, p: 2.25, borderRadius: t.radius.panel, border: `1px solid ${t.color.border}`, background: t.color.panel, color: t.color.text, textDecoration: 'none', transition: 'background .15s, border-color .15s', '&:hover': { background: t.color.panelHover, borderColor: 'rgba(var(--ink),.28)' } }}>
            <Box>
              <Typography sx={{ fontSize: 12, color: t.color.textLabel, m: 0, letterSpacing: '.04em', textTransform: 'uppercase' }}>BNB Chain on X</Typography>
              <Typography sx={{ fontSize: 16, fontWeight: 600, m: 0, mt: 0.5 }}>Quantum-resistant smart accounts: the wallet demo</Typography>
            </Box>
            <Box component="span" aria-hidden sx={{ fontSize: 18, color: t.color.textMuted }}>↗</Box>
          </Box>
          <Box component="a" href="https://github.com/bnb-chain/erc4337-pqc-wallet-demo" target="_blank" rel="noopener noreferrer" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, p: 2.25, borderRadius: t.radius.panel, border: `1px solid ${t.color.border}`, background: t.color.panel, color: t.color.text, textDecoration: 'none', transition: 'background .15s, border-color .15s', '&:hover': { background: t.color.panelHover, borderColor: 'rgba(var(--ink),.28)' } }}>
            <Box>
              <Typography sx={{ fontSize: 12, color: t.color.textLabel, m: 0, letterSpacing: '.04em', textTransform: 'uppercase' }}>github.com/bnb-chain</Typography>
              <Typography sx={{ fontSize: 16, fontWeight: 600, m: 0, mt: 0.5 }}>erc4337-pqc-wallet-demo: the open-source code</Typography>
            </Box>
            <Box component="span" aria-hidden sx={{ fontSize: 18, color: t.color.textMuted }}>↗</Box>
          </Box>
        </Box>
      </Box>

      <Box sx={{ mt: { xs: 8, md: 12 } }}>
        <Typography component="h2" sx={h2}>What {BRAND.name} does today</Typography>
        <Box sx={{ mt: 4, display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' }, gap: 2.5 }}>
          {TODAY.map((x) => (
            <Box key={x.h} sx={{ ...In, p: 3 }}>
              <Box sx={{ color: t.color.text, display: 'flex' }}>
                <ShieldIcon size={20} />
              </Box>
              <Typography sx={{ ...t.type.lead, color: t.color.text, mt: 2, mb: 0 }}>{x.h}</Typography>
              <Typography sx={{ ...body, mt: 1 }}>{x.p}</Typography>
            </Box>
          ))}
        </Box>
      </Box>

      <Box sx={{ mt: { xs: 8, md: 12 }, display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, gap: { xs: 4, md: 6 } }}>
        <Box>
          <Typography component="h2" sx={h2}>Roadmap</Typography>
          <Box sx={{ mt: 3 }}>
            {roadmap(kex).map((r, i) => (
              <Box key={i} sx={{ display: 'grid', gridTemplateColumns: '64px minmax(0, 1fr)', gap: 2, py: 2, borderTop: `1px solid ${t.color.border}` }}>
                <Typography sx={{ ...t.type.small, color: r.when === 'Live' ? t.color.up : t.color.textLabel, m: 0 }}>{r.when}</Typography>
                <Typography sx={{ ...body, color: r.when === 'Live' ? t.color.text : t.color.textMuted, m: 0, overflowWrap: 'anywhere' }}>
                  {r.h}
                  {r.link && <> <Box component={Link} to={r.link} sx={{ color: t.color.text, textDecoration: 'none', whiteSpace: 'nowrap' }}><T en="Open the Quantum Vault →" zh="打开量子金库 →" /></Box></>}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
        <Box>
          <Typography component="h2" sx={h2}>Verify it yourself</Typography>
          <Box component="pre" tabIndex={0} aria-label="Verification code example" sx={{ mt: 3, p: 2.5, borderRadius: '12px', border: `1px solid ${t.color.border}`, background: t.color.panel, color: t.color.textSoft, fontSize: 12.5, lineHeight: 1.6, overflowX: 'auto', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }} className="notranslate" translate="no">
            {SNIPPET}
          </Box>
        </Box>
      </Box>
    </Page>
  )
}
