// Quantum Vault: a post-quantum account on BNB Chain. Funds move only with a Lamport signature (hash-based,
// keccak256) made on this device from a seed that never leaves it; the connected wallet only pays gas.
import { useEffect, useState } from 'react'
import { Box, Button, InputBase, Typography } from '@mui/material'
import { formatUnits, isAddress, parseUnits, type Address, type Hex } from 'viem'
import { t } from '../theme/tokens'
import { Bt, Lt } from '../theme/styles'
import { Page, PageHero, Panel } from './common'
import { useWallet } from '../components/wallet/WalletProvider'
import { useChains } from '../lib/api'
import { describeError, explorerTx, type ChainX } from '../lib/lifi'
import { PHASE_LABEL, type Phase } from '../lib/pools'
import { newSeed, parseRecoveryCode, recoveryCode } from '../lib/lamport'
import { KeyInUse, VAULT_ADDRESS, VAULT_CHAIN, VAULT_TOKENS, deposit, openAccount, pendingOf, readAccount, storeSeed, storedSeed, withdraw, type VaultAccount } from '../lib/quantumVault'

type Tx = { phase: Phase; error?: string; hash?: string }
const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }
const input = { width: '100%', height: 40, px: 1.5, borderRadius: t.radius.input, background: t.color.hover, fontSize: 13 }

