// Verify the contracts: every contract Rodra deploys or sends transactions to, checked live in the
// browser. The list comes from /api/contracts and its ML-DSA-65 signature is verified before it is used;
// Rodra's own contracts are rebuilt from the repository's source and compared byte for byte.
import { useState } from 'react'
import { Box, Button, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { t } from '../theme/tokens'
import { Lt } from '../theme/styles'
import { Page, PageHero, Panel } from './common'
import { verifiedJson } from '../lib/pq'
import { pub } from '../lib/base'
import { artifactHash, checkContract, type Check, type Registry, type RegistryChain, type RegistryContract } from '../lib/verifyContracts'
import { CheckIcon, CopyIcon, ExternalIcon, ShieldIcon } from '../components/icons'
import { Sk } from '../components/Skeleton'

const mono = { fontFamily: 'ui-monospace, Menlo, monospace' }
const GOOD = t.color.mark
const BAD = t.color.red

async function loadRegistry(): Promise<{ reg: Registry; signed: boolean }> {
  const url = pub('/api/contracts')
  const r = await fetch(url)
  if (!r.ok) throw new Error(`contracts list: ${r.status}`)
  const signed = !!r.headers.get('x-pq-sig')
  const j = await verifiedJson<{ ok: boolean; data: Registry }>(r, url)
  return { reg: j.data, signed }
}

function Status({ ok, children }: { ok: boolean | undefined; children: React.ReactNode }) {
  const color = ok === undefined ? t.color.textMuted : ok ? GOOD : BAD
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, color, fontSize: 13 }}>
      {ok ? <CheckIcon size={14} /> : <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', background: color, mx: 0.4 }} />}
      {children}
    </Box>
  )
}

function Line({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '190px minmax(0,1fr)' }, gap: { xs: 0.25, sm: 2 }, py: 0.75, borderTop: `1px solid ${t.color.border}` }}>
      <Typography sx={{ fontSize: 13, color: t.color.textLabel }}>{k}</Typography>
      <Box sx={{ fontSize: 13, minWidth: 0, overflowWrap: 'anywhere' }}>{children}</Box>
    </Box>
  )
}

