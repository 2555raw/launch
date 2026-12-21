import { Box, Typography } from '@mui/material'
import { BRAND, LEGAL, t } from '../theme/tokens'
import { PLATFORM_FEE } from '../lib/autoInvest'
import { pub } from '../lib/base'

// The Terms of Service and the Privacy Policy. Each document is a list of numbered sections made of
// numbered clauses; the page renders a contents rail beside the text and anchors for every section.

const N = BRAND.name
const OPERATOR = LEGAL.entity || `the operator of ${N}`
const WE = LEGAL.entity ? `${LEGAL.entity} (“${N}”, “we”, “us” or “our”)` : `the operator of ${N} (“${N}”, “we”, “us” or “our”)`
const CONTACT = LEGAL.email ? `by email at ${LEGAL.email}` : 'through the contact details published on this website'
const FORUM = LEGAL.jurisdiction ? `the laws of ${LEGAL.jurisdiction}` : `the laws of the jurisdiction in which ${OPERATOR} is established`
const COURTS = LEGAL.jurisdiction ? `the courts of ${LEGAL.jurisdiction}` : `the competent courts of the jurisdiction in which ${OPERATOR} is established`
const FEE =
  PLATFORM_FEE > 0
    ? `${N} charges a service fee of ${(PLATFORM_FEE * 100).toFixed(2)}% of the value of each trade routed through the Interface. The fee is displayed in every quote before you sign the transaction.`
    : `${N} does not currently charge a fee of its own on swaps, bridges, recurring buys, order fills, vault rebalances or agent trades. Should this change, any fee will be displayed in every quote before you sign, and these Terms will be updated in advance.`

type Clause = string | { t: string; items: string[] }
type Section = { h: string; c: Clause[] }
type Doc = { title: string; notice?: string; intro: string[]; sections: Section[] }

