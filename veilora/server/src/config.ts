// Server configuration, from the environment only. Every secret is optional: a missing one turns its
// feature off and the API says so, instead of failing or pretending.
export type Config = {
  port: number;
  host: string;
  zeroXApiKey: string;
  etherscanApiKey: string;
  agentKey: string; // hex private key of the agent runner's own account
  allowedOrigins: string[];
  staticDir: string;
  dataDir: string;
  rpc: Record<56 | 97, string>;
  runnerIntervalMs: number;
  agentChains: (56 | 97)[];
};

function parseChains(v: string): (56 | 97)[] {
  const out = v.split(',').map((x) => Number(x.trim())).filter((x): x is 56 | 97 => x === 56 || x === 97);
  if (!out.length) throw new Error('AGENT_CHAINS must list 56 and/or 97');
  return out;
}

export function loadConfig(e: NodeJS.ProcessEnv = process.env): Config {
  const key = (e.VEILORA_AGENT_KEY ?? '').trim();
  if (key && !/^0x[0-9a-fA-F]{64}$/.test(key)) throw new Error('VEILORA_AGENT_KEY must be a 0x-prefixed 32-byte hex key');
  return {
    port: Number(e.PORT ?? 8787),
    host: e.HOST ?? '0.0.0.0',
    zeroXApiKey: (e.ZEROX_API_KEY ?? '').trim(),
    etherscanApiKey: (e.ETHERSCAN_API_KEY ?? '').trim(),
    agentKey: key,
    allowedOrigins: (e.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    staticDir: e.STATIC_DIR ?? '',
    dataDir: e.DATA_DIR ?? new URL('../data', import.meta.url).pathname,
    rpc: {
      56: e.BSC_RPC ?? 'https://bsc-rpc.publicnode.com',
      97: e.BSC_TESTNET_RPC ?? 'https://bsc-testnet-rpc.publicnode.com',
    },
    runnerIntervalMs: Number(e.RUNNER_INTERVAL_MS ?? 60_000),
    // BNB Smart Chain by default. The vault has had an internal review, not an independent audit.
    agentChains: parseChains(e.AGENT_CHAINS ?? '56'),
  };
}
