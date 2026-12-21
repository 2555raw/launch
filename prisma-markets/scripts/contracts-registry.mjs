// Every contract Baoqi deploys or sends transactions to, per chain: the list /contracts checks live in the
// browser. Served by the API as /api/contracts, signed with ML-DSA-65 like every API response, so the page
// can prove the list came from this server unaltered. Own contracts carry the artifact to rebuild them from.
import { BSC_INDEX_FACTORY_ADDRESS, BSC_INDEX_ROUTER_ADDRESS } from './index-addresses.mjs'
import { ASTER_VAULT, FLAP_PORTAL } from './perps-addresses.mjs'
import { QUANTUM_VAULT_ADDRESS } from './quantum-vault-address.mjs'

const LIFI_DIAMOND = '0x1231DEB6f5749EF6cE6943a275A1D3E7486F4EaE'
const MULTICALL3 = '0xcA11bde05977b3631167028862bE2a173976CA11'

export function contractsRegistry() {
  return {
    note: 'Own contracts are rebuilt from the source in the repository and compared byte for byte with what is on the chain. Third-party contracts are the ones the site sends your transactions to or reads from.',
    chains: [
      {
        id: 56, key: 'bsc', name: 'BNB Chain', explorer: 'https://bscscan.com', rpc: ['https://bsc-rpc.publicnode.com', 'https://bsc-dataseed.bnbchain.org'],
        contracts: [
          { kind: 'own', name: 'Index factory', artifact: 'factory', source: 'contracts/VerdexIndex.sol', address: BSC_INDEX_FACTORY_ADDRESS, role: 'Creates every index token. No owner, no admin, no upgrade.' },
          { kind: 'own', name: 'Index router', artifact: 'router-pcs', source: 'contracts/VerdexIndexRouterPCS.sol', address: BSC_INDEX_ROUTER_ADDRESS, role: 'Buys and sells index shares with USDT through PancakeSwap v3 in one transaction. Holds nothing between transactions.' },
          { kind: 'own', name: 'Quantum Vault', artifact: 'quantum-vault', source: 'contracts/RodraQuantumVault.sol', address: QUANTUM_VAULT_ADDRESS, role: 'Post-quantum accounts: funds move only with a Lamport (keccak256) one-time signature. No owner, no admin, no upgrade.' },
          { kind: 'external', name: 'PancakeSwap v3 factory', address: '0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865', role: 'Where Stock Pools and the index router find each pool.' },
          { kind: 'external', name: 'PancakeSwap v3 position manager', address: '0x46A15B0b27311cedF172AB29E4f4766fbE7F4364', role: 'Stock Pools adds, collects from and removes liquidity here.' },
          { kind: 'external', name: 'LI.FI diamond', address: LIFI_DIAMOND, role: 'Every swap and bridge is sent here (the same address on the chains you bring funds from). The signed preview names it before you sign.' },
          { kind: 'external', name: 'Aster vault', address: ASTER_VAULT, role: 'Long and short: your USDT deposit goes here, credited to your own Aster account. Run by Aster, upgradeable by them.' },
          { kind: 'external', name: 'Flap portal', address: FLAP_PORTAL, role: 'The launchpad creates each token here. Run by Flap, upgradeable by them.' },
          { kind: 'external', name: 'USDT (BSC-USD)', address: '0x55d398326f99059fF775485246999027B3197955', role: 'The dollar the site pays and quotes in.' },
          { kind: 'external', name: 'USDC', address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', role: 'Second dollar quote in Stock Pools.' },
          { kind: 'external', name: 'Multicall3', address: MULTICALL3, role: 'Batches the reads the pages make.' },
        ],
      },
    ],
  }
}
