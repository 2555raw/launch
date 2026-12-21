import { Box, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import { t } from '../theme/tokens'
import { Page, PageHero } from './common'

// What's new: the product changes users can see, newest first.
type Entry = { date: string; tag: 'New' | 'Improved' | 'Security'; title: string; body: string; to?: string }

const ENTRIES: Entry[] = [
  { date: '21 December 2026', tag: 'New', title: 'Long and short on Chinese and US companies', body: 'Trade the price of Alibaba, Tencent, Xiaomi, Tesla, NVIDIA and others up or down, with margin in USDT from BNB Chain. Orders fill on Aster’s order book and Baoqi adds no fee.', to: '/perps' },
  { date: '21 December 2026', tag: 'New', title: 'Launchpad', body: 'Launch a token on Flap in one transaction. Each launch gets a certificate signed with ML-DSA-65 that proves which token is the original.', to: '/launch' },
  { date: '16 December 2026', tag: 'New', title: 'Index and Quantum Vault live on BNB Chain', body: 'The index factory, the index router and the Quantum Vault are deployed on BNB Chain and verified on Sourcify with an exact match. China Leaders (RCN), Alibaba, PDD and the China large-cap ETF in one token, is the first index. The contracts are unaudited: use small amounts while they are new.', to: '/contracts' },
  { date: '16 December 2026', tag: 'New', title: 'Chinese stocks and commodities only', body: 'Baoqi now lists only Chinese stocks, China ETFs and commodities: Alibaba, PDD, Tencent, Xiaomi, Meituan, JD.com, Baidu, NetEase, Li Auto, NIO, Bilibili, Trip.com, Futu and Bank of China, with gold, silver, oil, Brent, copper, uranium, rare earths, palladium and platinum. Every one was checked with a live quote before it was added.', to: '/assets' },
  { date: '16 December 2026', tag: 'Improved', title: 'Pools and Buy on every asset', body: 'The markets table shows the deepest pool of each asset with a link to it, and a Buy button that opens the swap with the token ready. A live bar at the bottom of every page shows BNB, gold, silver, oil and the largest Chinese stocks.' },
  { date: '15 December 2026', tag: 'Improved', title: 'Everything on BNB Chain', body: 'Baoqi now runs on BNB Chain only: every asset, pool, index and order is the BNB Chain one, paid in USDT. The Bridge tab brings funds in from other chains. Lend and Borrow and Private Markets, which ran on Solana, and Tokenized Pools, which listed pools on other chains, are gone.' },
  { date: '15 December 2026', tag: 'New', title: 'Verify the smart contracts', body: 'A public page that checks every smart contract the site uses, live from your browser: our own contracts are rebuilt from source and compared byte for byte with the chain, and the list itself is signed post-quantum. Index contracts for BNB Chain (PancakeSwap v3, USDT) are ready to deploy.' },
  { date: '14 December 2026', tag: 'Security', title: 'Signed transaction previews', body: 'Every swap route now arrives with a post-quantum signed preview of the exact transaction. Your browser checks it before your wallet opens, and refuses anything that was changed on the way.', to: '/quantum' },
  { date: '14 December 2026', tag: 'Security', title: 'Hardened security headers', body: 'The site can no longer be framed by other pages, never sniffs content types, sends a strict referrer and blocks camera, microphone and location access. HTTPS is enforced with HSTS.' },
  { date: '12 December 2026', tag: 'Security', title: 'Post-quantum private channel', body: 'Followed wallets and alert settings are now sealed in your browser with ML-KEM-768 (NIST FIPS 203) and X25519 before they reach our server, and replies come back sealed. Test it live on the Quantum page.', to: '/quantum' },
  { date: '12 December 2026', tag: 'Security', title: 'Encrypted storage on your device', body: 'Your AI model key and followed wallets are now stored with AES-256-GCM under a key your browser cannot export. Values saved in plain text by earlier versions are encrypted automatically.' },
  { date: '12 December 2026', tag: 'Security', title: 'Post-quantum signed data', body: 'Every price, pool, index and chart is now signed with ML-DSA-65 (NIST FIPS 204) and verified in your browser before it is shown. The public API carries the same signatures.', to: '/quantum' },
  { date: '12 December 2026', tag: 'New', title: 'Quantum exposure checker', body: 'See whether a wallet’s public key has been revealed on Ethereum, Base, Arbitrum, Optimism, Polygon and BNB Chain, and what that means.', to: '/quantum' },
  { date: '12 December 2026', tag: 'New', title: 'MetaMask, Rabby, Coinbase Wallet and Phantom', body: 'Connect any of the four in one click on desktop, or open Baoqi inside the wallet’s own app on your phone.' },
  { date: '12 December 2026', tag: 'New', title: 'Baoqi in Chinese', body: 'The whole site in Simplified Chinese with one tap on 中文. Tickers and brand names stay as they are.' },
  { date: '12 December 2026', tag: 'Improved', title: 'Charts and asset pages', body: 'Cleaner candle charts that ignore stray trades in thin pools, and clear states for assets with no on-chain pool yet.' },
  { date: '12 December 2026', tag: 'Improved', title: 'Terms of Service and Privacy Policy', body: 'Rewritten in full, with numbered clauses, a contents rail and a plain-language risk disclosure.', to: '/terms' },
]

const TAG: Record<Entry['tag'], string> = { New: t.color.mark, Improved: '#A1A1AA', Security: t.color.up }

export default function ChangelogPage() {
  return (
    <Page maxWidth={860}>
      <PageHero label="Changelog" title="What’s new." lead="Everything we ship that you can see, newest first." />
      <Box>
        {ENTRIES.map((e) => (
          <Box key={e.title} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '180px 1fr' }, gap: { xs: 1, md: 4 }, py: 3.5, borderTop: `1px solid ${t.color.border}` }}>
            <Box sx={{ display: 'flex', flexDirection: { xs: 'row', md: 'column' }, gap: 1.25, alignItems: { xs: 'center', md: 'flex-start' } }}>
              <Typography sx={{ ...t.type.small, color: t.color.textLabel, m: 0 }}>{e.date}</Typography>
              <Box component="span" sx={{ ...t.type.small, fontSize: 12, px: 1, py: 0.25, borderRadius: '999px', border: `1px solid ${TAG[e.tag]}`, color: TAG[e.tag] }}>{e.tag}</Box>
            </Box>
            <Box>
              <Typography sx={{ ...t.type.lead, color: t.color.text, m: 0 }}>{e.title}</Typography>
              <Typography sx={{ ...t.type.body, color: t.color.textMuted, mt: 1 }}>{e.body}</Typography>
              {e.to && (
                <Box component={Link} to={e.to} sx={{ display: 'inline-block', mt: 1.5, ...t.type.small, color: t.color.text }}>
                  Learn more →
                </Box>
              )}
            </Box>
          </Box>
        ))}
      </Box>
    </Page>
  )
}
