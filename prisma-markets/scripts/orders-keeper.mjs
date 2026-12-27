// Fills AssetriaOrders limit orders. Every pass it reads the open orders, asks the chain whether each one
// would fill now (a simulated call that reverts when the pool pays less than the limit), and sends the
// ones that would. Anyone may fill an order and the contract enforces the limit, so this wallet can only
// ever fill an order at its limit or better; it earns the order's tip and pays the gas.
// Runs only when ORDERS_ADDRESS (or scripts/orders-address.mjs) and EXECUTOR_KEY are both set.
import { createPublicClient, createWalletClient, http, isAddress, formatEther } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { readFileSync } from 'node:fs'
import { ORDERS_ADDRESS as BUILT_IN } from './orders-address.mjs'

const abi = JSON.parse(readFileSync(new URL('../contracts/AssetriaOrders.json', import.meta.url), 'utf8')).abi
const RPC = process.env.RPC || 'https://rpc.mainnet.chain.robinhood.com/'
const chain = { id: 4663, name: 'Robinhood Chain', nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [RPC] } } }
const OPEN = 1

export function startOrdersKeeper(log = console.log) {
  const address = (process.env.ORDERS_ADDRESS || BUILT_IN || '').trim()
  const key = (process.env.EXECUTOR_KEY || '').trim()
  if (!isAddress(address) || !/^0x[0-9a-fA-F]{64}$/.test(key)) { log('[orders] filler off: no contract address or no executor key'); return }
  const account = privateKeyToAccount(key)
  const pub = createPublicClient({ chain, transport: http(RPC, { retryCount: 2, timeout: 20_000 }) })
  const wallet = createWalletClient({ chain, account, transport: http(RPC, { timeout: 20_000 }) })
  const EVERY = Number(process.env.ORDERS_EVERY_MS ?? 2 * 60_000)
  const open = new Set() // ids last seen open
  let scanned = 0n
  let running = false

  const pass = async () => {
    if (running) return
    running = true
    try {
      const count = await pub.readContract({ address, abi, functionName: 'orderCount' })
      for (let id = scanned + 1n; id <= count; id++) open.add(id)
      scanned = count
      const now = Math.floor(Date.now() / 1000)
      let sent = 0
      for (const id of [...open]) {
        const o = await pub.readContract({ address, abi, functionName: 'orders', args: [id] })
        const [, expiresAt, , status] = o
        if (Number(status) !== OPEN || (expiresAt && Number(expiresAt) < now)) { open.delete(id); continue }
        try {
          const { request } = await pub.simulateContract({ address, abi, functionName: 'fill', args: [id], account })
          const hash = await wallet.writeContract(request)
          const r = await pub.waitForTransactionReceipt({ hash, timeout: 120_000 })
          log(`[orders] fill #${id} ${r.status} ${hash}`)
          if (r.status === 'success') { open.delete(id); sent++ }
        } catch { /* not fillable at today's price; try next pass */ }
      }
      if (sent) log(`[orders] ${open.size} open · ${sent} filled this pass`)
    } catch (e) {
      log(`[orders] pass failed: ${String(e.shortMessage ?? e.message ?? e).slice(0, 160)}`)
    } finally { running = false }
  }
  pub.getBalance({ address: account.address }).then((b) => log(`[orders] filler ${account.address} · ${formatEther(b)} ETH · contract ${address} · every ${EVERY / 1000}s`)).catch(() => {})
  setTimeout(pass, 10_000)
  setInterval(pass, EVERY)
}
