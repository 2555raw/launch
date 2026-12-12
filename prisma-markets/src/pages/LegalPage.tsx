import { Box, Typography } from '@mui/material'
import { BRAND, LEGAL, t } from '../theme/tokens'
import { PLATFORM_FEE } from '../lib/autoInvest'
import { Page } from './common'

const N = BRAND.name
const WE = LEGAL.entity ? `${LEGAL.entity} (“${N}”, “we”, “us” or “our”)` : `the operator of ${N} (“${N}”, “we”, “us” or “our”)`
const CONTACT = LEGAL.email ? `by email at ${LEGAL.email}` : 'through the contact details published on this website'
const LAW = LEGAL.jurisdiction
  ? `These Terms, and any dispute arising out of or in connection with them, are governed by the laws of ${LEGAL.jurisdiction}, and the courts of ${LEGAL.jurisdiction} have exclusive jurisdiction, without prejudice to any mandatory consumer protection rights you may have where you live.`
  : `These Terms, and any dispute arising out of or in connection with them, are governed by the laws of the jurisdiction in which ${N}’s operator is established, without prejudice to any mandatory consumer protection rights you may have where you live.`
const FEE =
  PLATFORM_FEE > 0
    ? `${N} charges a service fee of ${(PLATFORM_FEE * 100).toFixed(2)}% on trades routed through the Interface. The fee is shown in every quote before you sign.`
    : `${N} currently charges no fee of its own on swaps, bridges, recurring buys, order fills, vault rebalances or agent trades. If that changes, the fee will be shown in every quote before you sign, and these Terms will be updated.`

type Section = { h: string; p?: string[]; items?: string[] }
type Doc = { title: string; intro: string[]; sections: Section[] }

