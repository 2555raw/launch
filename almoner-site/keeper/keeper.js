/* Copied from corody-contracts (keeper/keeper.js and sdk/corody.js). The site server starts it when KEEPER_KEY is set. */
/* Corody keeper. Three jobs, every few minutes:
 *   1. post HYPE's mark price from Hyperliquid to the PushFeed, when it moved or is getting old;
 *   2. in the week before a draw, if an endowment holds less USDC than the draw, sell just enough HYPE through
 *      KyberSwap (Endowment.convert, which checks the price on chain);
 *   3. call draw() on every accepted endowment whose quarter has passed.
 *
 *   KEEPER_KEY       the feed's updater key (environment only)
 *   CORODY_RPC       an Elysium RPC, ideally a paid one
 *   DEPLOYMENT       path to the deployment file, default ../deployment.json (the site's)
 *   ONCE=1           run one round and exit (for cron and tests)
 */
const path = require("path");
const { connect, ethers } = require("./corody");

const deployment = require(path.resolve(__dirname, process.env.DEPLOYMENT || "../deployment.json"));
const c = connect({ rpc: process.env.CORODY_RPC || "https://rpc.elysium.kinetiq.xyz", deployment });
const wallet = new ethers.Wallet(process.env.KEEPER_KEY, c.provider);
const feed = c.contracts.at(deployment.feed, c.ABI.feed, wallet);
const MOVE = 0.005, MAX_AGE = 10 * 60;   // post on a 0.5% move, or every 10 minutes
const log = (...a) => console.log(new Date().toISOString(), ...a);
// the chain's clock, not this machine's: draws and price ages are judged by block time
const chainNow = async () => (await c.provider.getBlock("latest")).timestamp;

async function hypePrice() {
  if (process.env.HYPE_PRICE) return Number(process.env.HYPE_PRICE);   // tests and dry runs
  const r = await fetch("https://api.hyperliquid.xyz/info", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "allMids" }) });
  const px = Number((await r.json()).HYPE); if (!(px > 0)) throw new Error("no HYPE price from Hyperliquid"); return px;
}

async function postPrice() {
  const px = await hypePrice();
  const [, answer, , updatedAt] = await feed.latestRoundData();
  const now = await chainNow(), cur = Number(answer) / 1e8;
  const moved = cur ? Math.abs(px / cur - 1) : 1, age = now - Number(updatedAt);
  if (moved < MOVE && age < MAX_AGE) return log(`price ${px} unchanged enough (${(moved * 100).toFixed(2)}%, ${age}s old)`);
  const maxMove = Number(await feed.maxMoveBps()) / 10000;
  if (cur && moved > maxMove) return log(`price moved ${(moved * 100).toFixed(1)}%, past the ${maxMove * 100}% the keeper may post: the owner must post it`);
  const tx = await feed.post(BigInt(Math.round(px * 1e8))); await tx.wait();
  log(`posted HYPE ${px} (was ${cur}, ${age}s old) in ${tx.hash}`);
}

const KYBER = "https://aggregator-api.kyberswap.com/elysium/api/v1/";
const WEEK = 7 * 86400;

// sell just enough of the principal for the coming draw: the route is built by KyberSwap with the endowment as the
// sender and recipient, and the endowment checks the result against the guarded price before keeping it
async function convertFor(e, o, now) {
  if (!deployment.router) return;
  const [need, usdcAddr, principal] = await Promise.all([e.previewDraw(), e.usdc(), e.principal()]);
  const have = await c.contracts.at(usdcAddr, c.ABI.erc20).balanceOf(o.endowment);
  if (have >= need) return;
  const px = await c.contracts.at(deployment.priceGuard, c.ABI.guard).price(principal);      // USD, 18 decimals
  const amount = (need - have) * 104n * 10n ** 12n * 10n ** 18n / 100n / px;                     // 4% over, inside the contract's 5% cap
  const q = await (await fetch(`${KYBER}routes?tokenIn=${principal}&tokenOut=${usdcAddr}&amountIn=${amount}`, { headers: { "x-client-id": "corody-keeper" } })).json();
  if (q.code !== 0) throw new Error(`no KyberSwap route: ${q.message}`);
  const b = await (await fetch(`${KYBER}route/build`, { method: "POST", headers: { "content-type": "application/json", "x-client-id": "corody-keeper" },
    body: JSON.stringify({ routeSummary: q.data.routeSummary, sender: o.endowment, recipient: o.endowment, slippageTolerance: 100, deadline: now + 1200 }) })).json();
  if (b.code !== 0) throw new Error(`KyberSwap build failed: ${b.message}`);
  if (b.data.routerAddress.toLowerCase() !== deployment.router.toLowerCase()) throw new Error("KyberSwap answered with another router");
  const tx = await e.convert(amount, b.data.data); await tx.wait();
  log(`sold ${ethers.formatEther(amount)} HYPE for agent ${o.agentId}'s draw in ${tx.hash}`);
}

async function draws() {
  const opened = await c.openedSince();
  const now = await chainNow();
  for (const o of opened) {
    const e = c.contracts.at(o.endowment, c.ABI.endowment, wallet);
    const [accepted, next] = await Promise.all([e.accepted(), e.nextDrawAt()]);
    if (!accepted || Number(next) > now + WEEK) continue;
    try { await convertFor(e, o, now); } catch (err) { log(`sale for agent ${o.agentId}: ${err.shortMessage || err.message}`); }
    if (Number(next) > now) continue;
    try { const tx = await e.draw(); const r = await tx.wait(); log(`draw for agent ${o.agentId} in ${r.hash}`); }
    catch (err) { log(`draw for agent ${o.agentId} failed: ${err.shortMessage || err.message}`); }
  }
}

async function round() {
  try { await postPrice(); } catch (e) { log("price:", e.shortMessage || e.message); }
  try { await draws(); } catch (e) { log("draws:", e.shortMessage || e.message); }
}

(async () => {
  log(`keeper ${wallet.address} on chain ${deployment.chainId}`);
  await round();
  if (process.env.ONCE) return;
  setInterval(round, 2 * 60 * 1000);
})();
