const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time, loadFixture } = require("@nomicfoundation/hardhat-network-helpers");

const usdc = (n) => ethers.parseUnits(String(n), 6);
const hype = (n) => ethers.parseUnits(String(n), 18);
const DAY = 86400, QUARTER = 90 * DAY;

async function setup() {
  const [admin, owner, agent, patron, patron2, provider, treasury, stranger] = await ethers.getSigners();
  const USDC = await (await ethers.getContractFactory("MockToken")).deploy("USD Coin", "USDC", 6);
  const WHYPE = await (await ethers.getContractFactory("MockWrappedNative")).deploy();
  const feed = await (await ethers.getContractFactory("MockFeed")).deploy(50n * 10n ** 8n, 8);   // HYPE at $50, 8 decimals
  const guard = await (await ethers.getContractFactory("PriceGuard")).deploy(admin.address, [
    { asset: await WHYPE.getAddress(), feed: await feed.getAddress(), maxAge: 3600, fixedOne: false },
    { asset: await USDC.getAddress(), feed: ethers.ZeroAddress, maxAge: 0, fixedOne: true }]);
  const router = await (await ethers.getContractFactory("MockRouter")).deploy();
  const registry = await (await ethers.getContractFactory("AgentRegistry")).deploy();
  const factory = await (await ethers.getContractFactory("EndowmentFactory")).deploy(admin.address, await registry.getAddress(),
    await USDC.getAddress(), await WHYPE.getAddress(), await guard.getAddress(), await WHYPE.getAddress(), await router.getAddress(), treasury.address);
  const mark = await ethers.getContractAt("PatronMark", await factory.patronMark());

  await registry.connect(owner).register("ipfs://agent-card");
  const agentId = 1n;
  const limits = { perPayment: usdc(100), perDay: usdc(250), perMonth: usdc(1000), approvalAbove: usdc(50) };
  await factory.connect(owner).open(agentId, 500, agent.address, limits);   // 5% a year
  const endowment = await ethers.getContractAt("Endowment", await factory.endowmentOf(agentId));
  const mandate = await ethers.getContractAt("MandateAccount", await factory.mandateOf(agentId));

  for (const p of [patron, patron2]) {
    await USDC.mint(p.address, usdc(1_000_000));
    await WHYPE.connect(p).deposit({ value: hype(3000) });
    await USDC.connect(p).approve(await endowment.getAddress(), ethers.MaxUint256);
    await WHYPE.connect(p).approve(await endowment.getAddress(), ethers.MaxUint256);
  }
  return { admin, owner, agent, patron, patron2, provider, treasury, stranger, USDC, WHYPE, feed, guard, router, registry, factory, mark, endowment, mandate, agentId, limits };
}

describe("AgentRegistry", () => {
  it("registers agents as tokens owned by the caller", async () => {
    const { registry, owner } = await loadFixture(setup);
    expect(await registry.ownerOf(1)).to.equal(owner.address);
    expect(await registry.tokenURI(1)).to.equal("ipfs://agent-card");
  });
  it("only the owner can change the agent card", async () => {
    const { registry, stranger } = await loadFixture(setup);
    await expect(registry.connect(stranger).setAgentURI(1, "x")).to.be.revertedWithCustomError(registry, "NotAgentOwner");
  });
});

describe("EndowmentFactory", () => {
  it("only the agent's owner can open, and only once", async () => {
    const { factory, stranger, owner, agent, limits } = await loadFixture(setup);
    await expect(factory.connect(stranger).open(1, 500, agent.address, limits)).to.be.revertedWithCustomError(factory, "NotAgentOwner");
    await expect(factory.connect(owner).open(1, 500, agent.address, limits)).to.be.revertedWithCustomError(factory, "AlreadyOpen");
  });
  it("predicts the addresses it opens", async () => {
    const { factory, endowment, mandate } = await loadFixture(setup);
    const [e, m] = await factory.addressesOf(1);
    expect(e).to.equal(await endowment.getAddress()); expect(m).to.equal(await mandate.getAddress());
  });
  it("rejects a rate above 6%", async () => {
    const { factory, registry, owner, agent, limits } = await loadFixture(setup);
    await registry.connect(owner).register("card2");
    await expect(factory.connect(owner).open(2, 601, agent.address, limits)).to.be.revertedWith("rate");
  });
  it("cannot be initialised twice", async () => {
    const { endowment, mandate, registry, USDC, agent } = await loadFixture(setup);
    await expect(mandate.initialize(await registry.getAddress(), 1, await USDC.getAddress(), agent.address, 1, 1, 1, 0)).to.be.reverted;
    await expect(endowment.initialize({ registry: agent.address, agentId: 1, mandate: agent.address, usdc: agent.address, principal: agent.address,
      priceGuard: agent.address, patronMark: agent.address, wrappedNative: agent.address, treasury: agent.address, rateBps: 100, swapRouter: agent.address })).to.be.reverted;
  });
});