const TERMS: Doc = {
  title: 'Terms of Service',
  intro: [
    `These Terms of Service (“Terms”) govern your access to and use of the ${N} website, web application and related services (together, the “Interface”), provided by ${WE}.`,
    'By accessing or using the Interface you confirm that you have read, understood and accept these Terms. If you do not accept them, you must not use the Interface.',
  ],
  sections: [
    {
      h: '1. The Interface',
      p: [
        `${N} is a non-custodial software interface. It displays publicly available market and blockchain data and helps you prepare transactions that interact with public blockchains, decentralised protocols, smart contracts and third-party services.`,
        `${N} is not a broker, dealer, exchange, custodian, investment adviser or financial institution. We do not hold, control or have access to your digital assets or private keys, we do not execute transactions on your behalf, and we cannot reverse, cancel or modify any transaction.`,
      ],
    },
    {
      h: '2. Eligibility',
      items: [
        'You must be at least 18 years old and have full legal capacity to enter into these Terms.',
        'You must not be the subject of any economic or trade sanctions, nor located, organised or resident in a country or territory subject to comprehensive sanctions.',
        'You are responsible for ensuring that your use of the Interface, and any asset you acquire through it, is lawful in the jurisdiction where you are located. Some assets and features are not available in every jurisdiction.',
      ],
    },
    {
      h: '3. Tokenized assets',
      p: [
        `Tokenized stocks, funds, commodities, credit and treasury products shown on the Interface are issued by independent third parties (“Issuers”). ${N} does not issue, sponsor, guarantee or redeem any of them.`,
        'Your rights in any tokenized asset, including any claim on an underlying security or commodity, redemption rights and eligibility requirements, are determined solely by the relevant Issuer’s own terms. Tokenized assets may not confer shareholder or voting rights and may differ in price from the asset they reference. Please read each Issuer’s documentation before acquiring its tokens.',
      ],
    },
    {
      h: '4. Your wallet and your transactions',
      items: [
        'You connect to the Interface using a self-custodial wallet of your choice. You are solely responsible for the security of your wallet, seed phrase and devices.',
        'Every transaction is signed and broadcast by your own wallet. Before signing, you are responsible for reviewing the transaction details, including the amounts, addresses, network, slippage and fees.',
        'Transactions recorded on a blockchain are final and irreversible. Neither we nor anyone else can recover assets sent to a wrong address or lost through a compromised wallet.',
      ],
    },
    {
      h: '5. Fees',
      p: [FEE, 'Network (gas) fees, and any fees charged by Issuers, decentralised exchanges, bridges, aggregators or other third parties, are payable by you and are not controlled by us.'],
    },
    {
      h: '6. Third-party services',
      p: [
        'The Interface relies on and links to services operated by others, including blockchain networks, RPC providers, routing and liquidity aggregators, bridges, lending protocols, Issuers, wallet providers and, where you choose to use them, AI model providers and translation services. We do not control these services and are not responsible for their availability, accuracy, security or conduct. Your use of them is subject to their own terms and policies.',
      ],
    },
    {
      h: '7. Information only, no advice',
      p: [
        'All prices, returns, rankings, backtests and other content on the Interface are provided for general information only, may be delayed or inaccurate, and do not constitute investment, financial, legal, tax or other advice, or an offer or solicitation to buy or sell any asset. Past performance is not indicative of future results. You should seek independent professional advice before making any decision.',
      ],
    },
    {
      h: '8. Risks',
      p: ['Using digital assets and decentralised protocols involves significant risk, and you may lose some or all of the value you commit. By using the Interface you acknowledge and accept, among others, the following risks:'],
      items: [
        'market risk: prices of digital and tokenized assets can be highly volatile;',
        'smart contract risk: contracts may contain defects or be exploited, despite audits;',
        'liquidity risk: you may be unable to buy, sell or redeem an asset at the expected price or at all;',
        'issuer and counterparty risk: an Issuer may fail, suspend redemptions or be unable to honour its obligations;',
        'network risk: blockchains and bridges may be congested, forked, halted or attacked;',
        'regulatory risk: changes in law may restrict or prohibit certain assets or activities.',
      ],
    },
    {
      h: '9. Prohibited use',
      p: ['You agree not to use the Interface to:'],
      items: [
        'violate any applicable law or regulation, including anti-money-laundering, counter-terrorist-financing and sanctions laws;',
        'engage in fraud, market manipulation or any deceptive practice;',
        'interfere with, disrupt or attempt to gain unauthorised access to the Interface or its infrastructure, including by automated means that place an unreasonable load on it;',
        'infringe the intellectual property or other rights of any person.',
      ],
    },
    {
      h: '10. Intellectual property',
      p: [
        `The ${N} name, logo and visual identity are the property of ${N}’s operator or its licensors. Parts of the Interface’s source code are made available under open-source licences, and those licences govern your use of that code. Nothing in these Terms grants you any other right to use our names, logos or trademarks.`,
      ],
    },
    {
      h: '11. Disclaimer of warranties',
      p: [
        'The Interface is provided on an “as is” and “as available” basis. To the fullest extent permitted by law, we disclaim all warranties, express or implied, including warranties of merchantability, fitness for a particular purpose, non-infringement, accuracy and uninterrupted or error-free operation.',
      ],
    },
    {
      h: '12. Limitation of liability',
      p: [
        `To the fullest extent permitted by law, ${N}, its operator and their affiliates, officers, employees and contributors will not be liable for any indirect, incidental, special, consequential or punitive damages, or for any loss of profits, revenue, data, digital assets or goodwill, arising out of or in connection with your use of, or inability to use, the Interface or any third-party service.`,
        'Nothing in these Terms excludes or limits liability that cannot be excluded or limited under applicable law.',
      ],
    },
    {
      h: '13. Indemnity',
      p: [`You agree to indemnify and hold harmless ${N}, its operator and their affiliates from any claim, loss or expense, including reasonable legal fees, arising out of your breach of these Terms or your violation of any law or the rights of a third party.`],
    },
    {
      h: '14. Changes and availability',
      p: [
        'We may modify, suspend or discontinue all or part of the Interface at any time, and may restrict access in certain jurisdictions. We may update these Terms from time to time; the date at the top of this page shows when they last changed. Your continued use of the Interface after an update constitutes acceptance of the revised Terms.',
      ],
    },
    { h: '15. Governing law', p: [LAW] },
    { h: '16. Contact', p: [`If you have any questions about these Terms, please contact us ${CONTACT}.`] },
  ],
}