const TERMS: Doc = {
  title: 'Terms of Service',
  notice: `Please read these Terms carefully. They set out the conditions on which you may use ${N}, including the risks of digital assets (Section 11), the disclaimer of warranties (Section 15) and the limitation of our liability (Section 16). ${N} never takes custody of your assets: every transaction is signed by you, in your own wallet, and cannot be reversed.`,
  intro: [
    `These Terms of Service (the “Terms”) constitute a legally binding agreement between you and ${WE} governing your access to and use of the ${N} website, web application, application programming interface and related services (together, the “Interface”).`,
  ],
  sections: [
    {
      h: 'Definitions',
      c: [
        {
          t: 'In these Terms, unless the context requires otherwise:',
          items: [
            '“Digital Asset” means any cryptographic token, stablecoin or other asset recorded on a blockchain, including Tokenized Assets.',
            '“Tokenized Asset” means a Digital Asset that represents, references or tracks the value of a security, fund, commodity, credit instrument or other real-world asset.',
            '“Issuer” means the third party that creates, issues, manages or redeems a Tokenized Asset.',
            '“Wallet” means a self-custodial software or hardware wallet controlled exclusively by you.',
            '“Third-Party Services” means any blockchain network, smart contract, protocol, liquidity source, routing service, bridge, Issuer, wallet provider, data provider or other service not operated by us.',
            '“Applicable Law” means all laws, regulations, sanctions and orders that apply to you, to us or to your use of the Interface.',
          ],
        },
      ],
    },
    {
      h: 'Acceptance of these Terms',
      c: [
        'By accessing or using the Interface, or by connecting a Wallet to it, you confirm that you have read, understood and agree to be bound by these Terms and by our Privacy Policy, which is incorporated into these Terms by reference. If you do not agree, you must not access or use the Interface.',
        'If you use the Interface on behalf of a company or other legal entity, you represent that you are authorised to bind that entity to these Terms, and “you” refers to that entity.',
      ],
    },
    {
      h: 'The Interface',
      c: [
        `${N} is a non-custodial software interface. It displays publicly available market and blockchain data and enables you to prepare transactions that interact directly with public blockchains, smart contracts and Third-Party Services.`,
        `${N} is not a broker, dealer, exchange, trading venue, custodian, investment adviser, bank or other financial institution, and does not provide any regulated financial service. We do not hold, control or have access to your Digital Assets or private keys, we do not execute transactions on your behalf, and we are not a party to any transaction between you and any Third-Party Service.`,
        'We may add, change or remove features of the Interface, and the availability of any asset, network or feature may vary by jurisdiction and over time.',
      ],
    },
    {
      h: 'Eligibility',
      c: [
        {
          t: 'To use the Interface, you represent and warrant that:',
          items: [
            'you are at least 18 years old, or the age of legal majority in your jurisdiction if higher, and have full legal capacity to enter into these Terms;',
            'you are not the subject of any economic or trade sanctions administered by the United Nations, the European Union, the United Kingdom, the United States or any other competent authority, and you are not located, organised or ordinarily resident in a country or territory subject to comprehensive sanctions;',
            'your use of the Interface, and of any Digital Asset you acquire through it, is permitted under the laws of the jurisdiction in which you are located; and',
            'you are not acting on behalf of any person who does not meet the conditions above.',
          ],
        },
        'Certain Tokenized Assets may only be offered to persons who meet specific requirements set by their Issuers, or may not be offered at all in certain jurisdictions. It is your responsibility to confirm that you are eligible before acquiring any such asset.',
      ],
    },
    {
      h: 'Tokenized assets and Issuers',
      c: [
        `Tokenized Assets displayed on the Interface are issued by independent Issuers. ${N} does not issue, sponsor, endorse, guarantee, custody or redeem any Tokenized Asset, and the display of an asset on the Interface is not a recommendation or an offer of that asset.`,
        'Your rights in respect of a Tokenized Asset, including any claim on an underlying asset, redemption rights, transfer restrictions and eligibility criteria, are determined solely by the documentation of the relevant Issuer. A Tokenized Asset may not confer ownership of, or shareholder, voting or dividend rights in, the asset it references, and its market price may deviate from the value of that asset.',
        'You are responsible for reviewing the documentation of each Issuer before acquiring its Tokenized Assets.',
      ],
    },
    {
      h: 'Wallets and transactions',
      c: [
        'You access the Interface by connecting a Wallet of your choice. You are solely responsible for the security of your Wallet, private keys, recovery phrase and devices. We will never ask you for your private keys or recovery phrase.',
        'Every transaction is signed and submitted to the relevant blockchain by your Wallet. Before signing, you are responsible for verifying all transaction details, including the asset, amount, recipient address, network, slippage tolerance, approvals and fees.',
        'Transactions recorded on a blockchain are final and irreversible. We cannot cancel, reverse or modify any transaction, or recover Digital Assets sent to an incorrect address or lost through a compromised Wallet.',
        'Quotes, estimated outputs and estimated completion times are indicative only. The final result of a transaction depends on market conditions and on the state of the blockchain at the time it is executed.',
      ],
    },
    {
      h: 'Fees and taxes',
      c: [
        FEE,
        'Network (gas) fees, and any fees charged by Issuers, decentralised exchanges, bridges, aggregators or other Third-Party Services, are determined by those parties, are payable by you and are outside our control.',
        'You are solely responsible for determining, reporting and paying any taxes that apply to your transactions. We do not provide tax advice and do not withhold or report taxes on your behalf.',
      ],
    },
    {
      h: 'Third-party services',
      c: [
        'The Interface relies on, integrates with and links to Third-Party Services, including, where you choose to use them, AI model providers and translation services. We do not control Third-Party Services and are not responsible for their availability, accuracy, security, legality or conduct.',
        'Your use of any Third-Party Service is at your own risk and is governed by that party’s own terms and policies. A link to or integration with a Third-Party Service is not an endorsement of it.',
      ],
    },
    {
      h: 'Automated features',
      c: [
        'Certain features, such as recurring buys, limit and stop orders, vaults and the agent, operate through smart contracts that you authorise from your Wallet and that may be executed by automated software. Execution depends on network conditions, liquidity, available balances and allowances, and on the continued operation of that software and of Third-Party Services.',
        'We do not guarantee that any automated instruction will be executed at a particular time or price, or at all. You may revoke an authorisation at any time from your Wallet, and you remain responsible for monitoring the instructions you have created.',
      ],
    },
    {
      h: 'No advice and no fiduciary duty',
      c: [
        'All prices, returns, rankings, backtests, analyses, indices and other content on the Interface are provided for general information only. They may be delayed, incomplete or inaccurate, and they do not constitute investment, financial, legal, tax or other advice, a recommendation, or an offer or solicitation to buy or sell any asset.',
        'Past performance is not a reliable indicator of future results. Nothing on the Interface creates any fiduciary or advisory relationship between you and us. You should obtain independent professional advice before making any financial decision.',
      ],
    },
    {
      h: 'Risk disclosure',
      c: [
        {
          t: 'Digital Assets and decentralised protocols involve a high degree of risk, and you may lose some or all of the value you commit. By using the Interface you acknowledge that you understand and accept these risks, including:',
          items: [
            'Market risk: the prices of Digital Assets, including Tokenized Assets, can be extremely volatile and can fall to zero.',
            'Smart contract risk: smart contracts may contain errors or vulnerabilities, or be exploited, notwithstanding any audit.',
            'Liquidity risk: you may be unable to buy, sell, bridge or redeem an asset at the expected price, in the expected time, or at all.',
            'Issuer and counterparty risk: an Issuer or other counterparty may become insolvent, suspend redemptions or fail to honour its obligations.',
            'Stablecoin risk: a stablecoin may lose its peg or be frozen by its issuer.',
            'Network risk: blockchains and bridges may experience congestion, forks, outages, censorship or attacks.',
            'Regulatory risk: changes in Applicable Law may restrict or prohibit the use, transfer or holding of certain assets.',
          ],
        },
        'This list is not exhaustive. You should only commit amounts you can afford to lose.',
      ],
    },
    {
      h: 'Prohibited use',
      c: [
        {
          t: 'You agree not to, and not to allow any other person to:',
          items: [
            'use the Interface in breach of Applicable Law, including laws on anti-money laundering, counter-terrorist financing and sanctions;',
            'use the Interface in connection with fraud, market manipulation, wash trading or any other deceptive or abusive practice;',
            'access the Interface through means designed to circumvent geographic or other access restrictions;',
            'interfere with, disrupt, overload or attempt to gain unauthorised access to the Interface, its infrastructure or any related system, including through automated means that place an unreasonable load on it;',
            'copy, modify or create derivative works of the Interface’s branding or content, except as permitted by an applicable open-source licence; or',
            'infringe the intellectual property, privacy or other rights of any person.',
          ],
        },
      ],
    },
    {
      h: 'Compliance and restriction of access',
      c: [
        'We may, at our discretion and without prior notice, restrict or block access to the Interface, or to particular features or assets, for any person, Wallet address or jurisdiction where we reasonably believe this is necessary to comply with Applicable Law, to protect users or the Interface, or to respond to a request of a competent authority.',
        'We may use third-party tools to screen Wallet addresses against sanctions lists and other risk indicators.',
      ],
    },
    {
      h: 'Intellectual property',
      c: [
        `The ${N} name, logo, visual identity and content of the Interface are owned by ${OPERATOR} or its licensors and are protected by intellectual property laws. Except as expressly permitted by these Terms or by an applicable open-source licence, no right or licence is granted to you in respect of them.`,
        'Parts of the source code of the Interface are made available under open-source licences, and those licences govern your use of that code.',
        'If you submit feedback or suggestions about the Interface, you grant us a perpetual, irrevocable, royalty-free licence to use them for any purpose without obligation to you.',
      ],
    },
    {
      h: 'Disclaimer of warranties',
      c: [
        'The Interface is provided on an “as is” and “as available” basis. To the fullest extent permitted by Applicable Law, we disclaim all representations and warranties of any kind, whether express, implied or statutory, including any warranties of merchantability, fitness for a particular purpose, title, non-infringement, accuracy, and uninterrupted, secure or error-free operation.',
        'We do not warrant that any data displayed on the Interface is complete, accurate or current, or that any transaction will be executed successfully.',
      ],
    },
    {
      h: 'Limitation of liability',
      c: [
        `To the fullest extent permitted by Applicable Law, neither ${OPERATOR} nor its affiliates, directors, officers, employees, contractors or licensors shall be liable for any indirect, incidental, special, consequential, exemplary or punitive damages, or for any loss of profits, revenue, business, data, goodwill or Digital Assets, arising out of or in connection with these Terms, the Interface or any Third-Party Service, however caused and whether in contract, tort (including negligence) or otherwise, even if advised of the possibility of such damages.`,
        'To the fullest extent permitted by Applicable Law, our aggregate liability arising out of or in connection with these Terms or the Interface shall not exceed the greater of (a) the fees, if any, that you paid to us in the twelve (12) months preceding the event giving rise to the claim, and (b) one hundred United States dollars (USD 100).',
        'Nothing in these Terms excludes or limits any liability that cannot be excluded or limited under Applicable Law, including liability for fraud, or for death or personal injury caused by negligence.',
      ],
    },
    {
      h: 'Indemnification',
      c: [
        `You agree to indemnify, defend and hold harmless ${OPERATOR} and its affiliates, directors, officers, employees and contractors from and against any claims, liabilities, damages, losses and expenses, including reasonable legal fees, arising out of or in connection with your breach of these Terms, your breach of Applicable Law, or your infringement of the rights of any third party.`,
      ],
    },
    {
      h: 'Suspension and termination',
      c: [
        'You may stop using the Interface at any time. We may suspend or terminate your access to all or part of the Interface at any time, with or without notice, including if we reasonably believe that you have breached these Terms or Applicable Law.',
        'Suspension or termination does not affect transactions already recorded on a blockchain or any authorisation you have granted from your Wallet, which you may revoke at any time. Sections 5, 7, 10, 11 and 14 to 21 survive any termination.',
      ],
    },
    {
      h: 'Force majeure',
      c: [
        'We shall not be liable for any delay or failure to perform resulting from events beyond our reasonable control, including failures of blockchains, Third-Party Services, telecommunications or power, cyberattacks, natural disasters, epidemics, war, civil unrest, acts of government or changes in Applicable Law.',
      ],
    },
    {
      h: 'Governing law and disputes',
      c: [
        `These Terms, and any dispute or claim arising out of or in connection with them or their subject matter, are governed by ${FORUM}, without regard to its conflict-of-laws rules.`,
        `Before bringing any claim, you agree to contact us and attempt in good faith to resolve the dispute informally for a period of at least thirty (30) days. If the dispute is not resolved within that period, it shall be submitted to the exclusive jurisdiction of ${COURTS}.`,
        'Nothing in this Section deprives a consumer of the protection of any mandatory provision of the law of their country of residence, or of the right to bring proceedings in the courts of that country where Applicable Law so provides.',
      ],
    },
    {
      h: 'General provisions',
      c: [
        'Entire agreement. These Terms, together with the Privacy Policy, constitute the entire agreement between you and us regarding the Interface and supersede any prior agreement or understanding.',
        'Amendments. We may amend these Terms from time to time. The amended Terms take effect when published on this page, as indicated by the “Last updated” date. Your continued use of the Interface after that date constitutes acceptance of the amended Terms.',
        'Severability. If any provision of these Terms is held invalid or unenforceable, the remaining provisions remain in full force and effect, and the affected provision shall be applied to the maximum extent permitted.',
        'No waiver. Our failure to enforce any right or provision of these Terms is not a waiver of that right or provision.',
        'Assignment. You may not assign or transfer your rights or obligations under these Terms without our prior written consent. We may assign our rights and obligations to an affiliate or to a successor in connection with a merger, acquisition or sale of assets.',
        'Language. These Terms are written in English. Any translation, including an automatic translation displayed by the Interface, is provided for convenience only; in the event of any inconsistency, the English version prevails.',
      ],
    },
    {
      h: 'Contact',
      c: [`If you have any question about these Terms, or wish to send us a legal notice, please contact us ${CONTACT}.`],
    },
  ],
}

