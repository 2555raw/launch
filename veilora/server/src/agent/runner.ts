// The agent runner: a loop that executes due strategies by calling AgentVault.agentSwap with the
// runner's own key. That key can do nothing else to a vault: the contract refuses it every other call,
// and every swap pays the vault. Trades are real transactions; nothing here is simulated.
import { createPublicClient, createWalletClient, http, type Address, type Chain } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bsc, bscTestnet } from 'viem/chains';
import { routerAbi, vaultAbi } from './abi.ts';
import type { Store, Strategy } from './store.ts';

const CHAINS: Record<56 | 97, Chain> = { 56: bsc, 97: bscTestnet };

export function makeClients(rpc: Record<56 | 97, string>, key: `0x${string}`) {
  const account = privateKeyToAccount(key);
  const pub = { 56: createPublicClient({ chain: bsc, transport: http(rpc[56]) }), 97: createPublicClient({ chain: bscTestnet, transport: http(rpc[97]) }) };
  const wal = { 56: createWalletClient({ account, chain: bsc, transport: http(rpc[56]) }), 97: createWalletClient({ account, chain: bscTestnet, transport: http(rpc[97]) }) };
  return { account, pub, wal };
}
export type Clients = ReturnType<typeof makeClients>;

/** The minimum the runner asks for. Half the vault's slippage allowance below the pool quote, and never
 * below the vault's own floor from the Chainlink price (the vault refuses anything lower). If the pool
 * sits further than the allowance below Chainlink, the router will refuse that minimum: no trade. */
export function minOutFor(quote: bigint, maxSlippageBps: bigint, oracleOut?: bigint) {
  const allow = maxSlippageBps / 2n;
  const fromPool = (quote * (10_000n - allow)) / 10_000n;
  if (oracleOut === undefined) return fromPool;
  const oracleFloor = (oracleOut * (10_000n - maxSlippageBps) + 9_999n) / 10_000n; // round up
  return fromPool > oracleFloor ? fromPool : oracleFloor;
}

export async function runOnce(s: Strategy, c: Clients): Promise<{ tx?: string; error?: string }> {
  const pub = c.pub[s.chainId];
  const vault = s.vault;
  const [agent, active, slip, router] = await Promise.all([
    pub.readContract({ address: vault, abi: vaultAbi, functionName: 'agent' }),
    pub.readContract({ address: vault, abi: vaultAbi, functionName: 'agentActive' }),
    pub.readContract({ address: vault, abi: vaultAbi, functionName: 'maxSlippageBps' }),
    pub.readContract({ address: vault, abi: vaultAbi, functionName: 'router' }),
  ]);
  if (agent.toLowerCase() !== c.account.address.toLowerCase()) return { error: 'runner is not this vault’s agent' };
  if (!active) return { error: 'agent inactive (paused or expired)' };
  const amount = BigInt(s.amount);
  const left = await pub.readContract({ address: vault, abi: vaultAbi, functionName: 'remainingDaily', args: [s.sell] });
  if (left < amount) return { error: 'daily limit reached' };

  const wbnb = await pub.readContract({ address: router, abi: routerAbi, functionName: 'WETH' });
  const paths: Address[][] = [[s.sell, s.buy]];
  if (s.sell.toLowerCase() !== wbnb.toLowerCase() && s.buy.toLowerCase() !== wbnb.toLowerCase()) paths.push([s.sell, wbnb, s.buy]);
  let best: { path: Address[]; out: bigint } | null = null;
  for (const path of paths) {
    try {
      const amounts = await pub.readContract({ address: router, abi: routerAbi, functionName: 'getAmountsOut', args: [amount, path] });
      const out = amounts[amounts.length - 1];
      if (!best || out > best.out) best = { path, out };
    } catch {
      /* no pool on this path */
    }
  }
  if (!best || best.out === 0n) return { error: 'no PancakeSwap route' };

  // The vault checks both ends against their price feeds; a token without one cannot be traded.
  const oracleOut = await pub.readContract({ address: vault, abi: vaultAbi, functionName: 'oracleAmountOut', args: [s.sell, s.buy, amount] });
  if (best.out < (oracleOut * (10_000n - slip)) / 10_000n) return { error: 'pool price is too far below the Chainlink price' };
  const minOut = minOutFor(best.out, slip, oracleOut);
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 300);
  // Simulate first: a call that would revert costs nothing and says why.
  const { request } = await pub.simulateContract({ account: c.account, address: vault, abi: vaultAbi, functionName: 'agentSwap', args: [best.path, amount, minOut, deadline], chain: CHAINS[s.chainId] });
  const hash = await c.wal[s.chainId].writeContract(request);
  const r = await pub.waitForTransactionReceipt({ hash, timeout: 120_000 });
  return r.status === 'success' ? { tx: hash } : { tx: hash, error: 'transaction reverted' };
}

export function startRunner(store: Store, c: Clients, intervalMs: number, log = console) {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const now = Date.now();
      for (const s of store.all()) {
        if (s.lastRunAt && now - s.lastRunAt < s.intervalMin * 60_000) continue;
        try {
          const res = await runOnce(s, c);
          store.update(s.id, { lastRunAt: Date.now(), lastTx: res.tx ?? s.lastTx, lastError: res.error });
          log.info(`[agent] ${s.id} ${res.tx ?? ''} ${res.error ?? 'ok'}`);
        } catch (e) {
          const msg = (e as { shortMessage?: string }).shortMessage ?? (e as Error).message;
          store.update(s.id, { lastRunAt: Date.now(), lastError: msg.slice(0, 200) });
          log.warn(`[agent] ${s.id} failed: ${msg}`);
        }
      }
    } finally {
      running = false;
    }
  };
  const t = setInterval(tick, intervalMs);
  void tick();
  return () => clearInterval(t);
}