const PRIVACY: Doc = {
  title: 'Privacy Policy',
  intro: [
    `This Privacy Policy explains how ${WE} handles information when you use the ${N} website and web application (the “Interface”).`,
    `${N} is designed to collect as little as possible. There are no user accounts, no advertising and no analytics or tracking scripts. Most of what the Interface does happens in your own browser, and this policy sets out exactly what leaves it, and to whom.`,
  ],
  sections: [
    {
      h: '1. Information we process',
      items: [
        'Server logs: like any website, our servers receive technical data with each request, such as your IP address, browser type and the page requested. We use it only to operate, secure and troubleshoot the service, and do not combine it with any other data.',
        'Notifications (optional): if you enable notifications, our server stores your browser’s push subscription and the wallet addresses you chose to follow, so that it can send the alerts you asked for. Turning notifications off deletes them.',
        'Gift claims (optional): if you claim a gift link, our server relays the claim transaction and uses your IP address to limit abuse.',
        'We do not ask for your name, email address or any identity document, and we do not sell personal information.',
      ],
    },
    {
      h: '2. Information stored on your device',
      items: [
        'Preferences, drafts, recurring-buy plans, orders, vaults, your watchlist and your language choice are stored in your browser’s local storage, linked to the wallet that created them. They do not leave your device unless you export or share them.',
        'If you use the Agent with your own AI model key, the key is stored in local storage on that device only, and can be removed at any time with “Forget key”.',
        'The installable app caches the site’s code and artwork so it can open offline. It does not cache prices, quotes or wallet activity.',
      ],
    },
    {
      h: '3. Information shared with third parties',
      p: ['When you use certain features, your browser sends the minimum data needed directly to the following providers, whose own privacy policies apply:'],
      items: [
        'Quotes and routing: the token pair, amount, your wallet address and, where relevant, the receiving address are sent to the LI.FI routing API to price and build swaps, bridges and buys.',
        'Blockchain data: balances, allowances and transaction status are read from public RPC endpoints of the relevant networks, which receive your IP address and the addresses queried.',
        'Transactions: every transaction is signed and broadcast by your own wallet. Information recorded on a public blockchain is public and permanent by nature, and cannot be deleted by us or anyone else.',
        'AI Agent (optional): only if you add your own key, your messages and the data the Agent looks up for you are sent from your browser to the provider you selected (Anthropic or OpenAI). We are not part of that exchange and do not see it.',
        'Translation (optional): only if you select 中文, the page text is sent to Google’s translation service, which sets a “googtrans” cookie to remember the language. Switching back to English removes it.',
      ],
    },
    {
      h: '4. Cookies',
      p: ['The Interface does not use advertising or analytics cookies. The only cookie it may set is the “googtrans” language cookie described above, and only if you choose to translate the site.'],
    },
    {
      h: '5. Security',
      p: [`${N} never holds your funds, private keys or seed phrase, and will never ask for them. Every transfer is a transaction you review and sign in your own wallet.`],
    },
    {
      h: '6. Retention',
      p: ['Server logs are kept only for as long as needed for security and troubleshooting. Notification data is kept until you turn notifications off. Data in your browser stays until you clear it.'],
    },
    {
      h: '7. Your rights',
      p: [
        `Depending on where you live, you may have the right to access, correct, delete or restrict the processing of your personal information, to object to it, and to lodge a complaint with your local data protection authority. Because we hold very little information, most of it can be removed by you directly: clearing your browser’s site data deletes everything stored on your device, and turning notifications off deletes your subscription from our server. For any other request, contact us ${CONTACT}.`,
      ],
    },
    { h: '8. Children', p: ['The Interface is not intended for anyone under 18, and we do not knowingly process information about children.'] },
    { h: '9. Changes to this policy', p: ['We may update this Privacy Policy from time to time. The date at the top of this page shows when it last changed.'] },
    { h: '10. Contact', p: [`For any question about this policy or your information, contact us ${CONTACT}.`] },
  ],
}

export default function LegalPage({ kind }: { kind: 'terms' | 'privacy' }) {
  const d = kind === 'terms' ? TERMS : PRIVACY
  return (
    <Page maxWidth={820}>
      <Typography component="h1" sx={{ ...t.type.pageTitle, color: t.color.text }}>
        {d.title}
      </Typography>
      <Typography sx={{ ...t.type.caption, color: t.color.textLabel, mt: 1.5 }}>Last updated: {LEGAL.updated}</Typography>
      {d.intro.map((p) => (
        <Typography key={p} sx={{ ...t.type.body, color: t.color.textMuted, mt: 3 }}>{p}</Typography>
      ))}
      {d.sections.map((s) => (
        <Box key={s.h} component="section" sx={{ mt: 4.5 }}>
          <Typography component="h2" sx={{ ...t.type.h3, color: t.color.text }}>
            {s.h}
          </Typography>
          {s.p?.map((p) => (
            <Typography key={p} sx={{ ...t.type.body, color: t.color.textMuted, mt: 1.25 }}>{p}</Typography>
          ))}
          {s.items && (
            <Box component="ul" sx={{ ...t.type.body, color: t.color.textMuted, mt: 1.25, pl: 2.5, display: 'grid', gap: 0.75 }}>
              {s.items.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </Box>
          )}
        </Box>
      ))}
    </Page>
  )
}