const PRIVACY: Doc = {
  title: 'Privacy Policy',
  notice: `${N} is built to collect as little as possible. There are no user accounts, no advertising and no analytics or tracking scripts. We never ask for your name, email address or identity documents, and we do not sell personal information.`,
  intro: [
    `This Privacy Policy explains how ${WE} processes information when you use the ${N} website and web application (the “Interface”), what is shared with third parties, and the rights you have.`,
  ],
  sections: [
    {
      h: 'Who we are',
      c: [`The Interface is operated by ${OPERATOR}, which is responsible, as data controller, for the limited personal information processed by our own servers as described in this policy. You can contact us ${CONTACT}.`],
    },
    {
      h: 'Information we process',
      c: [
        'Server logs. Like any website, our servers receive technical data with each request, such as your IP address, browser type and the page requested. We use it only to operate, secure and troubleshoot the service, and we do not combine it with other data to identify you.',
        'Notifications (optional). If you enable notifications, our server stores your browser’s push subscription and the Wallet addresses you have chosen to follow, so that it can send you the alerts you requested. Turning notifications off deletes this information.',
        'Public blockchain data. Wallet addresses and transactions are public by nature. When you connect a Wallet, the Interface reads public data associated with that address in order to display it to you.',
      ],
    },
    {
      h: 'Purposes and legal bases',
      c: [
        {
          t: 'Where data protection law requires a legal basis, we rely on:',
          items: [
            'our legitimate interests in operating, securing and improving the Interface and preventing abuse, for server logs and rate limiting;',
            'your consent, for notifications and optional translation, which you may withdraw at any time; and',
            'compliance with legal obligations, where we are required by law to retain or disclose information.',
          ],
        },
      ],
    },
    {
      h: 'Information stored on your device',
      c: [
        'Preferences, drafts, recurring-buy plans, orders, vaults, your watchlist and your language choice are stored in your browser’s local storage and linked to the Wallet that created them. They do not leave your device unless you choose to export or share them.',
        'If you use the agent with your own AI model key, that key is stored in local storage on your device only and can be removed at any time with “Forget key”.',
        'The installable app caches the Interface’s code and artwork so that it can open offline. It does not cache prices, quotes or Wallet activity.',
      ],
    },
    {
      h: 'Third parties',
      c: [
        {
          t: 'When you use certain features, your browser sends the minimum data required directly to the following providers, whose own privacy policies apply:',
          items: [
            'Routing and quotes: the token pair, amount, your Wallet address and, where relevant, the receiving address are sent to the LI.FI routing service to price and build swaps, bridges and purchases.',
            'Blockchain access: balances, allowances and transaction status are read from public RPC endpoints of the relevant networks, which receive your IP address and the addresses queried.',
            'Wallet providers: your Wallet software processes the transactions you review and sign, under its own terms.',
            'Long and short: market data and, if you enable trading, your Wallet address, orders and account data are exchanged directly between your browser and Aster.',
            'Launchpad: the image, name, links and description of a token you launch, and your Wallet address, are sent to Flap, which publishes them on IPFS.',
            'AI agent (optional): only if you add your own key, your messages and the data the agent retrieves for you are sent from your browser to the provider you selected (Anthropic or OpenAI). We are not a party to that exchange and do not see it.',
            'Translation (optional): only if you select 中文, page text is sent to Google’s translation service, which sets a “googtrans” cookie to remember the language. Switching back to English removes it.',
          ],
        },
        'We do not sell, rent or trade personal information, and we do not share it with advertisers.',
      ],
    },
    {
      h: 'Cookies',
      c: ['The Interface does not use advertising or analytics cookies. The only cookie it may set is the “googtrans” language cookie described above, and only if you choose to translate the Interface.'],
    },
    {
      h: 'International transfers',
      c: ['Our hosting and the third-party providers listed above may process information in countries other than your own. Where data protection law requires it, such transfers are made subject to appropriate safeguards, such as standard contractual clauses.'],
    },
    {
      h: 'Security',
      c: [
        `${N} never holds your funds, private keys or recovery phrase, and will never ask for them. Every transfer is a transaction that you review and sign in your own Wallet.`,
        'Data the Interface serves is signed with ML-DSA-65 (NIST FIPS 204) and verified in your browser. Personal information sent to our servers, such as the wallet addresses you follow for notifications, is encrypted in your browser using a hybrid of ML-KEM-768 (NIST FIPS 203) and X25519 with AES-256-GCM before transmission, in addition to transport encryption. Private settings kept on your device, such as an AI model key, are encrypted with AES-256-GCM under a non-extractable key generated by your browser. Swap and bridge quotes are requested through our servers, which forward the request (wallet address, tokens and amounts) to the route provider and return it with a signed preview of the transaction; we do not store these requests beyond short-lived rate-limiting records.',
        'We apply reasonable technical and organisational measures to protect the information processed by our servers. No system is completely secure, however, and we cannot guarantee absolute security.',
      ],
    },
    {
      h: 'Retention',
      c: ['Server logs are kept only for as long as needed for security and troubleshooting purposes. Notification data is kept until you turn notifications off. Data stored in your browser remains until you clear it.'],
    },
    {
      h: 'Your rights',
      c: [
        'Depending on where you live, you may have the right to access, rectify, erase or restrict the processing of your personal information, to object to its processing, to data portability, to withdraw consent at any time, and to lodge a complaint with your local data protection authority.',
        `Because we hold very little information, most of it can be removed by you directly: clearing your browser’s site data deletes everything stored on your device, and turning notifications off deletes your subscription from our server. For any other request, contact us ${CONTACT}. We may need to verify your request before acting on it.`,
      ],
    },
    {
      h: 'Children',
      c: ['The Interface is not intended for anyone under 18 years of age, and we do not knowingly process personal information about children.'],
    },
    {
      h: 'Changes to this policy',
      c: ['We may update this Privacy Policy from time to time. The updated policy takes effect when published on this page, as indicated by the “Last updated” date.'],
    },
    {
      h: 'Contact',
      c: [`For any question about this policy or your personal information, contact us ${CONTACT}.`],
    },
  ],
}

