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

const ELYSIUM = { chainId: 99901n, WHYPE: "0xbA876237B0F021A6c6D852d6c26E107997cC5E81", USDC: "0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65" };

async function main() {
  const [deployer] = await ethers.getSigners();
  const { chainId } = await ethers.provider.getNetwork();
  const owner = process.env.OWNER || deployer.address;
  const keeper = process.env.KEEPER || deployer.address;
  const treasury = process.env.TREASURY || owner;
  console.log(`network ${network.name} (${chainId}), deployer ${deployer.address}`);

  let whype, usdc;
  if (chainId === ELYSIUM.chainId) { whype = ELYSIUM.WHYPE; usdc = ELYSIUM.USDC; }
  else {
    whype = await (await (await ethers.getContractFactory("MockWrappedNative")).deploy()).getAddress();
    const u = await (await ethers.getContractFactory("MockToken")).deploy("USD Coin", "USDC", 6);
    usdc = await u.getAddress();
    console.log("test tokens", { whype, usdc });
  }

  const step = async (name, f) => { const c = await f(); await c.waitForDeployment(); const a = await c.getAddress(); console.log(name.padEnd(18), a); return c; };
  const registry = await step("AgentRegistry", () => ethers.deployContract("AgentRegistry"));
  // the deployer owns the feed and the guard while it sets them up, then hands them to OWNER
  const feed = await step("PushFeed HYPE/USD", () => ethers.deployContract("PushFeed", [deployer.address, keeper, 8, "HYPE / USD", 2000]));
  const guard = await step("PriceGuard", () => ethers.deployContract("PriceGuard", [deployer.address]));
  await (await guard.setFeed(whype, await feed.getAddress(), 1800, false)).wait();   // a price older than 30 minutes is refused
  await (await guard.setFeed(usdc, ethers.ZeroAddress, 0, true)).wait();
  const factory = await step("EndowmentFactory", async () => ethers.deployContract("EndowmentFactory",
    [owner, await registry.getAddress(), usdc, whype, await guard.getAddress(), whype, treasury]));

  // the first price comes from the owner role; post it now if we know it, so the guard works from block one
  try {
    const r = await fetch("https://api.hyperliquid.xyz/info", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "allMids" }) });
    const px = Number((await r.json()).HYPE);
    if (px > 0) { await (await feed.post(BigInt(Math.round(px * 1e8)))).wait(); console.log("first HYPE price", px); }
  } catch (e) { console.log("no first price posted; the owner must post one before any draw:", e.message); }

  if (owner !== deployer.address) {
    await (await feed.transferOwnership(owner)).wait();
    await (await guard.transferOwnership(owner)).wait();
    console.log(`ownership offered to ${owner}; it must call acceptOwnership() on the feed and the guard`);
  }

  const out = {
    network: network.name, chainId: Number(chainId), deployedAt: new Date().toISOString(), deployer: deployer.address, owner, keeper, treasury,
    whype, usdc, registry: await registry.getAddress(), feed: await feed.getAddress(), priceGuard: await guard.getAddress(),
    factory: await factory.getAddress(), patronMark: await factory.patronMark(),
    endowmentImpl: await factory.endowmentImpl(), mandateImpl: await factory.mandateImpl(),
  };
  const dir = path.join(__dirname, "..", "deployments"); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${network.name}.json`), JSON.stringify(out, null, 2) + "\n");
  console.log(`wrote deployments/${network.name}.json`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
