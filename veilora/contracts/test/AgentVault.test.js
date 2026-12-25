const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time, loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

const E = (n) => ethers.parseEther(String(n));
const ONE = E(1);

async function deploy() {
  const [owner, agent, stranger, feeSink, newOwner] = await ethers.getSigners();
  const wbnb = await ethers.deployContract("MockWBNB");
  const usdt = await ethers.deployContract("MockERC20", ["Tether USD", "USDT"]);
  const cake = await ethers.deployContract("MockERC20", ["PancakeSwap", "CAKE"]);
  const meme = await ethers.deployContract("MockERC20", ["Not Allowed", "MEME"]);
  const router = await ethers.deployContract("MockRouter", [await wbnb.getAddress()]);

  // 1 WBNB = 600 USDT, 1 USDT = 0.5 CAKE
  await router.setRate(wbnb, usdt, E(600));
  await router.setRate(usdt, wbnb, E(1) / 600n);
  await router.setRate(usdt, cake, E("0.5"));
  await router.setRate(wbnb, cake, E(300));
  await router.setRate(wbnb, meme, E(1000));

  // Chainlink-shaped USD feeds that agree with the pool: BNB $600, USDT $1, CAKE $2. CAKE's feed uses
  // 18 decimals and the others 8, as on BNB Chain, to exercise the decimal arithmetic.
  const bnbUsd = await ethers.deployContract("MockAggregator", [8, 600n * 10n ** 8n]);
  const usdtUsd = await ethers.deployContract("MockAggregator", [8, 10n ** 8n]);
  const cakeUsd = await ethers.deployContract("MockAggregator", [18, E(2)]);

  const factory = await ethers.deployContract("AgentVaultFactory", [owner.address, router, feeSink.address, 0]);
  const tx = await factory.connect(owner).createVault(100); // 1% slippage bound
  const receipt = await tx.wait();
  const created = receipt.logs.map((l) => factory.interface.parseLog(l)).find((l) => l && l.name === "VaultCreated");
  const vault = await ethers.getContractAt("AgentVault", created.args.vault);

  for (const t of [wbnb, usdt, cake]) await vault.configureToken(t, true, E(10), E(20));
  // Allow USDT sells up to 10k per trade, 20k per day.
  await vault.configureToken(usdt, true, E(10000), E(20000));
  await setFeeds(vault, { wbnb, usdt, cake }, { bnbUsd, usdtUsd, cakeUsd });
  await owner.sendTransaction({ to: await vault.getAddress(), value: E(15) });
  const expiry = (await time.latest()) + 7 * 24 * 3600;
  await vault.setAgent(agent.address, expiry);

  return { owner, agent, stranger, feeSink, newOwner, wbnb, usdt, cake, meme, router, factory, vault, expiry, bnbUsd, usdtUsd, cakeUsd };
}

const MAX_AGE = 3600;
async function setFeeds(vault, t, f) {
  await vault.setPriceFeed(t.wbnb, f.bnbUsd, MAX_AGE);
  await vault.setPriceFeed(t.usdt, f.usdtUsd, MAX_AGE);
  await vault.setPriceFeed(t.cake, f.cakeUsd, MAX_AGE);
}

async function refreshFeeds(...feeds) {
  for (const f of feeds) await f.set(await f.answer());
}

async function deadline() {
  return (await time.latest()) + 600;
}

