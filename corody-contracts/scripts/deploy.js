/* Deploy Corody. On Elysium mainnet it uses the real WHYPE and USDC; on any other network it deploys test tokens.
 *
 *   DEPLOYER_KEY   private key that pays for the deployment (environment only, never committed)
 *   OWNER          address that will own the factory, price guard and feed. Use a multisig or timelock. Default: deployer
 *   KEEPER         address the keeper posts prices from. Default: deployer
 *   TREASURY       address that receives the 1% fee. Default: OWNER
 *
 *   npx hardhat run scripts/deploy.js --network elysium
 */
const { ethers, network } = require("hardhat");
const fs = require("fs");
const path = require("path");

const ELYSIUM = { chainId: 99901n, WHYPE: "0xbA876237B0F021A6c6D852d6c26E107997cC5E81", USDC: "0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65",
  ROUTER: "0x6131B5fae19EA4f9D964eAc0408E4408b66337b5" };   // KyberSwap MetaAggregationRouterV2

async function firstPrice() {
  if (process.env.HYPE_PRICE) return Number(process.env.HYPE_PRICE);
  try {
    const r = await fetch("https://api.hyperliquid.xyz/info", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "allMids" }) });
    return Number((await r.json()).HYPE) || 0;
  } catch { return 0; }
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const { chainId } = await ethers.provider.getNetwork();
  const owner = process.env.OWNER || deployer.address;
  const keeper = process.env.KEEPER || deployer.address;
  const treasury = process.env.TREASURY || owner;
  console.log(`network ${network.name} (${chainId}), deployer ${deployer.address}`);

  let whype, usdc, router;
  if (chainId === ELYSIUM.chainId) { whype = ELYSIUM.WHYPE; usdc = ELYSIUM.USDC; router = ELYSIUM.ROUTER; }
  else {
    whype = await (await (await ethers.getContractFactory("MockWrappedNative")).deploy()).getAddress();
    const u = await (await ethers.getContractFactory("MockToken")).deploy("USD Coin", "USDC", 6);
    usdc = await u.getAddress();
    router = await (await (await ethers.getContractFactory("MockRouter")).deploy()).getAddress();
    console.log("test tokens", { whype, usdc, router });
  }

  // everything is owned by OWNER from its first block: the first price and the feeds are set in the constructors
  const px = await firstPrice();
  if (!(px > 0)) throw new Error("no first HYPE price: set HYPE_PRICE");
  const deployBlock = await ethers.provider.getBlockNumber();
  const step = async (name, f) => { const c = await f(); await c.waitForDeployment(); const a = await c.getAddress(); console.log(name.padEnd(18), a); return c; };
  const registry = await step("AgentRegistry", () => ethers.deployContract("AgentRegistry"));
  const feed = await step("PushFeed HYPE/USD", () => ethers.deployContract("PushFeed", [owner, keeper, 8, "HYPE / USD", 2000, BigInt(Math.round(px * 1e8))]));
  const guard = await step("PriceGuard", async () => ethers.deployContract("PriceGuard", [owner, [
    { asset: whype, feed: await feed.getAddress(), maxAge: 1800, fixedOne: false },   // a price older than 30 minutes is refused
    { asset: usdc, feed: ethers.ZeroAddress, maxAge: 0, fixedOne: true }]]));
  const factory = await step("EndowmentFactory", async () => ethers.deployContract("EndowmentFactory",
    [owner, await registry.getAddress(), usdc, whype, await guard.getAddress(), whype, router, treasury]));
  console.log("first HYPE price", px);

  const out = {
    network: network.name, chainId: Number(chainId), deployedAt: new Date().toISOString(), deployer: deployer.address, owner, keeper, treasury,
    whype, usdc, router, deployBlock, registry: await registry.getAddress(), feed: await feed.getAddress(), priceGuard: await guard.getAddress(),
    factory: await factory.getAddress(), patronMark: await factory.patronMark(),
    endowmentImpl: await factory.endowmentImpl(), mandateImpl: await factory.mandateImpl(),
  };
  const dir = path.join(__dirname, "..", "deployments"); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${network.name}.json`), JSON.stringify(out, null, 2) + "\n");
  console.log(`wrote deployments/${network.name}.json`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