export default function QuantumVaultPage() {
  const wallet = useWallet()
  const { account, openWalletMenu } = wallet
  const { data: chains } = useChains()
  const chain = chains?.find((c) => c.id === VAULT_CHAIN.id) as ChainX | undefined
  const [seed, setSeed] = useState<Hex | null>(() => storedSeed())
  const [draft, setDraft] = useState<Hex | null>(null) // a new seed shown for backup before it is kept
  const [saved, setSaved] = useState(false)
  const [restore, setRestore] = useState('')
  const [acc, setAcc] = useState<VaultAccount | null>(null)
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [tx, setTx] = useState<Tx>({ phase: 'idle' })
  const [tok, setTok] = useState(0)
  const [amount, setAmount] = useState('')
  const [to, setTo] = useState('')
  const [showCode, setShowCode] = useState(false)

  const refresh = async (s = seed) => {
    if (!s) return
    try { setAcc(await readAccount(s)); setLoadErr(null) } catch (e) { setLoadErr((e as Error).message.slice(0, 140)) }
  }
  useEffect(() => { refresh() }, [seed]) // eslint-disable-line react-hooks/exhaustive-deps

  const ctx = { walletClient: wallet.walletClient!, account: account!, chain, switchChain: wallet.switchChain, onPhase: (p: Phase) => setTx((x) => ({ ...x, phase: p })) }
  const busy = tx.phase !== 'idle' && tx.phase !== 'done' && tx.phase !== 'failed'
  const run = async (f: () => Promise<string>) => {
    if (!wallet.walletClient || !account) return openWalletMenu()
    setTx({ phase: 'switching' })
    try { const hash = await f(); setTx({ phase: 'done', hash }); await refresh() } catch (e) { setTx({ phase: 'failed', error: e instanceof KeyInUse ? e.message : describeError(e) }) }
  }
  const tk = VAULT_TOKENS[tok]
  const amt = (() => { try { return amount ? parseUnits(amount, tk.decimals) : 0n } catch { return 0n } })()
  const pending = acc ? pendingOf(acc.id) : null

  const TxLine = () => (
    <>
      {busy && <Typography sx={{ fontSize: 13, color: t.color.textMuted }}>{PHASE_LABEL[tx.phase]}</Typography>}
      {tx.phase === 'failed' && <Typography role="alert" sx={{ fontSize: 13, color: t.color.red }}>{tx.error}</Typography>}
      {tx.phase === 'done' && tx.hash && <Typography sx={{ fontSize: 13, color: t.color.mark }}>Done. <Box component="a" href={explorerTx(chain, VAULT_CHAIN.id, tx.hash)} target="_blank" rel="noopener noreferrer" sx={{ color: t.color.text }}>Transaction</Box></Typography>}
    </>
  )

  return (
    <Page maxWidth={860}>
      <PageHero
        label="Post-quantum account"
        title="Quantum Vault"
        lead="An account on BNB Chain whose funds move only with a hash-based signature (Lamport, over keccak256) made on this device. A quantum computer that breaks wallet keys cannot forge it. Your normal wallet only pays the gas: even someone holding its private key cannot move what is in the vault."
      />

      {!VAULT_ADDRESS && (
        <Panel sx={{ p: { xs: 3, md: 4 }, mt: 3 }}>
          <Typography sx={{ fontSize: 15, fontWeight: 500 }}>The vault contract is not deployed yet</Typography>
          <Typography sx={{ fontSize: 14, color: t.color.textMuted, mt: 1 }}>The contract is written and tested; it goes live as soon as it is deployed on BNB Chain. You can already create your key below and keep its recovery code.</Typography>
        </Panel>
      )}

      {/* 1. The key on this device */}
      <Panel sx={{ p: { xs: 3, md: 4 }, mt: 3, display: 'grid', gap: 2 }}>
        <Typography sx={{ fontSize: 16, fontWeight: 500 }}>1. Your post-quantum key</Typography>
        {seed ? (
          <>
            <Typography sx={{ fontSize: 14, color: t.color.textMuted }}>Kept on this device, encrypted. Account id:</Typography>
            <Box className="notranslate" translate="no" sx={{ ...mono, fontSize: 12, wordBreak: 'break-all', color: t.color.text }}>{acc?.id ?? '…'}</Box>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Button onClick={() => setShowCode((v) => !v)} sx={{ ...Lt, height: 36 }}>{showCode ? 'Hide recovery code' : 'Show recovery code'}</Button>
              <Button onClick={() => { if (confirm('Remove the key from this device? Without the recovery code the funds in the vault cannot be moved.')) { storeSeed(null); setSeed(null); setAcc(null) } }} sx={{ ...Lt, height: 36 }}>Remove from this device</Button>
            </Box>
            {showCode && <Box className="notranslate" translate="no" sx={{ ...mono, fontSize: 14, p: 2, borderRadius: '10px', background: t.color.hover, wordBreak: 'break-all' }}>{recoveryCode(seed)}</Box>}
          </>
        ) : draft ? (
          <>
            <Typography sx={{ fontSize: 14, color: t.color.textMuted }}>Write this recovery code down and keep it offline. It is the only way to move the funds if this device is lost. Nobody else has it, including us.</Typography>
            <Box className="notranslate" translate="no" sx={{ ...mono, fontSize: 15, p: 2, borderRadius: '10px', background: t.color.hover, wordBreak: 'break-all' }}>{recoveryCode(draft)}</Box>
            <Box component="label" sx={{ display: 'flex', gap: 1, alignItems: 'center', fontSize: 14 }}>
              <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> I have written it down
            </Box>
            <Box><Button disabled={!saved} onClick={() => { storeSeed(draft); setSeed(draft); setDraft(null) }} sx={{ ...Bt, height: 40 }}>Keep this key</Button></Box>
          </>
        ) : (
          <>
            <Box><Button onClick={() => { setDraft(newSeed()); setSaved(false) }} sx={{ ...Bt, height: 40 }}>Create a key</Button></Box>
            <Typography sx={{ fontSize: 13, color: t.color.textMuted }}>Or restore one from its recovery code:</Typography>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <InputBase value={restore} onChange={(e) => setRestore(e.target.value)} placeholder="xxxxxxxx-xxxxxxxx-…" inputProps={{ 'aria-label': 'Recovery code', spellCheck: false }} sx={{ ...input, ...mono }} />
              <Button disabled={!parseRecoveryCode(restore)} onClick={() => { const s = parseRecoveryCode(restore)!; storeSeed(s); setSeed(s); setRestore('') }} sx={{ ...Lt, height: 40, flexShrink: 0 }}>Restore</Button>
            </Box>
          </>
        )}
      </Panel>

      {/* 2. The account on chain */}
      {seed && VAULT_ADDRESS && (
        <Panel sx={{ p: { xs: 3, md: 4 }, mt: 3, display: 'grid', gap: 2 }}>
          <Typography sx={{ fontSize: 16, fontWeight: 500 }}>2. Your vault</Typography>
          {loadErr && <Typography sx={{ fontSize: 13, color: t.color.red }}>{loadErr}</Typography>}
          {acc && !acc.opened && (
            <>
              <Typography sx={{ fontSize: 14, color: t.color.textMuted }}>Open the account on BNB Chain. It records your first public key; nothing else.</Typography>
              <Box><Button disabled={busy} onClick={() => run(() => openAccount(ctx, seed))} sx={{ ...Bt, height: 40 }}>{account ? 'Open account' : 'Connect wallet'}</Button></Box>
            </>
          )}
          {acc?.opened && (
            <>
              <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                {VAULT_TOKENS.map((x) => (
                  <Box key={x.symbol}>
                    <Typography sx={{ ...t.type.overline, color: t.color.textLabel }}>{x.symbol}</Typography>
                    <Typography sx={{ fontSize: 22 }}>{Number(formatUnits(acc.balances[x.symbol] ?? 0n, x.decimals)).toLocaleString(undefined, { maximumFractionDigits: 6 })}</Typography>
                  </Box>
                ))}
                <Box>
                  <Typography sx={{ ...t.type.overline, color: t.color.textLabel }}>Keys used</Typography>
                  <Typography sx={{ fontSize: 22 }}>{acc.nonce.toString()}</Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', gap: 1 }}>
                {VAULT_TOKENS.map((x, i) => <Button key={x.symbol} onClick={() => setTok(i)} sx={{ ...(tok === i ? Bt : Lt), height: 34, minWidth: 70 }}>{x.symbol}</Button>)}
              </Box>
              <InputBase value={amount} onChange={(e) => setAmount(e.target.value.replace(',', '.'))} placeholder={`Amount in ${tk.symbol}`} inputProps={{ 'aria-label': 'Amount', inputMode: 'decimal' }} sx={input} />
              <Box><Button disabled={busy || amt === 0n} onClick={() => run(() => deposit(ctx, seed, tk.address as Address, amt))} sx={{ ...Lt, height: 40 }}>Deposit {tk.symbol} from wallet</Button></Box>
              <InputBase value={to} onChange={(e) => setTo(e.target.value.trim())} placeholder="Send to address (0x…)" inputProps={{ 'aria-label': 'Recipient', spellCheck: false }} sx={{ ...input, ...mono }} />
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <Button disabled={busy || amt === 0n || !isAddress(to) || amt > (acc.balances[tk.symbol] ?? 0n)} onClick={() => run(() => withdraw(ctx, seed, tk.address as Address, to as Address, amt))} sx={{ ...Bt, height: 40 }}>Sign post-quantum and send</Button>
                {account && <Button onClick={() => setTo(account.address)} sx={{ ...Lt, height: 40 }}>To my wallet</Button>}
              </Box>
              {pending && <Typography sx={{ fontSize: 13, color: t.color.textMuted }}>A withdrawal of {formatUnits(BigInt(pending.amount), 18)} to {pending.to.slice(0, 8)}… is signed with the current key. Only that same withdrawal can be sent with it.</Typography>}
              <Typography sx={{ fontSize: 13, color: t.color.textMuted }}>Every withdrawal uses a fresh one-time key and moves the account to the next one. It costs about 680,000 gas, a few cents on BNB Chain.</Typography>
            </>
          )}
          <TxLine />
        </Panel>
      )}

      <Panel sx={{ p: { xs: 3, md: 4 }, mt: 3, display: 'grid', gap: 1 }}>
        <Typography sx={{ fontSize: 15, fontWeight: 500 }}>How it works</Typography>
        <Typography sx={{ fontSize: 14, color: t.color.textMuted }}>Wallet keys today are ECDSA, which a large quantum computer could break with Shor’s algorithm. Lamport signatures rely only on keccak256 being hard to invert; quantum computers speed that up only quadratically, so 256-bit hashes keep about 128 bits of security. Each key signs exactly one withdrawal, which also names the next key, so a key is never used twice.</Typography>
        <Typography sx={{ fontSize: 14, color: t.color.textMuted }}>The contract is open source (contracts/RodraQuantumVault.sol), has no owner and no upgrade, and is checked byte for byte on the contracts page. It has not been audited: keep amounts you can afford to risk.</Typography>
      </Panel>
    </Page>
  )
}