describe("AgentVault", function () {
  describe("deployment", function () {
    it("belongs to the account that created it, with the factory's fee terms at birth", async function () {
      const { vault, owner, wbnb, router } = await loadFixture(deploy);
      expect(await vault.owner()).to.equal(owner.address);
      expect(await vault.router()).to.equal(await router.getAddress());
      expect(await vault.wbnb()).to.equal(await wbnb.getAddress());
      expect(await vault.feeBps()).to.equal(0);
      expect(await vault.maxSlippageBps()).to.equal(100);
    });

    it("rejects a fee above 0.5% and a slippage bound above 10%", async function () {
      const { router, feeSink, owner } = await loadFixture(deploy);
      const F = await ethers.getContractFactory("AgentVault");
      await expect(F.deploy(owner.address, router, feeSink.address, 51, 100)).to.be.revertedWithCustomError(F, "InvalidFee");
      await expect(F.deploy(owner.address, router, feeSink.address, 0, 1001)).to.be.revertedWithCustomError(F, "InvalidSlippage");
      await expect(F.deploy(owner.address, router, ethers.ZeroAddress, 10, 100)).to.be.revertedWithCustomError(F, "InvalidAddress");
    });
  });

  describe("deposits", function () {
    it("wraps native BNB into WBNB", async function () {
      const { vault, wbnb, stranger } = await loadFixture(deploy);
      await expect(stranger.sendTransaction({ to: await vault.getAddress(), value: E(1) }))
        .to.emit(vault, "Deposited")
        .withArgs(stranger.address, await wbnb.getAddress(), E(1));
      expect(await wbnb.balanceOf(vault)).to.equal(E(16));
    });

    it("takes BEP-20 deposits and records the amount that actually arrived", async function () {
      const { vault, usdt, owner } = await loadFixture(deploy);
      await usdt.mint(owner.address, E(500));
      await usdt.approve(vault, E(500));
      await expect(vault.depositToken(usdt, E(500))).to.emit(vault, "Deposited").withArgs(owner.address, await usdt.getAddress(), E(500));
      await expect(vault.depositToken(usdt, 0)).to.be.revertedWithCustomError(vault, "ZeroAmount");
    });
  });

  describe("agent swaps", function () {
    it("swaps inside the limits and always pays the vault", async function () {
      const { vault, agent, wbnb, usdt, router } = await loadFixture(deploy);
      const minOut = (E(600) * 99n) / 100n;
      await expect(vault.connect(agent).agentSwap([wbnb, usdt], ONE, minOut, await deadline()))
        .to.emit(vault, "Swapped")
        .withArgs(agent.address, await wbnb.getAddress(), await usdt.getAddress(), ONE, E(600), 0);
      expect(await usdt.balanceOf(vault)).to.equal(E(600));
      expect(await router.lastRecipient()).to.equal(await vault.getAddress());
      expect(await wbnb.allowance(vault, router)).to.equal(0);
    });

    it("supports a three-hop path through allowed tokens", async function () {
      const { vault, agent, wbnb, usdt, cake } = await loadFixture(deploy);
      await vault.connect(agent).agentSwap([wbnb, usdt, cake], ONE, E(297), await deadline());
      expect(await cake.balanceOf(vault)).to.equal(E(300));
    });

    it("refuses anyone but the agent, including the owner", async function () {
      const { vault, owner, stranger, wbnb, usdt } = await loadFixture(deploy);
      for (const s of [owner, stranger]) {
        await expect(vault.connect(s).agentSwap([wbnb, usdt], ONE, E(600), await deadline())).to.be.revertedWithCustomError(vault, "NotAgent");
      }
    });

    it("refuses tokens the owner did not allow, anywhere on the path", async function () {
      const { vault, agent, wbnb, meme, usdt } = await loadFixture(deploy);
      await expect(vault.connect(agent).agentSwap([wbnb, meme], ONE, 1, await deadline()))
        .to.be.revertedWithCustomError(vault, "TokenNotAllowed")
        .withArgs(await meme.getAddress());
      await expect(vault.connect(agent).agentSwap([wbnb, meme, usdt], ONE, 1, await deadline())).to.be.revertedWithCustomError(vault, "TokenNotAllowed");
    });

    it("refuses bad paths: too short, too long, repeated tokens", async function () {
      const { vault, agent, wbnb, usdt, cake } = await loadFixture(deploy);
      const d = await deadline();
      await expect(vault.connect(agent).agentSwap([wbnb], ONE, 1, d)).to.be.revertedWithCustomError(vault, "InvalidPath");
      await expect(vault.connect(agent).agentSwap([wbnb, usdt, cake, wbnb], ONE, 1, d)).to.be.revertedWithCustomError(vault, "InvalidPath");
      await expect(vault.connect(agent).agentSwap([wbnb, usdt, wbnb], ONE, 1, d)).to.be.revertedWithCustomError(vault, "InvalidPath");
      await expect(vault.connect(agent).agentSwap([wbnb, usdt], 0, 1, d)).to.be.revertedWithCustomError(vault, "ZeroAmount");
    });

    it("caps a single trade", async function () {
      const { vault, agent, wbnb, usdt } = await loadFixture(deploy);
      await expect(vault.connect(agent).agentSwap([wbnb, usdt], E(11), 1, await deadline()))
        .to.be.revertedWithCustomError(vault, "TradeTooLarge")
        .withArgs(E(11), E(10));
    });

    it("caps volume per 24 hours and resets after the window", async function () {
      const { vault, agent, wbnb, usdt, owner, bnbUsd, usdtUsd } = await loadFixture(deploy);
      await owner.sendTransaction({ to: await vault.getAddress(), value: E(10) });
      await vault.connect(agent).agentSwap([wbnb, usdt], E(10), E(5940), await deadline());
      await vault.connect(agent).agentSwap([wbnb, usdt], E(5), E(2970), await deadline());
      expect(await vault.remainingDaily(wbnb)).to.equal(E(5));
      await expect(vault.connect(agent).agentSwap([wbnb, usdt], E(6), E(3564), await deadline()))
        .to.be.revertedWithCustomError(vault, "DailyLimitExceeded")
        .withArgs(E(21), E(20));
      await time.increase(24 * 3600);
      await refreshFeeds(bnbUsd, usdtUsd);
      expect(await vault.remainingDaily(wbnb)).to.equal(E(20));
      await vault.connect(agent).agentSwap([wbnb, usdt], E(1), E(594), await deadline());
    });

    it("rejects a minimum output looser than the slippage bound", async function () {
      const { vault, agent, wbnb, usdt } = await loadFixture(deploy);
      const floor = (E(600) * 99n) / 100n;
      await expect(vault.connect(agent).agentSwap([wbnb, usdt], ONE, floor - 1n, await deadline()))
        .to.be.revertedWithCustomError(vault, "SlippageTooLoose")
        .withArgs(floor - 1n, floor);
    });

    it("lets the router's own minimum stop a swap that pays out less than asked", async function () {
      const { vault, agent, wbnb, usdt, router } = await loadFixture(deploy);
      await router.setDeliveredBps(9800);
      await expect(vault.connect(agent).agentSwap([wbnb, usdt], ONE, E(594), await deadline())).to.be.revertedWith("MockRouter: INSUFFICIENT_OUTPUT_AMOUNT");
    });

    it("stops when the permission expires", async function () {
      const { vault, agent, wbnb, usdt, expiry } = await loadFixture(deploy);
      await time.increaseTo(expiry);
      await expect(vault.connect(agent).agentSwap([wbnb, usdt], ONE, E(600), expiry + 600)).to.be.revertedWithCustomError(vault, "AgentExpired");
      expect(await vault.agentActive()).to.equal(false);
    });

    it("stops when the owner revokes the agent", async function () {
      const { vault, agent, wbnb, usdt } = await loadFixture(deploy);
      await expect(vault.revokeAgent()).to.emit(vault, "AgentRevoked").withArgs(agent.address);
      await expect(vault.connect(agent).agentSwap([wbnb, usdt], ONE, E(600), await deadline())).to.be.revertedWithCustomError(vault, "NotAgent");
    });
  });

  describe("price feeds (V-01: a pool moved in the same block cannot widen the slippage bound)", function () {
    it("refuses a minimum that only the pushed pool price would allow", async function () {
      const { vault, agent, wbnb, usdt, router } = await loadFixture(deploy);
      // Someone pushes the pool to half price just before the swap. The pool's own quote now says
      // 1 WBNB = 300 USDT, and a minimum of 297 passes the spot check, but not the feeds' $600.
      await router.setRate(wbnb, usdt, E(300));
      const floor = (E(600) * 99n) / 100n;
      await expect(vault.connect(agent).agentSwap([wbnb, usdt], ONE, E(297), await deadline()))
        .to.be.revertedWithCustomError(vault, "BelowOraclePrice")
        .withArgs(E(297), floor);
      // A minimum at the feeds' floor passes both checks, and the router refuses to fill it at 300.
      await expect(vault.connect(agent).agentSwap([wbnb, usdt], ONE, floor, await deadline())).to.be.revertedWith(
        "MockRouter: INSUFFICIENT_OUTPUT_AMOUNT"
      );
      expect(await usdt.balanceOf(vault)).to.equal(0);
    });

    it("prices across feeds with different decimals", async function () {
      const { vault, wbnb, usdt, cake } = await loadFixture(deploy);
      expect(await vault.oracleAmountOut(wbnb, usdt, ONE)).to.equal(E(600));
      expect(await vault.oracleAmountOut(usdt, cake, E(10))).to.equal(E(5));
      expect(await vault.oracleAmountOut(cake, wbnb, E(300))).to.equal(ONE);
    });

    it("stops when a feed is missing, stale, in the future or not positive", async function () {
      const { vault, agent, wbnb, usdt, cake, bnbUsd, usdtUsd } = await loadFixture(deploy);
      const swap = async () => vault.connect(agent).agentSwap([wbnb, usdt], ONE, E(600), await deadline());
      await time.increase(MAX_AGE + 1);
      await expect(swap()).to.be.revertedWithCustomError(vault, "StalePrice");
      await refreshFeeds(bnbUsd, usdtUsd);
      await bnbUsd.setUpdatedAt((await time.latest()) + 100);
      await expect(swap()).to.be.revertedWithCustomError(vault, "StalePrice");
      await bnbUsd.set(0);
      await expect(swap()).to.be.revertedWithCustomError(vault, "BadPrice").withArgs(await wbnb.getAddress());
      await bnbUsd.set(600n * 10n ** 8n);
      await swap();
      await expect(vault.setPriceFeed(cake, ethers.ZeroAddress, 0)).to.emit(vault, "PriceFeedSet").withArgs(await cake.getAddress(), ethers.ZeroAddress, 0);
      await expect(vault.connect(agent).agentSwap([usdt, cake], E(10), E(5), await deadline()))
        .to.be.revertedWithCustomError(vault, "NoPriceFeed")
        .withArgs(await cake.getAddress());
    });

    it("validates the feed it is given", async function () {
      const { vault, wbnb, bnbUsd } = await loadFixture(deploy);
      await expect(vault.setPriceFeed(ethers.ZeroAddress, bnbUsd, 60)).to.be.revertedWithCustomError(vault, "InvalidAddress");
      await expect(vault.setPriceFeed(wbnb, bnbUsd, 0)).to.be.revertedWithCustomError(vault, "InvalidMaxAge");
      await expect(vault.setPriceFeed(wbnb, bnbUsd, 86401)).to.be.revertedWithCustomError(vault, "InvalidMaxAge");
      const dead = await ethers.deployContract("MockAggregator", [8, 0]);
      await expect(vault.setPriceFeed(wbnb, dead, 60)).to.be.revertedWithCustomError(vault, "BadPrice");
      await expect(vault.setPriceFeed(wbnb, bnbUsd, 86400)).to.emit(vault, "PriceFeedSet").withArgs(await wbnb.getAddress(), await bnbUsd.getAddress(), 86400);
    });
  });

  describe("what the agent can never do", function () {
    it("cannot withdraw, change limits, change itself, unpause or take ownership", async function () {
      const { vault, agent, wbnb } = await loadFixture(deploy);
      const v = vault.connect(agent);
      await expect(v.withdraw(wbnb, ONE, agent.address)).to.be.revertedWithCustomError(vault, "OwnableUnauthorizedAccount");
      await expect(v.withdrawBNB(ONE, agent.address)).to.be.revertedWithCustomError(vault, "OwnableUnauthorizedAccount");
      await expect(v.configureToken(wbnb, true, E(1000), E(1000))).to.be.revertedWithCustomError(vault, "OwnableUnauthorizedAccount");
      await expect(v.setMaxSlippageBps(1000)).to.be.revertedWithCustomError(vault, "OwnableUnauthorizedAccount");
      await expect(v.setPriceFeed(wbnb, agent.address, 60)).to.be.revertedWithCustomError(vault, "OwnableUnauthorizedAccount");
      await expect(v.setAgent(agent.address, 2n ** 63n)).to.be.revertedWithCustomError(vault, "OwnableUnauthorizedAccount");
      await expect(v.transferOwnership(agent.address)).to.be.revertedWithCustomError(vault, "OwnableUnauthorizedAccount");
      await v.pause();
      await expect(v.unpause()).to.be.revertedWithCustomError(vault, "OwnableUnauthorizedAccount");
    });

    it("cannot re-enter the vault from inside a swap", async function () {
      const { vault, agent, wbnb, router } = await loadFixture(deploy);
      const re = await ethers.deployContract("ReentrantToken");
      await vault.configureToken(re, true, E(10), E(20));
      await router.setRate(re, wbnb, ONE);
      const reUsd = await ethers.deployContract("MockAggregator", [8, 600n * 10n ** 8n]);
      await vault.setPriceFeed(re, reUsd, MAX_AGE);
      await re.mint(await vault.getAddress(), E(5));
      // The token calls back into the vault while the router pulls it. Every privileged entry point
      // would refuse the token on authorisation alone, so the probe uses the one function anyone may
      // call, depositToken: what refuses it must be the reentrancy guard itself.
      const payload = vault.interface.encodeFunctionData("depositToken", [await wbnb.getAddress(), ONE]);
      await re.arm(await vault.getAddress(), payload);
      await vault.connect(agent).agentSwap([re, wbnb], ONE, ONE, await deadline());
      expect(await re.attacked()).to.equal(true);
      const reason = await re.lastRevert();
      expect(reason.slice(0, 10)).to.equal(vault.interface.getError("ReentrancyGuardReentrantCall").selector);
    });
  });

  describe("owner controls", function () {
    it("withdraws tokens and native BNB, even while paused", async function () {
      const { vault, owner, stranger, wbnb } = await loadFixture(deploy);
      await vault.pause();
      await expect(vault.withdraw(wbnb, E(2), stranger.address)).to.emit(vault, "Withdrawn");
      expect(await wbnb.balanceOf(stranger.address)).to.equal(E(2));
      const before = await ethers.provider.getBalance(stranger.address);
      await vault.withdrawBNB(E(3), stranger.address);
      expect((await ethers.provider.getBalance(stranger.address)) - before).to.equal(E(3));
      expect(await wbnb.balanceOf(vault)).to.equal(E(10));
      await expect(vault.withdraw(wbnb, 0, owner.address)).to.be.revertedWithCustomError(vault, "ZeroAmount");
      await expect(vault.withdraw(wbnb, ONE, ethers.ZeroAddress)).to.be.revertedWithCustomError(vault, "InvalidAddress");
    });

    it("pausing stops the agent and only the owner can resume", async function () {
      const { vault, agent, wbnb, usdt, stranger } = await loadFixture(deploy);
      await expect(vault.connect(stranger).pause()).to.be.revertedWithCustomError(vault, "NotAgent");
      await vault.connect(agent).pause();
      await expect(vault.connect(agent).agentSwap([wbnb, usdt], ONE, E(600), await deadline())).to.be.revertedWithCustomError(vault, "EnforcedPause");
      await vault.unpause();
      await vault.connect(agent).agentSwap([wbnb, usdt], ONE, E(600), await deadline());
    });

    it("validates the agent it sets", async function () {
      const { vault, owner, stranger } = await loadFixture(deploy);
      const now = await time.latest();
      await expect(vault.setAgent(ethers.ZeroAddress, now + 100)).to.be.revertedWithCustomError(vault, "InvalidAddress");
      await expect(vault.setAgent(owner.address, now + 100)).to.be.revertedWithCustomError(vault, "InvalidAddress");
      await expect(vault.setAgent(stranger.address, now)).to.be.revertedWithCustomError(vault, "InvalidExpiry");
    });

    it("cannot renounce ownership, and hands it over in two steps", async function () {
      const { vault, newOwner } = await loadFixture(deploy);
      await expect(vault.renounceOwnership()).to.be.revertedWithCustomError(vault, "RenounceDisabled");
      await vault.transferOwnership(newOwner.address);
      expect(await vault.pendingOwner()).to.equal(newOwner.address);
      await vault.connect(newOwner).acceptOwnership();
      expect(await vault.owner()).to.equal(newOwner.address);
    });

    it("bounds the slippage setting", async function () {
      const { vault } = await loadFixture(deploy);
      await expect(vault.setMaxSlippageBps(1001)).to.be.revertedWithCustomError(vault, "InvalidSlippage");
      await expect(vault.setMaxSlippageBps(300)).to.emit(vault, "MaxSlippageSet").withArgs(300);
    });
  });

  describe("fees", function () {
    it("takes the vault's fee from the output and sends it to the fee recipient", async function () {
      const { factory, owner, agent, feeSink, wbnb, usdt, cake, bnbUsd, usdtUsd, cakeUsd } = await loadFixture(deploy);
      await factory.setFeeTerms(feeSink.address, 30); // 0.3%
      const receipt = await (await factory.createVault(100)).wait();
      const ev = receipt.logs.map((l) => factory.interface.parseLog(l)).find((l) => l && l.name === "VaultCreated");
      const v = await ethers.getContractAt("AgentVault", ev.args.vault);
      await v.configureToken(wbnb, true, E(10), E(20));
      await v.configureToken(usdt, true, E(10000), E(20000));
      await setFeeds(v, { wbnb, usdt, cake }, { bnbUsd, usdtUsd, cakeUsd });
      await owner.sendTransaction({ to: await v.getAddress(), value: E(1) });
      await v.setAgent(agent.address, (await time.latest()) + 3600);
      await v.connect(agent).agentSwap([wbnb, usdt], ONE, E(594), await deadline());
      expect(await usdt.balanceOf(feeSink.address)).to.equal(E("1.8"));
      expect(await usdt.balanceOf(v)).to.equal(E("598.2"));
    });
  });
});