const body = { ...t.type.body, color: t.color.textMuted, m: 0 }
const anchor = (i: number) => `section-${i + 1}`
const numCol = { xs: '40px minmax(0, 1fr)', md: '52px minmax(0, 1fr)' }

function ClauseText({ n, c }: { n: string; c: Clause }) {
  const text = typeof c === 'string' ? c : c.t
  // A clause that opens with a short heading ("Severability. ...") shows that heading in the text colour.
  const m = /^([A-Z][A-Za-z ()-]{2,40})\. (.*)$/s.exec(text)
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: numCol, mt: 1.75 }}>
      <Typography sx={{ ...body, color: t.color.textLabel, fontVariantNumeric: 'tabular-nums' }}>{n}</Typography>
      <Box>
        <Typography sx={body}>
          {m ? (
            <>
              <Box component="span" sx={{ color: t.color.text, fontWeight: 500 }}>{m[1]}.</Box> {m[2]}
            </>
          ) : (
            text
          )}
        </Typography>
        {typeof c !== 'string' && (
          <Box component="ol" sx={{ ...body, mt: 1, pl: 2.75, display: 'grid', gap: 0.75, listStyleType: 'lower-alpha', '& li::marker': { color: t.color.textLabel } }}>
            {c.items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </Box>
        )}
      </Box>
    </Box>
  )
}

