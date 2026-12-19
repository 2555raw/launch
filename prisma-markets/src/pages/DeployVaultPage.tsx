// Deploys the Quantum Vault on BNB Chain from the connected wallet. Not linked from the site. The contract has
// no owner and no constructor arguments; the address it prints goes into scripts/quantum-vault-address.mjs.
import { useState } from 'react'
import { Box, Button, Typography } from '@mui/material'
import type { Address } from 'viem'
import { t } from '../theme/tokens'
import { Bt } from '../theme/styles'
import { useChains } from '../lib/api'
import { describeError, explorerTx, type ChainX } from '../lib/lifi'
import { PHASE_LABEL, type Phase } from '../lib/pools'
import { VAULT_ADDRESS, VAULT_CHAIN, deployVault } from '../lib/quantumVault'
import { useWallet } from '../components/wallet/WalletProvider'
import { Page, PageHero, Panel } from './common'

export default function DeployVaultPage() {
  const wallet = useWallet()
  const { account, openWalletMenu } = wallet
  const { data: chains } = useChains()
  const chain = chains?.find((c) => c.id === VAULT_CHAIN.id) as ChainX | undefined
  const [x, setX] = useState<{ phase: Phase; error?: string; hash?: string; address?: Address }>({ phase: 'idle' })
  const busy = x.phase !== 'idle' && x.phase !== 'done' && x.phase !== 'failed'
  const go = async () => {
    if (!wallet.walletClient || !account) return openWalletMenu()
    setX({ phase: 'switching' })
    try { const r = await deployVault({ walletClient: wallet.walletClient, account, chain, switchChain: wallet.switchChain, onPhase: (p) => setX((s) => ({ ...s, phase: p })) }); setX({ phase: 'done', ...r }) } catch (e) { setX({ phase: 'failed', error: describeError(e) }) }
  }
  return (
    <Page maxWidth={760}>
      <PageHero label={`Deploy on ${VAULT_CHAIN.name}`} title="Quantum Vault" lead="One transaction from the connected wallet. The contract has no owner, no admin and no upgrade: once deployed, nobody (including the wallet that deploys it) can change it or touch the accounts in it." />
      <Panel sx={{ p: { xs: 3, md: 4 }, mt: 3, display: 'grid', gap: 2 }}>
        {VAULT_ADDRESS && <Typography sx={{ fontSize: 13, color: t.color.textMuted }}>Already deployed at {VAULT_ADDRESS}.</Typography>}
        <Box><Button disabled={busy} onClick={go} sx={{ ...Bt, height: 40 }}>{account ? 'Deploy the vault' : 'Connect wallet'}</Button></Box>
        {busy && <Typography sx={{ fontSize: 13, color: t.color.textMuted }}>{PHASE_LABEL[x.phase]}</Typography>}
        {x.phase === 'failed' && <Typography sx={{ fontSize: 13, color: t.color.red }}>{x.error}</Typography>}
        {x.phase === 'done' && x.address && (
          <>
            <Typography sx={{ fontSize: 13, color: t.color.text }}>Deployed at {x.address}. {x.hash && <Box component="a" href={explorerTx(chain, VAULT_CHAIN.id, x.hash)} target="_blank" rel="noopener noreferrer" sx={{ color: t.color.text }}>Transaction</Box>}</Typography>
            <Box component="pre" className="notranslate" translate="no" sx={{ m: 0, p: 2, borderRadius: '10px', background: t.color.hover, fontSize: 12, overflowX: 'auto' }}>{`export const QUANTUM_VAULT_ADDRESS = '${x.address}'`}</Box>
            <Typography sx={{ fontSize: 13, color: t.color.textMuted }}>Send this line to whoever maintains the site (it is public, not secret). Once it is in scripts/quantum-vault-address.mjs the Quantum Vault page goes live and the contracts page checks it.</Typography>
          </>
        )}
      </Panel>
    </Page>
  )
}
