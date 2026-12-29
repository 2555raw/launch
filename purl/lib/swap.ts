// Swaps on Robinhood Chain through the official routers: Uniswap's Universal Router (v3 and v4 pools, mixed in
// one transaction) and Aerodrome Slipstream's SwapRouter. PURL only builds the call; the wallet signs it.
// Quotes are full simulations of that same call (eth_simulateV1), so the price shown is what the router does.
import { encodeAbiParameters, encodeFunctionData, encodePacked, keccak256, maxUint160, pad, parseAbi, toHex, type Address, type Hex } from 'viem'
import { MULTICALL3, USDG, WETH, erc20Abi, poolAbi, publicClient, sameAddr } from './chain'
import type { PoolRow } from './types'

export const UNIVERSAL_ROUTER = '0x204FAca1764B154221e35c0d20aBb3c525710498' as Address
export const PERMIT2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3' as Address
export const AERO_ROUTER = '0x9Ee35Bf1bd69a03c6F0393582030fCe8Bb93D418' as Address
export const SWAP_ROUTER_02 = '0xcaf681a66d020601342297493863e78c959e5cb2' as Address
const V4_POSITION_MANAGER = '0x58daec3116aae6d93017baaea7749052e8a04fa7' as Address
/** Every router a PURL swap can go through. */
export const ROUTERS = [UNIVERSAL_ROUTER, AERO_ROUTER, SWAP_ROUTER_02]
const SPY = '0x117cc2133c37B721F49dE2A7a74833232B3B4C0C' as Address
const HUBS = [WETH.address, USDG.address, SPY]
const NATIVE = '0x0000000000000000000000000000000000000000' as Address
const ADDRESS_THIS = '0x0000000000000000000000000000000000000002' as Address
const CONTRACT_BALANCE = 1n << 255n
const MIN_LIQ = 1_000

export type Venue = 'v3' | 'v4' | 'aero'
export type Hop = { venue: Venue; pool: string; tokenIn: Address; tokenOut: Address; fee: number; tickSpacing: number; hooks: Address; v4In: Address; v4Out: Address }
export type Route = { family: 'uni' | 'aero'; hops: Hop[] }
export type Quote = { route: Route; amountOut: bigint }
export const venueName: Record<Venue, string> = { v3: 'Uniswap v3', v4: 'Uniswap v4', aero: 'Aerodrome' }

const DEX: Record<string, Venue> = { 'uniswap-v3-robinhood': 'v3', 'uniswap-v4-robinhood': 'v4', 'aero-slipstream-robinhood': 'aero' }
export const venueOf = (p: PoolRow): Venue | null => DEX[p.dex] ?? null

const pmAbi = parseAbi(['function poolKeys(bytes25) view returns (address currency0, address currency1, uint24 fee, int24 tickSpacing, address hooks)'])
const urAbi = parseAbi(['function execute(bytes commands, bytes[] inputs, uint256 deadline) payable'])
const aeroAbi = parseAbi([
  'function exactInput((bytes path, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum)) payable returns (uint256)',
  'function unwrapWETH9(uint256 amountMinimum, address recipient) payable',
  'function multicall(bytes[] data) payable returns (bytes[])',
])
const permit2Abi = parseAbi([
  'function allowance(address user, address token, address spender) view returns (uint160 amount, uint48 expiration, uint48 nonce)',
  'function approve(address token, address spender, uint160 amount, uint48 expiration)',
])
const mcAbi = parseAbi(['function getEthBalance(address) view returns (uint256)'])

/** WETH stands for ETH in every venue, whatever placeholder GeckoTerminal uses for native ETH. */
const canon = (p: PoolRow, side: 'base' | 'quote'): Address => {
  const a = (side === 'base' ? p.base : p.quote) as Address
  const s = (side === 'base' ? p.baseSymbol : p.quoteSymbol).toUpperCase()
  return s === 'ETH' || s === 'WETH' || sameAddr(a, NATIVE) ? WETH.address : a
}

