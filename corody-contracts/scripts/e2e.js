/* End-to-end on a local node: deploy, register an agent, open its endowment, give, accept, run the keeper's
 * draw a quarter later, then let the agent pay through the MCP server, as a real agent would.
 *   npx hardhat node &   then   npx hardhat run scripts/e2e.js --network localhost
 */
const { ethers, network } = require("hardhat");
const { spawn, execFileSync } = require("child_process");
const path = require("path");
const fs = require("fs");
const { Client } = require("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = require("@modelcontextprotocol/sdk/client/stdio.js");

const usdc = (n) => ethers.parseUnits(String(n), 6);
const root = path.join(__dirname, "..");

async function main() {
  const [deployer, owner, agent, patron, provider] = await ethers.getSigners();
  execFileSync("npx", ["hardhat", "run", "scripts/deploy.js", "--network", network.name], { cwd: root, stdio: "inherit" });
  const d = JSON.parse(fs.readFileSync(path.join(root, "deployments", `${network.name}.json`)));
  const registry = await ethers.getContractAt("AgentRegistry", d.registry);
  const factory = await ethers.getContractAt("EndowmentFactory", d.factory);
  const USDC = await ethers.getContractAt("MockToken", d.usdc);
  const WHYPE = await ethers.getContractAt("MockWrappedNative", d.whype);

  // the owner registers an agent and opens its endowment at 5% a year, with caps for the agent's key
  await (await registry.connect(owner).register("https://example.com/agent.json")).wait();
  await (await factory.connect(owner).open(1, 500, agent.address, { perPayment: usdc(100), perDay: usdc(300), perMonth: usdc(2000), approvalAbove: usdc(80) })).wait();
  const endowment = await ethers.getContractAt("Endowment", await factory.endowmentOf(1));
  console.log("opened", await endowment.getAddress(), "mandate", await factory.mandateOf(1));

  // a patron gives 400 HYPE and 20,000 USDC; the owner accepts
  await (await USDC.mint(patron.address, usdc(20_000))).wait();
  await (await USDC.connect(patron).approve(await endowment.getAddress(), usdc(20_000))).wait();
  await (await endowment.connect(patron).giveUsdc(usdc(20_000))).wait();
  await (await endowment.connect(patron).giveNative({ value: ethers.parseEther("400") })).wait();
  await (await endowment.connect(owner).accept()).wait();

  // a quarter passes; the keeper refreshes the price and pays the draw
  await network.provider.send("evm_increaseTime", [90 * 86400]); await network.provider.send("evm_mine");
  const env = { ...process.env, KEEPER_KEY: "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
    CORODY_RPC: "http://127.0.0.1:8545", DEPLOYMENT: path.join(root, "deployments", `${network.name}.json`), ONCE: "1" };
  // the local chain's clock is a quarter ahead, so the keeper posts at chain time: a small move the updater may make
  const [, ans] = await (await ethers.getContractAt("PushFeed", d.feed)).latestRoundData();
  env.HYPE_PRICE = String(Number(ans) / 1e8 * 1.01);
  // the keeper reads the chain's clock, so it sees the quarter has passed and pays the draw itself
  // run it without blocking this process, so its connection to the node stays alive
  await new Promise((ok, no) => spawn("node", ["keeper/keeper.js"], { cwd: root, env, stdio: "inherit" }).on("exit", (c) => (c ? no(new Error("keeper failed")) : ok())));
  const mandateAddr = await factory.mandateOf(1);
  console.log("mandate balance after the draw", ethers.formatUnits(await USDC.balanceOf(mandateAddr), 6), "USDC");

  // the agent pays a provider through the MCP server, as an AI agent would
  const transport = new StdioClientTransport({ command: "node", args: ["mcp/server.js"], cwd: root,
    env: { ...process.env, AGENT_ID: "1", AGENT_KEY: "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a",
      CORODY_RPC: "http://127.0.0.1:8545", DEPLOYMENT: path.join(root, "deployments", `${network.name}.json`) } });
  const client = new Client({ name: "e2e", version: "1" }); await client.connect(transport);
  const tools = (await client.listTools()).tools.map((t) => t.name); console.log("MCP tools:", tools.join(", "));
  const show = async (name, args = {}) => { const r = await client.callTool({ name, arguments: args }); console.log(`\n${name}${r.isError ? " (error)" : ""}:\n${r.content[0].text}`); };
  await show("corody_mandate");
  await show("corody_check_payment", { to: provider.address, amount_usdc: 150 });
  await show("corody_pay", { to: provider.address, amount_usdc: 45, memo: "x402:gpu-hour" });
  await show("corody_pay", { to: provider.address, amount_usdc: 95, memo: "dataset" });
  await show("corody_pending");
  await show("corody_endowment");
  await client.close();
  console.log("\nprovider received", ethers.formatUnits(await USDC.balanceOf(provider.address), 6), "USDC");
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
