// Checks for /contracts, run in the browser against the chain itself. For Rodra's own contracts the
// runtime bytecode is rebuilt from the compiled source in the repository: the creation code is run with
// eth_call (with the constructor values the live contract reports) and what it returns is compared byte for
// byte with the code at the address. Third-party contracts are checked to exist, with their code hash.
import { createPublicClient, encodeDeployData, fallback, http, keccak256, parseAbi, type Address, type Hex } from 'viem'
import factoryArtifact from '../../contracts/VerdexIndexFactory.json'
import routerCLArtifact from '../../contracts/VerdexIndexRouterCL.json'
import routerPCSArtifact from '../../contracts/VerdexIndexRouterPCS.json'
import quantumVaultArtifact from '../../contracts/RodraQuantumVault.json'

export type RegistryContract = { kind: 'own' | 'external'; name: string; address: string; role: string; artifact?: 'factory' | 'router-pcs' | 'router-cl' | 'quantum-vault'; source?: string }
export type RegistryChain = { id: number; key: string; name: string; explorer: string; rpc: string[]; contracts: RegistryContract[] }
export type Registry = { note: string; chains: RegistryChain[] }

export type Check = {
  code: 'none' | 'present' | 'error'
  size?: number
  codeHash?: Hex
  source?: 'match' | 'mismatch' | 'error'
  sourcify?: 'exact_match' | 'match' | 'none' | 'error'
  facts?: { k: string; v: string }[]
  error?: string
}

const ARTIFACTS = {
  factory: { abi: factoryArtifact.abi, bytecode: factoryArtifact.bytecode as Hex },
  'router-pcs': { abi: routerPCSArtifact.abi, bytecode: routerPCSArtifact.bytecode as Hex },
  'quantum-vault': { abi: quantumVaultArtifact.abi, bytecode: quantumVaultArtifact.bytecode as Hex },
  'router-cl': { abi: routerCLArtifact.abi, bytecode: routerCLArtifact.bytecode as Hex },
} as const
export const artifactHash = (a: keyof typeof ARTIFACTS) => keccak256(ARTIFACTS[a].bytecode)

const routerReads = parseAbi([
  'function factory() view returns (address)',
  'function usdg() view returns (address)',
  'function verdex() view returns (address)',
  'function treasury() view returns (address)',
  'function feeBps() view returns (uint16)',
  'function owner() view returns (address)',
])
const factoryReads = parseAbi(['function count() view returns (uint256)'])

const clientFor = (c: RegistryChain) => createPublicClient({ transport: fallback(c.rpc.map((u) => http(u, { timeout: 20_000, retryCount: 1 })), { rank: false }) })

async function sourcify(chainId: number, address: string): Promise<Check['sourcify']> {
  try {
    const r = await fetch(`https://sourcify.dev/server/v2/contract/${chainId}/${address}`)
    if (r.status === 404) return 'none'
    if (!r.ok) return 'error'
    const j = (await r.json()) as { match?: string | null }
    return j.match === 'exact_match' ? 'exact_match' : j.match === 'match' ? 'match' : 'none'
  } catch {
    return 'error'
  }
}

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`

export async function checkContract(chain: RegistryChain, c: RegistryContract): Promise<Check> {
  const client = clientFor(chain)
  const address = c.address as Address
  let code: Hex | undefined
  try {
    code = await client.getCode({ address })
  } catch (e) {
    return { code: 'error', error: (e as Error).message.slice(0, 120) }
  }
  if (!code || code === '0x') return { code: 'none' }
  const out: Check = { code: 'present', size: (code.length - 2) / 2, codeHash: keccak256(code) }
  if (c.kind !== 'own' || !c.artifact) return out
  const art = ARTIFACTS[c.artifact]
  try {
    let data: Hex
    if (c.artifact === 'quantum-vault') {
      data = art.bytecode
      out.facts = [{ k: 'Owner', v: 'None' }, { k: 'Signatures', v: 'Lamport over keccak256 (post-quantum)' }]
    } else if (c.artifact === 'factory') {
      data = art.bytecode
      const n = await client.readContract({ address, abi: factoryReads, functionName: 'count' })
      out.facts = [{ k: 'Indexes created', v: n.toString() }]
    } else {
      const [factory, usdg, verdex, treasury, feeBps, owner] = await Promise.all(
        (['factory', 'usdg', 'verdex', 'treasury', 'feeBps', 'owner'] as const).map((fn) => client.readContract({ address, abi: routerReads, functionName: fn })),
      ) as [Address, Address, Address, Address, number, Address]
      data = encodeDeployData({ abi: art.abi, bytecode: art.bytecode, args: [factory, usdg, verdex, treasury, feeBps] })
      out.facts = [
        { k: 'Owner', v: short(owner) },
        { k: 'Treasury', v: short(treasury) },
        { k: 'Fee', v: `${(feeBps / 100).toFixed(2)}% (capped at 1.00% in the code)` },
        { k: 'Pools from', v: short(factory) },
        { k: 'Quote token', v: short(usdg) },
      ]
    }
    // Run the creation code without sending anything: what it returns is the runtime code it would deploy.
    const built = await client.call({ data })
    out.source = built.data && built.data.toLowerCase() === code.toLowerCase() ? 'match' : 'mismatch'
  } catch (e) {
    out.source = 'error'
    out.error = (e as Error).message.slice(0, 120)
  }
  out.sourcify = await sourcify(chain.id, c.address)
  return out
}