describe("Endowment: gifts and acceptance", () => {
  it("takes USDC, WHYPE and native HYPE, and values them", async () => {
    const { endowment, patron } = await loadFixture(setup);
    await endowment.connect(patron).giveUsdc(usdc(1000));
    await endowment.connect(patron).givePrincipal(hype(10));
    await endowment.connect(patron).giveNative({ value: hype(2) });
    expect(await endowment.valuation()).to.equal(ethers.parseUnits("1600", 18));   // 1000 + 12 HYPE x $50
  });
  it("gives one patron mark per patron, from $1, and it cannot move", async () => {
    const { endowment, mark, patron, patron2, stranger } = await loadFixture(setup);
    await endowment.connect(patron).giveUsdc(usdc(0.5));
    expect(await mark.markOf(1, patron.address)).to.equal(0n);
    await endowment.connect(patron).giveUsdc(usdc(5));
    await endowment.connect(patron).giveUsdc(usdc(5));
    const id = await mark.markOf(1, patron.address);
    expect(id).to.equal(1n); expect(await mark.balanceOf(patron.address)).to.equal(1n);
    await endowment.connect(patron2).giveUsdc(usdc(1));
    expect(await mark.markOf(1, patron2.address)).to.equal(2n);
    await expect(mark.connect(patron).transferFrom(patron.address, stranger.address, id)).to.be.revertedWithCustomError(mark, "Soulbound");
  });
  it("only the agent's owner accepts", async () => {
    const { endowment, stranger, owner } = await loadFixture(setup);
    await expect(endowment.connect(stranger).accept()).to.be.revertedWithCustomError(endowment, "NotOwner");
    await endowment.connect(owner).accept();
    await expect(endowment.connect(owner).accept()).to.be.revertedWithCustomError(endowment, "AlreadyAccepted");
  });
  it("lets patrons reclaim after 180 days if never accepted, and not before", async () => {
    const { endowment, patron, USDC, WHYPE } = await loadFixture(setup);
    await endowment.connect(patron).giveUsdc(usdc(300));
    await endowment.connect(patron).givePrincipal(hype(4));
    await expect(endowment.connect(patron).reclaim()).to.be.revertedWithCustomError(endowment, "TooEarly");
    await time.increase(180 * DAY);
    const u0 = await USDC.balanceOf(patron.address), w0 = await WHYPE.balanceOf(patron.address);
    await endowment.connect(patron).reclaim();
    expect(await USDC.balanceOf(patron.address) - u0).to.equal(usdc(300));
    expect(await WHYPE.balanceOf(patron.address) - w0).to.equal(hype(4));
    await expect(endowment.connect(patron).reclaim()).to.be.revertedWithCustomError(endowment, "NothingToReclaim");
  });
  it("makes gifts final once accepted", async () => {
    const { endowment, patron, owner } = await loadFixture(setup);
    await endowment.connect(patron).giveUsdc(usdc(300));
    await endowment.connect(owner).accept();
    await time.increase(200 * DAY);
    await expect(endowment.connect(patron).reclaim()).to.be.revertedWithCustomError(endowment, "AlreadyAccepted");
  });
});