const TABS = [
  { k: 'terms', label: 'Terms of Service' },
  { k: 'privacy', label: 'Privacy Policy' },
] as const

const chip = { px: 1.5, py: 0.75, borderRadius: '8px', border: `1px solid ${t.color.border}`, background: 'none', color: t.color.textMuted, font: 'inherit', textDecoration: 'none', cursor: 'pointer', '&:hover': { color: t.color.text } }

export default function LegalPage({ kind }: { kind: 'terms' | 'privacy' }) {
  const d = kind === 'terms' ? TERMS : PRIVACY
  return (
    <Box sx={{ maxWidth: 1240, mx: 'auto', px: t.layout.gutter, boxSizing: 'content-box', pt: { xs: 5, md: 9 }, '@media print': { pt: 0, '& .no-print': { display: 'none' } } }}>
      <Box sx={{ pb: { xs: 4, md: 5 }, borderBottom: `1px solid ${t.color.border}` }}>
        <Typography sx={{ ...t.type.overline, color: t.color.textLabel, m: 0 }}>Legal</Typography>
        <Typography component="h1" sx={{ ...t.type.pageTitle, color: t.color.text, mt: 1.5, mb: 0 }}>
          {d.title}
        </Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: { xs: 1.5, md: 3 }, mt: 2.5, ...t.type.small, color: t.color.textMuted }}>
          <span>Last updated: {LEGAL.updated}</span>
          {LEGAL.entity && <span>{LEGAL.entity}</span>}
          <Box className="no-print" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, ml: { md: 'auto' } }}>
            {TABS.map((x) => (
              <Box key={x.k} component="a" href={pub(`/${x.k}`)} aria-current={x.k === kind ? 'page' : undefined} sx={{ ...chip, ...(x.k === kind && { borderColor: t.color.borderStrong, color: t.color.text }) }}>
                {x.label}
              </Box>
            ))}
            <Box component="button" type="button" onClick={() => window.print()} sx={chip}>
              Print
            </Box>
          </Box>
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '260px minmax(0, 1fr)' }, columnGap: { md: 8 }, mt: { xs: 4, md: 6 } }}>
        <Box component="nav" aria-label="Contents" className="no-print" sx={{ display: { xs: 'none', md: 'block' }, position: 'sticky', top: 100, alignSelf: 'start', maxHeight: 'calc(100vh - 120px)', overflowY: 'auto' }}>
          <Typography sx={{ ...t.type.overline, color: t.color.textLabel, m: 0, mb: 1.5 }}>Contents</Typography>
          <Box component="ol" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 0.25 }}>
            {d.sections.map((s, i) => (
              <li key={s.h}>
                <Box component="a" href={`#${anchor(i)}`} sx={{ display: 'flex', gap: 1.25, py: 0.6, ...t.type.small, color: t.color.textMuted, textDecoration: 'none', '&:hover': { color: t.color.text } }}>
                  <Box component="span" sx={{ width: 18, flexShrink: 0, color: t.color.textLabel, fontVariantNumeric: 'tabular-nums' }}>{i + 1}</Box>
                  {s.h}
                </Box>
              </li>
            ))}
          </Box>
        </Box>

        <Box component="article" sx={{ maxWidth: 780, minWidth: 0 }}>
          {d.notice && (
            <Box sx={{ p: { xs: 2.5, md: 3 }, borderRadius: '12px', border: `1px solid ${t.color.border}`, borderLeft: `3px solid ${t.color.mark}`, background: 'rgba(var(--ink),.02)', mb: 4 }}>
              <Typography sx={{ ...body, color: t.color.text }}>{d.notice}</Typography>
            </Box>
          )}
          {d.intro.map((p) => (
            <Typography key={p} sx={{ ...body, mb: 2 }}>{p}</Typography>
          ))}
          {d.sections.map((s, i) => (
            <Box key={s.h} component="section" id={anchor(i)} sx={{ pt: { xs: 4, md: 5 }, scrollMarginTop: 90 }}>
              <Typography component="h2" sx={{ ...t.type.h3, fontSize: { xs: 24, md: 30 }, color: t.color.text, m: 0, display: 'grid', gridTemplateColumns: numCol }}>
                <span>{i + 1}.</span>
                <span>{s.h}</span>
              </Typography>
              {s.c.map((c, j) => (
                <ClauseText key={j} n={s.c.length > 1 ? `${i + 1}.${j + 1}` : ''} c={c} />
              ))}
            </Box>
          ))}
          <Typography sx={{ ...t.type.small, color: t.color.textLabel, mt: 6, pt: 3, borderTop: `1px solid ${t.color.border}` }}>
            © {new Date().getFullYear()} {LEGAL.entity || N}. All rights reserved.
          </Typography>
        </Box>
      </Box>
    </Box>
  )
}
