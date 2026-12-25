// Runs AgentVault against the real PancakeSwap V2 router on a fork of BNB Smart Chain mainnet.
//   FORK_URL=https://bsc-rpc.publicnode.com npx hardhat test test/fork/pancake.fork.js
const { expect } = require("chai");
const { ethers, network } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");
const A = require("../../scripts/addresses")[56];
const USDT = "0x55d398326f99059fF775485246999027B3197955"; // Binance-Peg BSC-USD

describe("AgentVault on a BSC mainnet fork", function () {
  this.timeout(180000);
  before(async function () {
    if (!process.env.FORK_URL) this.skip();
    await network.provider.request({ method: "hardhat_reset", params: [{ forking: { jsonRpcUrl: process.env.FORK_URL } }] });
  });

  it("swaps WBNB to USDT through the real router, into the vault, within its limits", async function () {
    const [owner, agent] = await ethers.getSigners();
    const factory = await ethers.deployContract("AgentVaultFactory", [owner.address, A.router, ethers.ZeroAddress, 0]);
    const rc = await (await factory.createVault(100)).wait();
    const ev = rc.logs.map((l) => factory.interface.parseLog(l)).find((l) => l && l.name === "VaultCreated");
    const vault = await ethers.getContractAt("AgentVault", ev.args.vault);
    const E = ethers.parseEther;
    await vault.configureToken(A.wbnb, true, E("1"), E("2"));
    await vault.configureToken(USDT, true, E("10000"), E("10000"));
    await owner.sendTransaction({ to: await vault.getAddress(), value: E("1") });
    await vault.setAgent(agent.address, (await time.latest()) + 3600);

    const router = await ethers.getContractAt("IPancakeRouter02", A.router);
    const quote = (await router.getAmountsOut(E("0.5"), [A.wbnb, USDT]))[1];
    const minOut = (quote * 995n) / 1000n;
    await vault.connect(agent).agentSwap([A.wbnb, USDT], E("0.5"), minOut, (await time.latest()) + 600);

    const usdt = await ethers.getContractAt("IERC20", USDT);
    const got = await usdt.balanceOf(vault);
    console.log(`      0.5 WBNB -> ${ethers.formatEther(got)} USDT (quote ${ethers.formatEther(quote)})`);
    expect(got).to.be.gte(minOut);
    await expect(vault.connect(agent).withdraw(USDT, got, agent.address)).to.be.reverted;
    await vault.withdraw(USDT, got, owner.address);
    expect(await usdt.balanceOf(owner.address)).to.equal(got);
  });
});