describe("Endowment: the draw", () => {
  it("is not paid before acceptance or before a quarter", async () => {
    const { endowment, owner, patron } = await loadFixture(setup);
    await endowment.connect(patron).giveUsdc(usdc(1000));
    await expect(endowment.draw()).to.be.revertedWithCustomError(endowment, "NotAccepted");
    await endowment.connect(owner).accept();
    await expect(endowment.draw()).to.be.revertedWithCustomError(endowment, "TooEarly");
  });
  it("pays a quarter of the yearly rate on the valuation, minus 1% to the treasury, into the mandate", async () => {
    const { endowment, owner, patron, USDC, mandate, treasury, feed } = await loadFixture(setup);
    await endowment.connect(patron).giveUsdc(usdc(20_000));
    await endowment.connect(patron).givePrincipal(hype(1600));    // $80,000 at $50
    await endowment.connect(owner).accept();
    await time.increase(QUARTER); await feed.set(50n * 10n ** 8n);
    expect(await endowment.previewDraw()).to.equal(usdc(1250));
    await endowment.draw();
    // $100,000 x 5% / 4 = $1,250; fee $12.50
    expect(await USDC.balanceOf(await mandate.getAddress())).to.equal(usdc(1237.5));
    expect(await USDC.balanceOf(treasury.address)).to.equal(usdc(12.5));
    expect(await endowment.valuationCount()).to.equal(1n);
    await expect(endowment.draw()).to.be.revertedWithCustomError(endowment, "TooEarly");
  });
  it("averages the quarterly valuations, so a price jump moves the draw gradually", async () => {
    const { endowment, owner, patron, feed } = await loadFixture(setup);
    await endowment.connect(patron).giveUsdc(usdc(50_000));
    await endowment.connect(patron).givePrincipal(hype(1000));     // $50,000
    await endowment.connect(owner).accept();
    await time.increase(QUARTER); await feed.set(50n * 10n ** 8n); await endowment.draw();
    const v1 = await endowment.valuations(0);
    await time.increase(QUARTER); await feed.set(150n * 10n ** 8n); await endowment.draw();   // HYPE triples
    const v2 = await endowment.valuations(1);
    expect(v2).to.be.greaterThan(v1 * 18n / 10n);
    expect(await endowment.average()).to.equal((v1 + v2) / 2n);
  });
  it("never sells the principal: only USDC leaves, and a short buffer pays what it has", async () => {
    const { endowment, owner, patron, WHYPE, feed, USDC, mandate, treasury } = await loadFixture(setup);
    await endowment.connect(patron).giveUsdc(usdc(100));
    await endowment.connect(patron).givePrincipal(hype(2000));    // $100,000 of HYPE, $100 of USDC
    await endowment.connect(owner).accept();
    await time.increase(QUARTER); await feed.set(50n * 10n ** 8n);
    await expect(endowment.draw()).to.emit(endowment, "Shortfall");
    expect(await WHYPE.balanceOf(await endowment.getAddress())).to.equal(hype(2000));
    expect(await USDC.balanceOf(await mandate.getAddress()) + await USDC.balanceOf(treasury.address)).to.equal(usdc(100));
  });
  it("refuses a stale price instead of using it", async () => {
    const { endowment, owner, patron, feed, guard } = await loadFixture(setup);
    await endowment.connect(patron).giveUsdc(usdc(1000));
    await endowment.connect(patron).givePrincipal(hype(10));
    await endowment.connect(owner).accept();
    await time.increase(QUARTER);   // the feed is now 90 days old
    await expect(endowment.draw()).to.be.revertedWithCustomError(guard, "StalePrice");
    await feed.set(0);
    await expect(endowment.draw()).to.be.revertedWithCustomError(guard, "BadPrice");
  });
});

