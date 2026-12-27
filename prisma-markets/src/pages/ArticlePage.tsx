import { Box, Button, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAssets } from '../lib/api'
import { t } from '../theme/tokens'
import { Page, PageHero } from './common'

// A long-form introduction to Assetria. Counts come from the live asset list, so they never go stale.

const H = ({ children }: { children: ReactNode }) => (
  <Typography component="h2" sx={{ ...t.type.h4, color: t.color.text, mt: 7, mb: 2 }}>
    {children}
  </Typography>
)
const P = ({ children }: { children: ReactNode }) => <Typography sx={{ ...t.type.lead, fontWeight: 400, letterSpacing: '-0.02em', color: t.color.textSoft, mt: 2, lineHeight: 1.7 }}>{children}</Typography>
const A = ({ to, children }: { to: string; children: ReactNode }) => (
  <Box component={Link} to={to} sx={{ color: t.color.text, textDecoration: 'underline', textUnderlineOffset: 3 }}>
    {children}
  </Box>
)
const Quote = ({ children }: { children: ReactNode }) => (
  <Box sx={{ borderLeft: `2px solid ${t.color.mark}`, pl: 3, my: 5 }}>
    <Typography sx={{ ...t.type.h4, color: t.color.text, m: 0 }}>{children}</Typography>
  </Box>
)

export default function ArticlePage() {
  const nav = useNavigate()
  const assets = useAssets()
  const n = assets.data?.assets.length
  const iss = assets.data?.issuers.length
  const count = n && iss ? `${n} tokenized assets from ${iss} issuers` : 'hundreds of tokenized assets from every major issuer'

  return (
    <Page maxWidth={760}>
      <PageHero label="Article" title="Wall Street, meet your wallet." lead="Why we built Assetria, what it does today, and what it does not do yet." />
      <Typography sx={{ ...t.type.small, color: t.color.textLabel, mt: -2, mb: 2 }}>December 2026 · 6 min read</Typography>

      <P>
        Tokenized stocks are no longer an experiment. Apple, Nvidia, Tesla, gold, treasuries and broad ETFs now exist as tokens you can hold in a normal crypto wallet. The problem is that they arrived in pieces. Each issuer launched on its own chain, with its own app, its own tickers and its own way in. Buying one meant finding the right issuer, the right chain, the right bridge and the right pool, in that order.
      </P>
      <P>Assetria puts all of that behind one screen.</P>

      <H>One list for every issuer</H>
      <P>
        Assetria lists {count} side by side: stocks, ETFs, commodities and treasuries. Search a ticker and you see every version of it that exists on-chain, who issues it, which chain it lives on and where the liquidity is. You compare them the way you would compare brokers, except every option is in the same table.
      </P>
      <P>
        Browse them all on <A to="/assets">the asset list</A>, or by <A to="/issuers">issuer</A>.
      </P>

      <H>Any chain in, stocks out</H>
      <P>
        You should not have to care which chain an asset lives on. Bring USDC from Base, ETH from Arbitrum or USDG from Robinhood Chain. Pick what you want to buy, and Assetria finds a route across 50+ chains, bridging and swapping in one flow. You see the full route, the fees and the amount you will receive before you sign anything.
      </P>

      <Quote>We never hold your funds. You sign every transaction, and what you buy lands in your own wallet.</Quote>

      <H>Your wallet, not ours</H>
      <P>
        There is no account to open, no deposit, and no balance sitting on our side. You connect a wallet such as MetaMask, Rabby, Coinbase Wallet or Phantom, you sign the trade yourself, and the token is sent straight to your address. We cannot freeze it, lend it out or move it, because we never have it.
      </P>
      <P>
        That also means nobody can undo a mistake for you. Check the address, the asset and the amount every time you sign.
      </P>

      <H>Prices you can check</H>
      <P>
        Most sites show you a price and expect you to believe it. Every price, pool and chart on Assetria is signed on our server with ML-DSA-65, the post-quantum signature standard NIST published as FIPS 204. Your browser checks that signature before it shows you the number. If the data was changed anywhere between our server and your screen, it fails the check and you do not see it.
      </P>
      <P>
        Private settings, such as wallets you follow, travel over a channel sealed with ML-KEM-768 (FIPS 203) and are stored encrypted in your browser. You can read exactly how it works on <A to="/quantum">the quantum security page</A>, and check whether your own wallet’s public key has already been exposed.
      </P>

      <H>Why post-quantum, and why now</H>
      <P>
        Q-Day is the day a quantum computer becomes strong enough to break the signatures most of crypto uses today. Nobody knows when that day comes. What is known is that data captured now can be attacked later, and that moving a whole system to new cryptography takes years. We would rather start early.
      </P>
      <P>
        To be clear about the limits: the blockchains themselves still use today’s signatures for your transactions, and that is not something any single app can change. What Assetria protects is the data we send you and the requests you send us.
      </P>

      <H>What it does not do yet</H>
      <P>
        Assetria is young, and we would rather tell you the gaps than let you find them. Some features rely on smart contracts that have not been independently audited. Some tokenized assets are only priced during US market hours, and some issuers restrict who may hold their tokens depending on where you live. Liquidity varies a lot from one asset to the next, so a large order can move the price. None of this is investment advice. Read the <A to="/docs">docs</A> and the risk section of the <A to="/terms">terms</A> before you trade.
      </P>

      <H>Where to start</H>
      <P>
        Open the asset list, pick something you already know, and look at every version of it in one place. When you are ready, connect a wallet and buy it from whatever chain your money is on.
      </P>

      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mt: 5, mb: 10 }}>
        <Button variant="contained" onClick={() => nav('/assets')}>
          Explore assets
        </Button>
        <Button variant="outlined" onClick={() => nav('/quantum')}>
          How the security works
        </Button>
      </Box>
    </Page>
  )
}
