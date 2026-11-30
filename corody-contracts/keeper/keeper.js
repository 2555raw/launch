/* Corody keeper. Two jobs, every few minutes:
 *   1. post HYPE's mark price from Hyperliquid to the PushFeed, when it moved or is getting old;
 *   2. call draw() on every accepted endowment whose quarter has passed.
 *
 *   KEEPER_KEY       the feed's updater key (environment only)
 *   CORODY_RPC       an Elysium RPC, ideally a paid one
 *   DEPLOYMENT       path to the deployment file, default ../deployments/elysium.json
 *   ONCE=1           run one round and exit (for cron and tests)
 */
const path = require("path");
const { connect, ethers } = require("../sdk/corody");

const deployment = require(path.resolve(__dirname, process.env.DEPLOYMENT || "../deployments/elysium.json"));
const c = connect({ rpc: process.env.CORODY_RPC || "https://rpc.elysium.kinetiq.xyz", deployment });
const wallet = new ethers.Wallet(process.env.KEEPER_KEY, c.provider);
const feed = c.contracts.at(deployment.feed, c.ABI.feed, wallet);
const MOVE = 0.005, MAX_AGE = 10 * 60;   // post on a 0.5% move, or every 10 minutes
const log = (...a) => console.log(new Date().toISOString(), ...a);

async function hypePrice() {
  if (process.env.HYPE_PRICE) return Number(process.env.HYPE_PRICE);   // tests and dry runs
  const r = await fetch("https://api.hyperliquid.xyz/info", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "allMids" }) });
  const px = Number((await r.json()).HYPE); if (!(px > 0)) throw new Error("no HYPE price from Hyperliquid"); return px;
}

async function postPrice() {
  const px = await hypePrice();
  const [, answer, , updatedAt] = await feed.latestRoundData();
  const now = Math.floor(Date.now() / 1000), cur = Number(answer) / 1e8;
  const moved = cur ? Math.abs(px / cur - 1) : 1, age = now - Number(updatedAt);
  if (moved < MOVE && age < MAX_AGE) return log(`price ${px} unchanged enough (${(moved * 100).toFixed(2)}%, ${age}s old)`);
  const maxMove = Number(await feed.maxMoveBps()) / 10000;
  if (cur && moved > maxMove) return log(`price moved ${(moved * 100).toFixed(1)}%, past the ${maxMove * 100}% the keeper may post: the owner must post it`);
  const tx = await feed.post(BigInt(Math.round(px * 1e8))); await tx.wait();
  log(`posted HYPE ${px} (was ${cur}, ${age}s old) in ${tx.hash}`);
}

async function draws() {
  const opened = await c.openedSince(deployment.deployBlock || 0);
  const now = Math.floor(Date.now() / 1000);
  for (const o of opened) {
    const e = c.contracts.at(o.endowment, c.ABI.endowment, wallet);
    const [accepted, next] = await Promise.all([e.accepted(), e.nextDrawAt()]);
    if (!accepted || Number(next) > now) continue;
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
