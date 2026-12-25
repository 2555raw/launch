// Every value here is public: it ships to the browser. Secrets (0x, BscScan) live on the server only.
const list = (v: string | undefined) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);

export const env = {
  walletConnectProjectId: import.meta.env.VITE_WALLETCONNECT_PROJECT_ID ?? '',
  apiBase: import.meta.env.VITE_API_BASE ?? '/api',
  bscRpc: list(import.meta.env.VITE_BSC_RPC).length
    ? list(import.meta.env.VITE_BSC_RPC)
    : ['https://bsc-rpc.publicnode.com', 'https://bsc-dataseed.bnbchain.org'],
  bscTestnetRpc: list(import.meta.env.VITE_BSC_TESTNET_RPC).length
    ? list(import.meta.env.VITE_BSC_TESTNET_RPC)
    : ['https://bsc-testnet-rpc.publicnode.com', 'https://bsc-testnet.bnbchain.org'],
  // RAILGUN's docs publish this aggregator for testing and ask production apps to use nodes run by
  // the community. Override it with VITE_RAILGUN_POI_NODES before going live.
  poiNodes: list(import.meta.env.VITE_RAILGUN_POI_NODES).length
    ? list(import.meta.env.VITE_RAILGUN_POI_NODES)
    : ['https://ppoi-agg.horsewithsixlegs.xyz'],
  agentFactory: {
    56: (import.meta.env.VITE_AGENT_FACTORY_56 ?? '') as `0x${string}` | '',
    97: (import.meta.env.VITE_AGENT_FACTORY_97 ?? '') as `0x${string}` | '',
  },
} as const;