type Detail = { fee: number; tickSpacing: number; hooks: Address; c0: Address; c1: Address } | null
const details = new Map<string, Detail>()
async function loadDetails(pools: { p: PoolRow; v: Venue }[]) {
  const need = pools.filter(({ p }) => !details.has(p.address.toLowerCase()))
  if (!need.length) return
  const res = await publicClient.multicall({
    allowFailure: true,
    contracts: need.map(({ p, v }) =>
      v === 'v4'
        ? { address: V4_POSITION_MANAGER, abi: pmAbi, functionName: 'poolKeys' as const, args: [p.address.slice(0, 52) as Hex] as const }
        : v === 'v3'
          ? { address: p.address as Address, abi: poolAbi, functionName: 'fee' as const }
          : { address: p.address as Address, abi: poolAbi, functionName: 'tickSpacing' as const },
    ) as any,
  })
  res.forEach((r: any, i) => {
    const { p, v } = need[i]
    const k = p.address.toLowerCase()
    if (r.status !== 'success') return details.set(k, null)
    if (v === 'v4') {
      const [c0, c1, fee, ts, hooks] = r.result as [Address, Address, number, number, Address]
      details.set(k, sameAddr(c0, c1) ? null : { fee: Number(fee), tickSpacing: Number(ts), hooks, c0, c1 })
    } else if (v === 'v3') details.set(k, { fee: Number(r.result), tickSpacing: 0, hooks: NATIVE, c0: NATIVE, c1: NATIVE })
    else details.set(k, { fee: 0, tickSpacing: Number(r.result), hooks: NATIVE, c0: NATIVE, c1: NATIVE })
  })
}

/** One-, two- and three-hop routes from tokenIn to tokenOut through WETH, USDG and SPY, each on one router family. */
export async function findRoutes(tokenIn: Address, tokenOut: Address, pools: PoolRow[]): Promise<Route[]> {
  const usable = pools.map((p) => ({ p, v: venueOf(p) })).filter((x): x is { p: PoolRow; v: Venue } => !!x.v && x.p.liquidityUsd >= MIN_LIQ)
  const between = (a: Address, b: Address) =>
    usable
      .filter(({ p }) => {
        const x = canon(p, 'base'), y = canon(p, 'quote')
        return (sameAddr(x, a) && sameAddr(y, b)) || (sameAddr(x, b) && sameAddr(y, a))
      })
      .sort((m, n) => n.p.liquidityUsd - m.p.liquidityUsd)
      .slice(0, 3)
  const paths: Address[][] = [[tokenIn, tokenOut]]
  for (const h of HUBS) if (!sameAddr(h, tokenIn) && !sameAddr(h, tokenOut)) paths.push([tokenIn, h, tokenOut])
  for (const h1 of HUBS)
    for (const h2 of HUBS)
      if (!sameAddr(h1, h2) && ![h1, h2].some((h) => sameAddr(h, tokenIn) || sameAddr(h, tokenOut))) paths.push([tokenIn, h1, h2, tokenOut])
  const cands: { p: PoolRow; v: Venue }[][] = []
  for (const path of paths) {
    let legs: { p: PoolRow; v: Venue }[][] = [[]]
    for (let i = 0; i < path.length - 1; i++) {
      const opts = between(path[i], path[i + 1])
      legs = legs.flatMap((l) => opts.map((o) => [...l, o]))
      if (!legs.length) break
    }
    cands.push(...legs.filter((l) => l.length === path.length - 1))
  }
  const fam = (l: { v: Venue }[]) => (l.every((x) => x.v !== 'aero') ? 'uni' : l.every((x) => x.v === 'aero') ? 'aero' : null)
  const score = (l: { p: PoolRow }[]) => Math.min(...l.map((x) => x.p.liquidityUsd)) / 4 ** (l.length - 1)
  const ok = cands.filter((l) => fam(l)).sort((a, b) => score(b) - score(a)).slice(0, 6)
  await loadDetails(ok.flat())
  const out: Route[] = []
  for (const legs of ok) {
    let cur = tokenIn
    const hops: Hop[] = []
    for (const { p, v } of legs) {
      const d = details.get(p.address.toLowerCase())
      if (!d) break
      const x = canon(p, 'base'), y = canon(p, 'quote')
      const next = sameAddr(x, cur) ? y : x
      const real = (a: Address) => (v !== 'v4' ? a : sameAddr(a, WETH.address) ? ([d.c0, d.c1].find((c) => sameAddr(c, NATIVE) || sameAddr(c, WETH.address)) ?? a) : a)
      hops.push({ venue: v, pool: p.address, tokenIn: cur, tokenOut: next, fee: d.fee, tickSpacing: d.tickSpacing, hooks: d.hooks, v4In: real(cur), v4Out: real(next) })
      cur = next
    }
    if (hops.length === legs.length) out.push({ family: fam(legs)!, hops })
  }
  return out
}

// ---------- building the transaction ----------