describe("MandateAccount", () => {
  async function funded() {
    const s = await loadFixture(setup);
    await s.USDC.mint(await s.mandate.getAddress(), usdc(5000));
    return s;
  }
  it("lets only the agent key pay, inside the per-payment cap", async () => {
    const { mandate, agent, stranger, provider, USDC } = await funded();
    await expect(mandate.connect(stranger).pay(provider.address, usdc(10), ethers.ZeroHash)).to.be.revertedWithCustomError(mandate, "NotAgent");
    await mandate.connect(agent).pay(provider.address, usdc(40), ethers.encodeBytes32String("inference"));
    expect(await USDC.balanceOf(provider.address)).to.equal(usdc(40));
    await expect(mandate.connect(agent).pay(provider.address, usdc(101), ethers.ZeroHash)).to.be.revertedWithCustomError(mandate, "OverPerPayment");
  });
  it("enforces the daily and monthly caps, and resets them with time", async () => {
    const { mandate, agent, provider, owner } = await funded();
    const pay = (n) => mandate.connect(agent).pay(provider.address, usdc(n), ethers.ZeroHash);
    await mandate.connect(owner).setLimits(usdc(100), usdc(250), usdc(500), 0);
    // start one hour into a fresh 30-day window, so every step below stays inside it
    const now = await time.latest(), W = 30 * DAY;
    await time.increaseTo(Math.floor(now / W) * W + W + 3600);
    await pay(100); await pay(100);
    await expect(pay(100)).to.be.revertedWithCustomError(mandate, "OverDay");
    const [today, month] = await mandate.headroom();
    expect(today).to.equal(usdc(50)); expect(month).to.equal(usdc(300));
    await time.increase(DAY); await pay(100); await pay(100);                       // 400 this window
    await time.increase(DAY); await pay(100);                                       // 500, the monthly cap
    await expect(pay(1)).to.be.revertedWithCustomError(mandate, "OverMonth");
    await time.increase(W);                                                         // a new window
    await mandate.connect(agent).pay(provider.address, usdc(100), ethers.ZeroHash);
  });
  it("holds payments above the threshold for the owner, who approves or rejects", async () => {
    const { mandate, agent, provider, owner, USDC } = await funded();
    await expect(mandate.connect(agent).pay(provider.address, usdc(80), ethers.ZeroHash)).to.emit(mandate, "Requested");
    expect(await USDC.balanceOf(provider.address)).to.equal(0n);
    await expect(mandate.connect(agent).approve(0)).to.be.revertedWithCustomError(mandate, "NotOwner");
    await mandate.connect(owner).approve(0);
    expect(await USDC.balanceOf(provider.address)).to.equal(usdc(80));
    await expect(mandate.connect(owner).approve(0)).to.be.revertedWithCustomError(mandate, "BadRequest");
    await mandate.connect(agent).pay(provider.address, usdc(60), ethers.ZeroHash);
    await mandate.connect(owner).reject(1);
    await expect(mandate.connect(owner).approve(1)).to.be.revertedWithCustomError(mandate, "BadRequest");
  });
  it("supports an allowlist and a pause", async () => {
    const { mandate, agent, provider, stranger, owner } = await funded();
    await mandate.connect(owner).setAllowlistOn(true);
    await mandate.connect(owner).setAllowed(provider.address, true);
    await expect(mandate.connect(agent).pay(stranger.address, usdc(10), ethers.ZeroHash)).to.be.revertedWithCustomError(mandate, "NotAllowed");
    await mandate.connect(agent).pay(provider.address, usdc(10), ethers.ZeroHash);
    await mandate.connect(owner).setPaused(true);
    await expect(mandate.connect(agent).pay(provider.address, usdc(10), ethers.ZeroHash)).to.be.revertedWithCustomError(mandate, "IsPaused");
  });
  it("follows the registry: whoever holds the agent controls the mandate", async () => {
    const { mandate, registry, owner, stranger, agent } = await funded();
    await registry.connect(owner).transferFrom(owner.address, stranger.address, 1);
    await expect(mandate.connect(owner).setPaused(true)).to.be.revertedWithCustomError(mandate, "NotOwner");
    await mandate.connect(stranger).setAgentKey(stranger.address);
    await expect(mandate.connect(agent).pay(stranger.address, usdc(1), ethers.ZeroHash)).to.be.revertedWithCustomError(mandate, "NotAgent");
  });
  it("lets the owner withdraw, and no one else", async () => {
    const { mandate, owner, stranger, USDC } = await funded();
    await expect(mandate.connect(stranger).withdraw(stranger.address, 1)).to.be.revertedWithCustomError(mandate, "NotOwner");
    await mandate.connect(owner).withdraw(owner.address, usdc(5000));
    expect(await USDC.balanceOf(owner.address)).to.equal(usdc(5000));
  });
});

describe("End to end", () => {
  it("patron gives, owner accepts, a quarter passes, the draw lands in the mandate and the agent pays a provider", async () => {
    const { endowment, owner, patron, agent, provider, feed, mandate, USDC } = await loadFixture(setup);
    await endowment.connect(patron).giveNative({ value: hype(800) });   // $40,000 of HYPE
    await endowment.connect(patron).giveUsdc(usdc(10_000));
    await endowment.connect(owner).accept();
    await time.increase(QUARTER); await feed.set(50n * 10n ** 8n);
    await endowment.draw();   // $50,000 x 5% / 4 = $625, $618.75 after the fee
    expect(await USDC.balanceOf(await mandate.getAddress())).to.equal(usdc(618.75));
    await mandate.connect(agent).pay(provider.address, usdc(45), ethers.encodeBytes32String("x402:gpu-hour"));
    expect(await USDC.balanceOf(provider.address)).to.equal(usdc(45));
  });
});

