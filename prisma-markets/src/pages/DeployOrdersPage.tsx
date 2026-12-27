// Deploys AssetriaOrders on Robinhood Chain from the connected wallet. Not linked from the site. The
// contract has no admin, so whoever deploys it gets no special power over it. After it confirms, the
// address goes into scripts/orders-address.mjs (or VITE_ORDERS_ADDRESS and ORDERS_ADDRESS).
import { useState } from 'react'
import { Box, Button, Typography } from '@mui/material'
import { encodeDeployData, type Address } from 'viem'
import { t } from '../theme/tokens'
import { Bt } from '../theme/styles'
import { ROBINHOOD, useChains } from '../lib/api'
import { describeError, explorerTx, type ChainX } from '../lib/lifi'
import { PHASE_LABEL, client, ensureChain, type Phase } from '../lib/pools'
import { ORDERS_ABI, ORDERS_ADDRESS, ORDERS_BYTECODE, ORDERS_FACTORY } from '../lib/limitOrders'
import { useWallet } from '../components/wallet/WalletProvider'
import { Page, PageHero, Panel } from './common'

export default function DeployOrdersPage() {
  const { account, walletClient, switchChain, openWalletMenu } = useWallet()
  const { data: chains } = useChains()
  const chain = chains?.find((c) => c.id === ROBINHOOD) as ChainX | undefined
  const [phase, setPhase] = useState<Phase>('idle')
  const [error, setError] = useState<string | null>(null)
  const [hash, setHash] = useState<string | null>(null)
  const [address, setAddress] = useState<Address | null>(null)

  const deploy = async () => {
    if (!account || !walletClient) return openWalletMenu()
    setError(null)
    try {
      const ctx = { walletClient, account, chain, switchChain, onPhase: setPhase }
      await ensureChain(ctx)
      setPhase('confirming')
      const h = await walletClient.sendTransaction({ account: account.address, chain: null, data: encodeDeployData({ abi: ORDERS_ABI, bytecode: ORDERS_BYTECODE, args: [ORDERS_FACTORY] }) })
      setHash(h)
      setPhase('pending')
      const r = await client().waitForTransactionReceipt({ hash: h, timeout: 180_000 })
      if (r.status !== 'success' || !r.contractAddress) throw new Error('The deployment reverted.')
      setAddress(r.contractAddress)
      setPhase('done')
    } catch (e) {
      setPhase('failed')
      setError(describeError(e))
    }
  }
  const working = phase === 'switching' || phase === 'confirming' || phase === 'pending'

  return (
    <Page maxWidth={720}>
      <PageHero label="Deploy" title="Deploy AssetriaOrders" lead="One transaction from your wallet on Robinhood Chain. The contract has no admin: deploying it gives you no control over anyone’s orders." />
      <Panel sx={{ p: 3 }}>
        <Typography sx={{ fontSize: 14, color: t.color.textMuted }}>Uniswap v3 factory: {ORDERS_FACTORY}</Typography>
        {ORDERS_ADDRESS && <Typography sx={{ fontSize: 14, color: t.color.textMuted, mt: 1 }}>Already set on this site: {ORDERS_ADDRESS}</Typography>}
        <Button fullWidth onClick={deploy} disabled={working} sx={{ ...Bt, height: 48, mt: 3 }}>
          {!account ? 'Connect wallet' : working ? PHASE_LABEL[phase] : 'Deploy'}
        </Button>
        {error && <Typography sx={{ fontSize: 13, color: t.color.red, mt: 1.5 }}>{error}</Typography>}
        {hash && <Box component="a" href={explorerTx(chain, ROBINHOOD, hash)} target="_blank" rel="noopener noreferrer" sx={{ display: 'block', fontSize: 13, color: t.color.text, mt: 1.5 }}>Deployment transaction</Box>}
        {address && (
          <Box sx={{ mt: 2, p: 2, borderRadius: t.radius.input, background: t.color.raised }}>
            <Typography sx={{ fontSize: 13, color: t.color.textMuted }}>Deployed at</Typography>
            <Typography sx={{ fontSize: 15, color: t.color.text, wordBreak: 'break-all', fontFamily: 'ui-monospace, monospace' }}>{address}</Typography>
            <Typography sx={{ fontSize: 13, color: t.color.textMuted, mt: 1 }}>Send this address to put it in scripts/orders-address.mjs.</Typography>
          </Box>
        )}
      </Panel>
    </Page>
  )
}