const v3Path = (hops: Hop[]) => {
  const t: ('address' | 'uint24')[] = ['address'], v: (Address | number)[] = [hops[0].tokenIn]
  for (const h of hops) t.push('uint24', 'address'), v.push(h.fee, h.tokenOut)
  return encodePacked(t, v)
}
const aeroPath = (hops: Hop[]) => {
  const t: ('address' | 'int24')[] = ['address'], v: (Address | number)[] = [hops[0].tokenIn]
  for (const h of hops) t.push('int24', 'address'), v.push(h.tickSpacing, h.tokenOut)
  return encodePacked(t, v)
}
const ab = (types: string, values: unknown[]) => encodeAbiParameters(types.split(',').map((type) => ({ type })) as any, values as any)

function v4Segment(hops: Hop[], payerIsUser: boolean, amountIn: bigint): Hex {
  const cin = hops[0].v4In, cout = hops[hops.length - 1].v4Out
  // From the wallet: swap an exact amount, then pay what is owed (Uniswap's own order). From the router's
  // balance: pay all of it in first, then swap the credit.
  const actions = encodePacked(['uint8', 'uint8', 'uint8'], payerIsUser ? [0x07, 0x0b, 0x0e] : [0x0b, 0x07, 0x0e])
  const settle = ab('address,uint256,bool', [cin, payerIsUser ? 0n : CONTRACT_BALANCE, payerIsUser])
  const swap = encodeAbiParameters(
    [
      {
        type: 'tuple',
        components: [
          { name: 'currencyIn', type: 'address' },
          { name: 'path', type: 'tuple[]', components: [{ name: 'intermediateCurrency', type: 'address' }, { name: 'fee', type: 'uint24' }, { name: 'tickSpacing', type: 'int24' }, { name: 'hooks', type: 'address' }, { name: 'hookData', type: 'bytes' }] },
          { name: 'maxHopSlippage', type: 'uint256[]' },
          { name: 'amountIn', type: 'uint128' },
          { name: 'amountOutMinimum', type: 'uint128' },
        ],
      },
    ],
    [{ currencyIn: cin, path: hops.map((h) => ({ intermediateCurrency: h.v4Out, fee: h.fee, tickSpacing: h.tickSpacing, hooks: h.hooks, hookData: '0x' as Hex })), maxHopSlippage: [], amountIn: payerIsUser ? amountIn : 0n, amountOutMinimum: 0n }],
  )
  const take = ab('address,address,uint256', [cout, ADDRESS_THIS, 0n])
  return ab('bytes,bytes[]', [actions, payerIsUser ? [swap, settle, take] : [settle, swap, take]])
}

export type Tx = { to: Address; data: Hex; value: bigint }

