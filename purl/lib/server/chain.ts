import 'server-only'
import { publicClient } from '../chain'
import type { ChainSnapshot } from '../types'

const TTL = 8_000
let cache: { at: number; data: ChainSnapshot } | null = null
let inflight: Promise<ChainSnapshot> | null = null

async function build(): Promise<ChainSnapshot> {
  const [hist, latest] = await Promise.all([
    publicClient.getFeeHistory({ blockCount: 100, rewardPercentiles: [] }),
    publicClient.getBlock({ blockTag: 'latest' }),
  ])
  let blockTime: number | null = null
  try {
    const back = 1000n
    const old = await publicClient.getBlock({ blockNumber: latest.number - back })
    blockTime = Number(latest.timestamp - old.timestamp) / Number(back)
  } catch {}
  const baseFees = hist.baseFeePerGas.slice(0, -1).map((b) => Number(b) / 1e9)
  return {
    block: Number(latest.number),
    gasGwei: Number(latest.baseFeePerGas ?? 0n) / 1e9,
    baseFees,
    gasUsed: hist.gasUsedRatio,
    blockTime,
    txCount: latest.transactions.length,
    updatedAt: Date.now(),
  }
}

export async function getChain(): Promise<ChainSnapshot> {
  if (cache && Date.now() - cache.at < TTL) return cache.data
  if (!inflight)
    inflight = build()
      .then((data) => ((cache = { at: Date.now(), data }), data))
      .catch((e) => {
        if (cache) return cache.data
        throw e
      })
      .finally(() => (inflight = null))
  return inflight
}
