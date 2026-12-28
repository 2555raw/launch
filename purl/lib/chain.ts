// Robinhood Chain and the Uniswap v3 contracts already deployed on it. PURL has no contracts of
// its own: every position is a plain Uniswap v3 position NFT minted straight to the user's wallet.
import { createPublicClient, defineChain, http, parseAbi, type Address } from 'viem'

export const CHAIN_ID = 4663
export const RPC_URL = 'https://rpc.mainnet.chain.robinhood.com/'
export const EXPLORER = 'https://robin.etherscan.io'
export const GECKO_NETWORK = 'robinhood'

export const robinhood = defineChain({
  id: CHAIN_ID,
  name: 'Robinhood Chain',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
  blockExplorers: { default: { name: 'Robinhood Explorer', url: EXPLORER } },
  contracts: { multicall3: { address: '0xcA11bde05977b3631167028862bE2a173976CA11' } },
})

// In the browser, reads go through the site's own read-only relay (see app/api/rpc).
const readUrl = typeof window === 'undefined' ? RPC_URL : `${window.location.origin}/api/rpc`
export const publicClient = createPublicClient({ chain: robinhood, transport: http(readUrl, { batch: { batchSize: 40 }, retryCount: 2 }) })

export const FACTORY = '0x1f7d7550B1b028f7571E69A784071F0205FD2EfA' as Address
export const POSITION_MANAGER = '0x73991a25C818Bf1f1128dEAaB1492D45638DE0D3' as Address
export const MULTICALL3 = '0xcA11bde05977b3631167028862bE2a173976CA11' as Address
export const WETH = { address: '0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73' as Address, symbol: 'WETH', decimals: 18 }
export const USDG = { address: '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168' as Address, symbol: 'USDG', decimals: 6 }
/** The deepest Uniswap v3 ETH / USDG pool on the chain (0.01% fee, tick spacing 1). */
export const ETH_USDG_POOL = '0x52e65b17fb6e5ba00ed806f37afcd2daa50271ca' as Address

/** Set this once the PURL token exists; the contract box stays hidden while it is empty. */
export const TOKEN_ADDRESS = '' as string

export const FEE_TIERS = [100, 500, 3000, 10000] as const
export const TICK_SPACING: Record<number, number> = { 100: 1, 500: 10, 3000: 60, 10000: 200 }
export const MIN_TICK = -887272
export const MAX_TICK = 887272
export const MAX_UINT128 = (1n << 128n) - 1n

export const poolAbi = parseAbi([
  'function token0() view returns (address)',
  'function token1() view returns (address)',
  'function fee() view returns (uint24)',
  'function tickSpacing() view returns (int24)',
  'function factory() view returns (address)',
  'function liquidity() view returns (uint128)',
  'function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16, uint16, uint16, uint8, bool)',
  'function tickBitmap(int16) view returns (uint256)',
  'function ticks(int24) view returns (uint128 liquidityGross, int128 liquidityNet, uint256, uint256, int56, uint160, uint32, bool initialized)',
])

export const factoryAbi = parseAbi(['function getPool(address,address,uint24) view returns (address)'])

export const erc20Abi = parseAbi([
  'function symbol() view returns (string)',
  'function name() view returns (string)',
  'function decimals() view returns (uint8)',
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address,address) view returns (uint256)',
  'function approve(address,uint256) returns (bool)',
])

export const positionManagerAbi = parseAbi([
  'function balanceOf(address) view returns (uint256)',
  'function tokenOfOwnerByIndex(address,uint256) view returns (uint256)',
  'function positions(uint256) view returns (uint96 nonce, address operator, address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1)',
  'function mint((address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint256 amount0Desired, uint256 amount1Desired, uint256 amount0Min, uint256 amount1Min, address recipient, uint256 deadline)) payable returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)',
  'function decreaseLiquidity((uint256 tokenId, uint128 liquidity, uint256 amount0Min, uint256 amount1Min, uint256 deadline)) payable returns (uint256 amount0, uint256 amount1)',
  'function collect((uint256 tokenId, address recipient, uint128 amount0Max, uint128 amount1Max)) payable returns (uint256 amount0, uint256 amount1)',
  'function createAndInitializePoolIfNecessary(address token0, address token1, uint24 fee, uint160 sqrtPriceX96) payable returns (address pool)',
  'function refundETH() payable',
  'function multicall(bytes[] data) payable returns (bytes[] results)',
])

export const sameAddr = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase()
export const isMajor = (a: string) => sameAddr(a, WETH.address) || sameAddr(a, USDG.address)
export const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`
export const explorerAddr = (a: string) => `${EXPLORER}/address/${a}`
export const explorerBlock = (n: number) => `${EXPLORER}/block/${n}`
export const explorerTx = (h: string) => `${EXPLORER}/tx/${h}`
export const explorerToken = (a: string) => `${EXPLORER}/token/${a}`
export const geckoPool = (a: string) => `https://www.geckoterminal.com/${GECKO_NETWORK}/pools/${a}`