function ContractCard({ chain, c, run }: { chain: RegistryChain; c: RegistryContract; run: number }) {
  const [copied, setCopied] = useState(false)
  const deployed = /^0x[0-9a-fA-F]{40}$/.test(c.address)
  const q = useQuery<Check>({ queryKey: ['verify', chain.id, c.address, run], queryFn: () => checkContract(chain, c), enabled: deployed, staleTime: Infinity, retry: 1 })
  const x = q.data
  return (
    <Panel sx={{ p: { xs: 2.5, md: 3 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography sx={{ fontSize: 16, fontWeight: 500 }}>{c.name}</Typography>
        <Box component="span" sx={{ fontSize: 11, px: 1, py: 0.25, borderRadius: 99, fontWeight: 600, background: c.kind === 'own' ? 'rgba(90,138,245,.16)' : 'rgba(22,163,74,.14)', color: c.kind === 'own' ? t.color.mark : '#15803D' }}>{c.kind === 'own' ? 'Rodra' : 'Third party'}</Box>
      </Box>
      <Typography sx={{ fontSize: 13, color: t.color.textMuted, mt: 0.75 }}>{c.role}</Typography>
      <Box sx={{ mt: 1.5 }}>
        <Line k="Address">
          {deployed ? (
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Box component="span" className="notranslate" translate="no" sx={mono}>{c.address}</Box>
              <Box component="button" type="button" onClick={() => { void navigator.clipboard.writeText(c.address); setCopied(true) }} aria-label="Copy address" sx={{ all: 'unset', cursor: 'pointer', color: t.color.textMuted, display: 'inline-flex' }}>{copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}</Box>
              <Box component="a" href={`${chain.explorer}/address/${c.address}#code`} target="_blank" rel="noopener noreferrer" sx={{ color: t.color.text, display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>Explorer <ExternalIcon size={11} /></Box>
            </Box>
          ) : <Status ok={undefined}>Not deployed on {chain.name} yet</Status>}
        </Line>
        {deployed && (
          <Line k="On the chain">
            {q.isLoading ? <Sk w={160} /> : x?.code === 'present' ? <Status ok>Contract code found, {x.size?.toLocaleString('en-US')} bytes</Status> : x?.code === 'none' ? <Status ok={false}>No contract at this address</Status> : <Status ok={undefined}>Could not reach {chain.name}. Run the checks again.</Status>}
          </Line>
        )}
        {deployed && c.kind === 'own' && (
          <Line k="Matches the source">
            {q.isLoading ? <Sk w={220} /> : x?.source === 'match' ? <Status ok>Rebuilt from <Box component="span" sx={mono}>{c.source}</Box> in your browser: identical, byte for byte</Status> : x?.source === 'mismatch' ? <Status ok={false}>The code on the chain is not what the source builds. Do not use it.</Status> : <Status ok={undefined}>Not checked: {x?.error ?? 'no answer'}</Status>}
          </Line>
        )}
        {deployed && c.kind === 'own' && (
          <Line k="Public verification">
            {q.isLoading ? <Sk w={180} /> : x?.sourcify === 'exact_match' || x?.sourcify === 'match' ? (
              <Status ok>Source published on <Box component="a" href={`https://repo.sourcify.dev/${chain.id}/${c.address}`} target="_blank" rel="noopener noreferrer" sx={{ color: 'inherit' }}>Sourcify</Box>{x.sourcify === 'exact_match' ? ', exact match' : ', partial match'}</Status>
            ) : x?.sourcify === 'none' ? <Status ok={undefined}>Not on Sourcify yet; the byte check above does not depend on it</Status> : <Status ok={undefined}>Sourcify did not answer</Status>}
          </Line>
        )}
        {x?.facts?.map((f) => <Line key={f.k} k={f.k}><Box component="span" className="notranslate" translate="no" sx={/^0x/.test(f.v) ? mono : undefined}>{f.v}</Box></Line>)}
        {x?.codeHash && <Line k="Code hash (keccak-256)"><Box component="span" className="notranslate" translate="no" sx={{ ...mono, color: t.color.textMuted, fontSize: 12 }}>{x.codeHash}</Box></Line>}
      </Box>
    </Panel>
  )
}

export default function ContractsPage() {
  const [run, setRun] = useState(0)
  const list = useQuery({ queryKey: ['contracts-registry', run], queryFn: loadRegistry, staleTime: Infinity, retry: 1 })
  return (
    <Page maxWidth={980}>
      <PageHero
        label="Smart contracts"
        title={<>Don’t trust us.<br />Check every smart contract.</>}
        lead="Every smart contract Rodra deploys or sends your transactions to, checked live against the chain in your browser, not on our server. Our own smart contracts are rebuilt here from the source code in the repository and compared byte for byte with what is deployed."
      />
      <Panel sx={{ p: { xs: 2.5, md: 3 }, mt: 3, display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <Box sx={{ color: list.data?.signed ? GOOD : t.color.textMuted, display: 'inline-flex' }}><ShieldIcon size={18} /></Box>
        <Typography sx={{ fontSize: 14, flex: 1, minWidth: 240 }}>
          {list.isLoading ? 'Reading the list of smart contracts…' : list.isError ? `The list could not be verified: ${(list.error as Error).message}` : list.data?.signed ? 'This list is signed with ML-DSA-65 (NIST FIPS 204) and the signature was checked in your browser before anything below was read.' : 'This list arrived without a signature.'}
        </Typography>
        <Button onClick={() => setRun((n) => n + 1)} sx={{ ...Lt, backdropFilter: 'none', height: 36, px: 2 }}>Run the checks again</Button>
      </Panel>
      {list.data?.reg.chains.map((chain) => (
        <Box key={chain.id} component="section" sx={{ mt: 5 }}>
          <Typography sx={{ ...t.type.overline, color: t.color.textLabel, mb: 1.5 }}>{chain.name} · chain {chain.id}</Typography>
          <Box sx={{ display: 'grid', gap: 2 }}>
            {chain.contracts.map((c) => <ContractCard key={`${c.name}-${c.address}`} chain={chain} c={c} run={run} />)}
          </Box>
        </Box>
      ))}
      <Panel sx={{ p: { xs: 2.5, md: 3 }, mt: 5 }}>
        <Typography sx={{ fontSize: 16, fontWeight: 500 }}>Check it without this page</Typography>
        <Typography sx={{ fontSize: 13, color: t.color.textMuted, mt: 1 }}>
          The source is in the repository under contracts/. Build it with solc 0.8.28, optimizer on with 1,000 runs, via-IR, EVM version paris, and compare the runtime code with the chain, or open the address on the explorer and Sourcify. Creation code hashes of what this page compares against:
        </Typography>
        <Box component="pre" className="notranslate" translate="no" sx={{ ...mono, m: 0, mt: 1.5, p: 2, borderRadius: t.radius.input, background: t.color.raised, fontSize: 12, overflowX: 'auto' }}>
          {`VerdexIndexFactory    ${artifactHash('factory')}\nVerdexIndexRouterPCS  ${artifactHash('router-pcs')}\nVerdexIndexRouterCL   ${artifactHash('router-cl')}\n\ncast code <address> --rpc-url https://bsc-rpc.publicnode.com`}
        </Box>
        <Typography sx={{ fontSize: 13, color: t.color.textMuted, mt: 1.5 }}>A matching byte check proves what the code is, not that it is safe: these contracts have not been audited by a third party.</Typography>
      </Panel>
    </Page>
  )
}
