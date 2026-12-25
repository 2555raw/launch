// Runs AgentVault against the real PancakeSwap V2 router and real Chainlink feeds on a fork of BNB
// Smart Chain mainnet.
//   FORK_URL=https://bsc-rpc.publicnode.com npx hardhat test test/fork/pancake.fork.js
const { expect } = require("chai");
const { ethers, network } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");
const A = require("../../scripts/addresses")[56];
const T = A.tokens;
const E = ethers.parseEther;

describe("AgentVault on a BSC mainnet fork", function () {
  this.timeout(300000);
  let owner, agent, whale, vault, router, usdt;

  before(async function () {
    if (!process.env.FORK_URL) this.skip();
    await network.provider.request({ method: "hardhat_reset", params: [{ forking: { jsonRpcUrl: process.env.FORK_URL } }] });
    [owner, agent, whale] = await ethers.getSigners();
    const factory = await ethers.deployContract("AgentVaultFactory", [owner.address, A.router, ethers.ZeroAddress, 0]);
    const rc = await (await factory.createVault(100)).wait();
    const ev = rc.logs.map((l) => factory.interface.parseLog(l)).find((l) => l && l.name === "VaultCreated");
    vault = await ethers.getContractAt("AgentVault", ev.args.vault);
    await vault.configureToken(T.WBNB.token, true, E("1"), E("2"));
    await vault.configureToken(T.USDT.token, true, E("10000"), E("10000"));
    await vault.setPriceFeed(T.WBNB.token, T.WBNB.feed, 3600);
    await vault.setPriceFeed(T.USDT.token, T.USDT.feed, 86400);
    await owner.sendTransaction({ to: await vault.getAddress(), value: E("2") });
    await vault.setAgent(agent.address, (await time.latest()) + 3600);
    router = await ethers.getContractAt("IPancakeRouter02", A.router);
    usdt = await ethers.getContractAt("IERC20", T.USDT.token);
  });

  it("swaps WBNB to USDT through the real router, into the vault, within its limits", async function () {
    const quote = (await router.getAmountsOut(E("0.5"), [T.WBNB.token, T.USDT.token]))[1];
    const oracle = await vault.oracleAmountOut(T.WBNB.token, T.USDT.token, E("0.5"));
    const minOut = (quote * 995n) / 1000n;
    await vault.connect(agent).agentSwap([T.WBNB.token, T.USDT.token], E("0.5"), minOut, (await time.latest()) + 600);
    const got = await usdt.balanceOf(vault);
    console.log(`      0.5 WBNB -> ${ethers.formatEther(got)} USDT (pool quote ${ethers.formatEther(quote)}, Chainlink ${ethers.formatEther(oracle)})`);
    expect(got).to.be.gte(minOut);
    await expect(vault.connect(agent).withdraw(T.USDT.token, got, agent.address)).to.be.reverted;
    await vault.withdraw(T.USDT.token, got, owner.address);
    expect(await usdt.balanceOf(owner.address)).to.equal(got);
  });

  it("V-01: refuses to sell into a pool someone has just pushed off the Chainlink price", async function () {
    const path = [T.WBNB.token, T.USDT.token];
    const before = (await router.getAmountsOut(E("0.5"), path))[1];
    // A large BNB sale on the real WBNB/USDT pool drags its price down, the first leg of a sandwich.
    const r = await ethers.getContractAt(
      ["function swapExactETHForTokensSupportingFeeOnTransferTokens(uint256,address[],address,uint256) payable"],
      A.router,
      whale
    );
    await r.swapExactETHForTokensSupportingFeeOnTransferTokens(0, path, whale.address, (await time.latest()) + 600, { value: E("3000") });
    const pushed = (await router.getAmountsOut(E("0.5"), path))[1];
    const oracle = await vault.oracleAmountOut(T.WBNB.token, T.USDT.token, E("0.5"));
    console.log(`      pool quote for 0.5 WBNB: ${ethers.formatEther(before)} -> ${ethers.formatEther(pushed)} USDT; Chainlink says ${ethers.formatEther(oracle)}`);
    expect(pushed * 100n).to.be.lt(oracle * 95n); // pushed at least 5% below the feed

    // Accepting the pushed price passes the pool-quote check, but not the feed check.
    const minOut = (pushed * 995n) / 1000n;
    await expect(vault.connect(agent).agentSwap(path, E("0.5"), minOut, (await time.latest()) + 600)).to.be.revertedWithCustomError(
      vault,
      "BelowOraclePrice"
    );
  });
});