/** The router call. ethIn: pay native ETH. ethOut: receive native ETH. */
export function buildSwap(r: Route, amountIn: bigint, minOut: bigint, account: Address, ethIn: boolean, ethOut: boolean): Tx {
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 600)
  if (r.family === 'aero') {
    const swap = encodeFunctionData({ abi: aeroAbi, functionName: 'exactInput', args: [{ path: aeroPath(r.hops), recipient: ethOut ? AERO_ROUTER : account, deadline, amountIn, amountOutMinimum: minOut }] })
    const calls = ethOut ? [swap, encodeFunctionData({ abi: aeroAbi, functionName: 'unwrapWETH9', args: [minOut, account] })] : [swap]
    return { to: AERO_ROUTER, data: calls.length > 1 ? encodeFunctionData({ abi: aeroAbi, functionName: 'multicall', args: [calls] }) : swap, value: ethIn ? amountIn : 0n }
  }
  // Universal Router: consecutive hops on the same venue form one segment; funds rest on the router between them.
  const cmds: number[] = []
  const inputs: Hex[] = []
  let form: 'user' | 'native' | 'weth' | 'token' = ethIn ? 'native' : 'user'
  const segs: Hop[][] = []
  for (const h of r.hops) segs.length && segs[segs.length - 1][0].venue === h.venue ? segs[segs.length - 1].push(h) : segs.push([h])
  for (const seg of segs) {
    const first = seg[0]
    if (form === 'user' && first.venue === 'v3') {
      // Pull the tokens onto the router through Permit2 first; the v3 leg then spends the router's balance.
      cmds.push(0x02), inputs.push(ab('address,address,uint160', [first.tokenIn, ADDRESS_THIS, amountIn])) // PERMIT2_TRANSFER_FROM
      form = 'token'
    }
    const fromUser = form === 'user'
    const wantNative = first.venue === 'v4' && sameAddr(first.v4In, NATIVE)
    if (form === 'native' && !wantNative && sameAddr(first.tokenIn, WETH.address)) cmds.push(0x0b), inputs.push(ab('address,uint256', [ADDRESS_THIS, CONTRACT_BALANCE])) // WRAP_ETH
    if (form === 'weth' && wantNative) cmds.push(0x0c), inputs.push(ab('address,uint256', [ADDRESS_THIS, 0n])) // UNWRAP_WETH
    if (first.venue === 'v3') {
      cmds.push(0x00) // V3_SWAP_EXACT_IN
      inputs.push(ab('address,uint256,uint256,bytes,bool', [ADDRESS_THIS, fromUser ? amountIn : CONTRACT_BALANCE, 0n, v3Path(seg), fromUser]))
    } else {
      cmds.push(0x10) // V4_SWAP
      inputs.push(v4Segment(seg, fromUser, amountIn))
    }
    const last = seg[seg.length - 1]
    form = last.venue === 'v4' && sameAddr(last.v4Out, NATIVE) ? 'native' : sameAddr(last.tokenOut, WETH.address) ? 'weth' : 'token'
  }
  const outTok = r.hops[r.hops.length - 1].tokenOut
  if (ethOut) {
    // Always leave through WETH so the payout shows up as a WETH Withdrawal on chain.
    if (form === 'native') cmds.push(0x0b), inputs.push(ab('address,uint256', [ADDRESS_THIS, CONTRACT_BALANCE]))
    cmds.push(0x0c), inputs.push(ab('address,uint256', [account, minOut])) // UNWRAP_WETH to the wallet
  } else cmds.push(0x04), inputs.push(ab('address,address,uint256', [outTok, account, minOut])) // SWEEP to the wallet
  return { to: UNIVERSAL_ROUTER, data: encodeFunctionData({ abi: urAbi, functionName: 'execute', args: [toHex(new Uint8Array(cmds)), inputs, deadline] }), value: ethIn ? amountIn : 0n }
}

/** Who must be allowed to pull the input token for this route. */
export const spenderOf = (r: Route) => (r.family === 'aero' ? AERO_ROUTER : PERMIT2)

/** Approvals still missing before this route can run. Universal Router routes go through Permit2. */
export async function approvalsNeeded(r: Route, token: Address, owner: Address, amount: bigint) {
  const steps: { label: string; tx: Tx }[] = []
  const allowance = (await publicClient.readContract({ address: token, abi: erc20Abi, functionName: 'allowance', args: [owner, spenderOf(r)] })) as bigint
  if (allowance < amount)
    steps.push({ label: 'token', tx: { to: token, value: 0n, data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [spenderOf(r), amount] }) } })
  if (r.family === 'uni') {
    const [amt, exp] = (await publicClient.readContract({ address: PERMIT2, abi: permit2Abi, functionName: 'allowance', args: [owner, token, UNIVERSAL_ROUTER] })) as [bigint, number, number]
    if (amt < amount || exp < Date.now() / 1000 + 60)
      steps.push({ label: 'permit2', tx: { to: PERMIT2, value: 0n, data: encodeFunctionData({ abi: permit2Abi, functionName: 'approve', args: [token, UNIVERSAL_ROUTER, amount, Math.floor(Date.now() / 1000) + 3600] }) } })
  }
  return steps
}

// ---------- quoting by simulation ----------

const OZ = 0x52c63247e1f47db19d5ce0460030c497f067ca4cebf71ba98eeadabe20bace00n
const slotOf = (k: Address, base: bigint) => keccak256(encodeAbiParameters([{ type: 'address' }, { type: 'uint256' }], [k, base]))
const slot2 = (owner: Address, spender: Address, base: bigint) => keccak256(encodeAbiParameters([{ type: 'address' }, { type: 'bytes32' }], [spender, slotOf(owner, base)]))
const layouts = new Map<string, { bal: bigint; allow: bigint } | null>()
const PROBE = '0x00000000000000000000000000000000000fe11a' as Address