describe("AgentVaultFactory", function () {
  it("keeps the fee terms of existing vaults when the admin changes them", async function () {
    const { factory, vault, feeSink } = await loadFixture(deploy);
    await factory.setFeeTerms(feeSink.address, 50);
    expect(await vault.feeBps()).to.equal(0);
  });

  it("caps fees and limits fee changes to the admin", async function () {
    const { factory, stranger, feeSink } = await loadFixture(deploy);
    await expect(factory.setFeeTerms(feeSink.address, 51)).to.be.revertedWithCustomError(factory, "InvalidFee");
    await expect(factory.setFeeTerms(ethers.ZeroAddress, 10)).to.be.revertedWithCustomError(factory, "InvalidAddress");
    await expect(factory.connect(stranger).setFeeTerms(feeSink.address, 10)).to.be.revertedWithCustomError(factory, "OwnableUnauthorizedAccount");
  });

  it("lists each owner's vaults", async function () {
    const { factory, owner, stranger, vault } = await loadFixture(deploy);
    await factory.connect(stranger).createVault(50);
    expect(await factory.vaultsOf(owner.address)).to.deep.equal([await vault.getAddress()]);
    expect((await factory.vaultsOf(stranger.address)).length).to.equal(1);
    expect(await factory.isVault(vault)).to.equal(true);
  });
});