describe("Selling principal for the draw", () => {
  // 100 HYPE at $50 and 10 USDC: a draw of about 5% / 4 of $5,010 = $62.6, so ~$52.6 short
  async function convertFixture() {
    const f = await setup();
    await f.endowment.connect(f.patron).givePrincipal(hype(100));
    await f.endowment.connect(f.patron).giveUsdc(usdc(10));
    await f.endowment.connect(f.owner).accept();
    return f;
  }
  const call = (f, amt, out, to) => f.router.interface.encodeFunctionData("swap", [f.WHYPE.target, amt, f.USDC.target, out, to]);

  it("sells just enough HYPE in the week before the draw, then the draw is paid in full", async () => {
    const f = await loadFixture(convertFixture);
    const amt = hype(1.1);                                          // $55
    await expect(f.endowment.convert(amt, call(f, amt, usdc(54.5), f.endowment.target))).to.be.revertedWithCustomError(f.endowment, "TooEarly");
    await time.increase(QUARTER - 6 * DAY);
    await f.feed.set(50n * 10n ** 8n);
    const owed = await f.endowment.previewDraw();
    await expect(f.endowment.connect(f.stranger).convert(amt, call(f, amt, usdc(54.5), f.endowment.target))).to.emit(f.endowment, "Converted");
    expect(await f.USDC.balanceOf(f.endowment.target)).to.be.gte(owed);
    await time.increase(6 * DAY); await f.feed.set(50n * 10n ** 8n);
    await expect(f.endowment.draw()).to.not.emit(f.endowment, "Shortfall");
  });
  it("refuses a sale it does not need, one too large, and one at a bad price", async () => {
    const f = await loadFixture(convertFixture);
    await time.increase(QUARTER - 3 * DAY); await f.feed.set(50n * 10n ** 8n);
    await expect(f.endowment.convert(hype(5), call(f, hype(5), usdc(250), f.endowment.target))).to.be.revertedWithCustomError(f.endowment, "TooMuch");
    await expect(f.endowment.convert(hype(1), call(f, hype(1), usdc(40), f.endowment.target))).to.be.revertedWithCustomError(f.endowment, "BadSwap");
    await expect(f.endowment.convert(hype(1), call(f, hype(1), usdc(50), f.stranger.address))).to.be.revertedWithCustomError(f.endowment, "BadSwap");
    await f.endowment.connect(f.patron).giveUsdc(usdc(100));
    await expect(f.endowment.convert(hype(1), call(f, hype(1), usdc(50), f.endowment.target))).to.be.revertedWithCustomError(f.endowment, "NotNeeded");
  });
  it("cannot let the router take more than the amount named", async () => {
    const f = await loadFixture(convertFixture);
    await time.increase(QUARTER - 3 * DAY); await f.feed.set(50n * 10n ** 8n);
    await expect(f.endowment.convert(hype(1), call(f, hype(2), usdc(100), f.endowment.target))).to.be.reverted;
  });
});

describe("PushFeed", () => {
  async function feedFixture() {
    const [admin, keeper, stranger] = await ethers.getSigners();
    const f = await (await ethers.getContractFactory("PushFeed")).deploy(admin.address, keeper.address, 8, "HYPE / USD", 2000, 0);
    return { f, admin, keeper, stranger };
  }
  it("can start with a price set at deployment", async () => {
    const [admin, keeper] = await ethers.getSigners();
    const f = await (await ethers.getContractFactory("PushFeed")).deploy(admin.address, keeper.address, 8, "HYPE / USD", 2000, 50e8);
    await f.connect(keeper).post(54e8);
    expect((await f.latestRoundData())[1]).to.equal(54n * 10n ** 8n);
  });
  it("takes the first price from the owner only, then small moves from the keeper", async () => {
    const { f, admin, keeper, stranger } = await loadFixture(feedFixture);
    await expect(f.connect(keeper).post(50e8)).to.be.revertedWithCustomError(f, "MoveTooLarge");
    await f.connect(admin).post(50e8);
    await f.connect(keeper).post(55e8);                                         // +10%
    await expect(f.connect(keeper).post(70e8)).to.be.revertedWithCustomError(f, "MoveTooLarge");   // +27%
    await expect(f.connect(stranger).post(55e8)).to.be.revertedWithCustomError(f, "NotUpdater");
    await expect(f.connect(keeper).post(0)).to.be.revertedWithCustomError(f, "BadAnswer");
    await f.connect(admin).post(70e8);                                          // the owner can make a large move
    const [round, answer] = await f.latestRoundData();
    expect(round).to.equal(3n); expect(answer).to.equal(70n * 10n ** 8n);
  });
  it("works behind PriceGuard, which rejects it once stale", async () => {
    const { f, admin } = await loadFixture(feedFixture);
    const guard = await (await ethers.getContractFactory("PriceGuard")).deploy(admin.address, []);
    const asset = ethers.Wallet.createRandom().address;
    await guard.setFeed(asset, await f.getAddress(), 900, false);
    await f.connect(admin).post(6620000000n);
    expect(await guard.price(asset)).to.equal(ethers.parseUnits("66.2", 18));
    await time.increase(901);
    await expect(guard.price(asset)).to.be.revertedWithCustomError(guard, "StalePrice");
  });
});