/** Finds where a token keeps balances and allowances, so a simulation can hand the wallet what it needs. */
async function layoutOf(token: Address) {
  const k = token.toLowerCase()
  if (layouts.has(k)) return layouts.get(k)!
  const cands = [...Array.from({ length: 10 }, (_, i) => BigInt(i)), OZ]
  let bal: bigint | null = null
  for (const b of cands) {
    const r = await publicClient
      .readContract({ address: token, abi: erc20Abi, functionName: 'balanceOf', args: [PROBE], stateOverride: [{ address: token, stateDiff: [{ slot: slotOf(PROBE, b), value: pad(toHex(4242n)) }] }] })
      .catch(() => 0n)
    if (r === 4242n) {
      bal = b
      break
    }
  }
  let allow: bigint | null = null
  for (const b of bal != null ? [bal + 1n, bal + 2n, ...cands] : cands) {
    const r = await publicClient
      .readContract({ address: token, abi: erc20Abi, functionName: 'allowance', args: [PROBE, PERMIT2], stateOverride: [{ address: token, stateDiff: [{ slot: slot2(PROBE, PERMIT2, b), value: pad(toHex(4242n)) }] }] })
      .catch(() => 0n)
    if (r === 4242n) {
      allow = b
      break
    }
  }
  const out = bal != null && allow != null ? { bal, allow } : null
  layouts.set(k, out)
  return out
}

async function retry429<T>(f: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await f()
    } catch (e) {
      if (i >= 3 || !/429|Too Many/i.test(String((e as Error)?.message))) throw e
      await new Promise((r) => setTimeout(r, 1200 * (i + 1)))
    }
  }
}
/** Runs at most two at a time: the public RPC rate-limits bursts. */
async function pool2<T, R>(xs: T[], f: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(xs.length)
  let i = 0
  await Promise.all([0, 1].map(async () => {
    while (i < xs.length) {
      const k = i++
      out[k] = await f(xs[k])
    }
  }))
  return out
}

/** Simulates the real router call for each route and returns the one that pays out most. */
export async function bestQuote(routes: Route[], amountIn: bigint, ethIn: boolean, ethOut: boolean, account?: Address | null): Promise<Quote | null> {
  if (!routes.length || amountIn <= 0n) return null
  const from = account ?? ('0x000000000000000000000000000000000000bEEF' as Address)
  const tokenIn = routes[0].hops[0].tokenIn
  const tokenOut = routes[0].hops[routes[0].hops.length - 1].tokenOut
  const lay = ethIn ? null : await layoutOf(tokenIn)
  if (!ethIn && !lay) return null
  const expiry = BigInt(Math.floor(Date.now() / 1000) + 86_400)
  const balanceCall = ethOut
    ? { to: MULTICALL3, data: encodeFunctionData({ abi: mcAbi, functionName: 'getEthBalance', args: [from] }) }
    : { to: tokenOut, data: encodeFunctionData({ abi: erc20Abi, functionName: 'balanceOf', args: [from] }) }
  const res = await pool2(routes, async (route) => {
      const tx = buildSwap(route, amountIn, 0n, from, ethIn, ethOut)
      const state: Record<string, any> = { [from]: { balance: toHex(10n ** 24n) } }
      if (!ethIn && lay) {
        const diff: Record<string, Hex> = {
          [slotOf(from, lay.bal)]: pad(toHex(amountIn)),
          [slot2(from, spenderOf(route), lay.allow)]: pad(toHex(amountIn)),
        }
        state[tokenIn] = { stateDiff: diff }
        if (route.family === 'uni') {
          // Permit2 allowance[owner][token][spender] lives in slot 1: amount | expiration << 160.
          const p2 = keccak256(encodeAbiParameters([{ type: 'address' }, { type: 'bytes32' }], [UNIVERSAL_ROUTER, keccak256(encodeAbiParameters([{ type: 'address' }, { type: 'bytes32' }], [tokenIn, slotOf(from, 1n)]))]))
          state[PERMIT2] = { stateDiff: { [p2]: pad(toHex((expiry << 160n) | maxUint160)) } }
        }
      }
      try {
        const out: any = await retry429(() => publicClient.request({
          method: 'eth_simulateV1' as any,
          params: [
            {
              blockStateCalls: [
                {
                  stateOverrides: state,
                  calls: [
                    { from, ...balanceCall },
                    { from, to: tx.to, data: tx.data, value: toHex(tx.value), gas: toHex(3_000_000n) },
                    { from, ...balanceCall },
                  ],
                },
              ],
            },
            'latest',
          ] as any,
        }))
        const calls = out?.[0]?.calls
        if (!calls || calls[1].status !== '0x1') return null
        const before = BigInt(calls[0].returnData), after = BigInt(calls[2].returnData)
        const got = after - before
        return got > 0n ? { route, amountOut: got } : null
      } catch (e) {
        return null
      }
    })
  return res.filter((x): x is Quote => !!x).sort((a, b) => (b.amountOut > a.amountOut ? 1 : -1))[0] ?? null
}
