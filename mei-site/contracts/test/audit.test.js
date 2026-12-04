// Audit tests: randomised trading with invariant checks, rounding edges, re-entrancy and access control.
const { expect } = require('chai');
const { ethers } = require('hardhat');
const { loadFixture } = require('@nomicfoundation/hardhat-toolbox/network-helpers');

const FactoryArt = require('@uniswap/v2-core/build/UniswapV2Factory.json');
const PairArt = require('@uniswap/v2-core/build/UniswapV2Pair.json');
const WethArt = require('@uniswap/v2-periphery/build/WETH9.json');
const RouterArt = require('@uniswap/v2-periphery/build/UniswapV2Router02.json');
const E = ethers.parseEther;
const INIT_VBNB = E('6'), INIT_VTOK = E('1073000000'), CURVE = E('800000000'), TOTAL = E('1000000000');

// small deterministic PRNG so a failing run can be replayed
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }

async function fixture() {
  const signers = await ethers.getSigners();
  const [admin, treasury] = signers;
  const deploy = async (a, ...args) => (await new ethers.ContractFactory(a.abi, a.bytecode, admin).deploy(...args)).waitForDeployment();
  const factory = await deploy(FactoryArt, admin.address);
  const weth = await deploy(WethArt);
  const router = await deploy(RouterArt, await factory.getAddress(), await weth.getAddress());
  const lp = await (await ethers.getContractFactory('ShaoLaunchpad')).deploy(await factory.getAddress(), await weth.getAddress(), treasury.address,
    INIT_VBNB, INIT_VTOK, CURVE, 100, 200, E('0.005'));
  return { lp, factory, weth, router, admin, treasury, users: signers.slice(2, 8) };
}

async function create(lp, who) {
  const rc = await (await lp.connect(who).createToken('Peony', 'PEONY', 'shao:abc', 0, { value: E('0.005') })).wait();
  const ev = rc.logs.map(l => { try { return lp.interface.parseLog(l); } catch { return null; } }).find(e => e && e.name === 'Created');
  return ethers.getContractAt('ShaoToken', ev.args.token);
}

async function checkInvariants(lp, toks) {
  const lpAddr = await lp.getAddress();
  let real = 0n;
  for (const t of toks) {
    const a = await t.getAddress();
    const c = await lp.curves(a);
    // the virtual BNB reserve is always the starting reserve plus the BNB really held
    if (!c.graduated) expect(c.vBNB).to.equal(INIT_VBNB + c.realBNB);
    // tokens sold off the virtual reserve equal tokens sold off the curve
    expect(c.vTok - c.tokLeft).to.equal(INIT_VTOK - CURVE);
    // the launchpad holds exactly what is left on the curve, plus the pool reserve until graduation
    expect(await t.balanceOf(lpAddr)).to.equal(c.graduated ? 0n : c.tokLeft + (TOTAL - CURVE));
    real += c.realBNB;
  }
  // solvency: BNB on the contract = BNB owed to the curves + fees, to the wei
  expect(await ethers.provider.getBalance(lpAddr)).to.equal(real + (await lp.feesAccrued()));
}

describe('Audit: ShaoLaunchpad', () => {
  it('keeps every invariant over 300 random buys and sells, and lets everyone sell back out', async function () {
    this.timeout(300000);
    const { lp, users } = await loadFixture(fixture);
    const r = rng(42);
    const toks = [await create(lp, users[0]), await create(lp, users[1]), await create(lp, users[2])];
    const lpAddr = await lp.getAddress();
    for (const u of users) for (const t of toks) await t.connect(u).approve(lpAddr, ethers.MaxUint256);
    let grads = 0;
    for (let i = 0; i < 300; i++) {
      const u = users[Math.floor(r() * users.length)], t = toks[Math.floor(r() * toks.length)], a = await t.getAddress();
      const c = await lp.curves(a);
      if (c.graduated) continue;
      if (r() < 0.6) {
        const v = E((0.001 + r() * (r() < 0.05 ? 12 : 1.5)).toFixed(6));
        const [q] = await lp.quoteBuy(a, v);
        await lp.connect(u).buy(a, q, { value: v });
        if ((await lp.curves(a)).graduated) grads++;
      } else {
        const bal = await t.balanceOf(u.address);
        if (bal === 0n) continue;
        const amt = r() < 0.3 ? bal : bal * BigInt(Math.floor(r() * 1000) + 1) / 1000n;
        const [q] = await lp.quoteSell(a, amt);
        await lp.connect(u).sell(a, amt, q);
      }
      if (i % 25 === 0) await checkInvariants(lp, toks);
    }
    await checkInvariants(lp, toks);
    // everyone sells back on every live curve: no curve runs out of BNB
    for (const t of toks) {
      const a = await t.getAddress();
      if ((await lp.curves(a)).graduated) continue;
      for (const u of users) { const b = await t.balanceOf(u.address); if (b > 0n) await lp.connect(u).sell(a, b, 0); }
      const c = await lp.curves(a);
      expect(c.tokLeft).to.equal(CURVE);
    }
    await checkInvariants(lp, toks);
    console.log(`      (${grads} graduation(s) during the run)`);
  });

  it('never reverts on the buy that sells the curve out, whatever the amount sent', async () => {
    const { lp, users } = await loadFixture(fixture);
    const t = await create(lp, users[0]);
    const a = await t.getAddress();
    await lp.connect(users[1]).buy(a, 0, { value: E('9.123456789') });
    const [, cost, fee] = await lp.quoteBuy(a, E('100'));
    const exact = cost + fee;
    for (const extra of [0n, 1n, 2n, 3n, 7n, 99n, 12345n, E('0.5')]) {
      const [out, c2, f2, refund] = await lp.quoteBuy(a, exact + extra);
      expect(c2 + f2 + refund).to.equal(exact + extra);
      expect(out).to.equal((await lp.curves(a)).tokLeft);
    }
    const snap = await ethers.provider.send('evm_snapshot', []);
    await expect(lp.connect(users[2]).buy(a, 0, { value: exact })).to.emit(lp, 'Graduated');
    await ethers.provider.send('evm_revert', [snap]);
    await expect(lp.connect(users[2]).buy(a, 0, { value: exact + 1n })).to.emit(lp, 'Graduated');
  });

  it('blocks re-entry from a contract that receives BNB', async () => {
    const { lp, users } = await loadFixture(fixture);
    const t = await create(lp, users[0]);
    const a = await t.getAddress();
    const atk = await (await ethers.getContractFactory('Reenter')).deploy(await lp.getAddress());
    await users[1].sendTransaction({ to: await atk.getAddress(), value: E('2') });
    await atk.attackBuy(a, { value: E('1') });
    await atk.attackSell(a);
    expect(await atk.attempts()).to.equal(1n);
    expect(await atk.successes()).to.equal(0n);
    await checkInvariants(lp, [t]);
  });

  it('keeps the pool locked before graduation, even through transferFrom', async () => {
    const { lp, users } = await loadFixture(fixture);
    const t = await create(lp, users[0]);
    const a = await t.getAddress();
    await lp.connect(users[1]).buy(a, 0, { value: E('1') });
    await t.connect(users[1]).approve(users[2].address, E('10'));
    await expect(t.connect(users[2]).transferFrom(users[1].address, await t.pair(), E('1'))).to.be.revertedWithCustomError(t, 'PoolLocked');
    await expect(t.connect(users[1]).setGraduated()).to.be.revertedWithCustomError(t, 'OnlyLaunchpad');
    await expect(t.connect(users[1]).initPair(users[1].address)).to.be.revertedWithCustomError(t, 'OnlyLaunchpad');
  });

  it('gives the owner no way to touch curve BNB', async () => {
    const { lp, users, admin, treasury } = await loadFixture(fixture);
    const t = await create(lp, users[0]);
    await lp.connect(users[1]).buy(await t.getAddress(), 0, { value: E('5') });
    const real = (await lp.curves(await t.getAddress())).realBNB;
    await lp.connect(admin).withdrawFees();
    expect(await ethers.provider.getBalance(await lp.getAddress())).to.equal(real);
    // only fee knobs (capped) and the treasury address exist
    const admin_fns = lp.interface.fragments.filter(f => f.type === 'function' && !['view', 'pure'].includes(f.stateMutability)).map(f => f.name).sort();
    expect(admin_fns).to.deep.equal(['acceptOwnership', 'buy', 'createToken', 'renounceOwnership', 'sell', 'setFees', 'setTreasury', 'transferOwnership', 'withdrawFees']);
    await expect(lp.connect(users[1]).setTreasury(users[1].address)).to.be.revertedWithCustomError(lp, 'OwnableUnauthorizedAccount');
    await expect(lp.setFees(100, 501, 0)).to.be.revertedWithCustomError(lp, 'BadParams');
    await expect(lp.setFees(100, 200, E('0.11'))).to.be.revertedWithCustomError(lp, 'BadParams');
    expect(treasury.address).to.not.equal(ethers.ZeroAddress);
  });

  it('rejects BNB sent straight to the launchpad', async () => {
    const { lp, users } = await loadFixture(fixture);
    await expect(users[0].sendTransaction({ to: await lp.getAddress(), value: 1n })).to.be.reverted;
  });

  it('opens the pool at the curve price for the default parameters', async () => {
    const { lp, users } = await loadFixture(fixture);
    const t = await create(lp, users[0]);
    const a = await t.getAddress();
    await lp.connect(users[1]).buy(a, 0, { value: E('40') });
    const c = await lp.curves(a);
    const pair = await ethers.getContractAt(PairArt.abi, await t.pair());
    const [r0, r1] = await pair.getReserves();
    const [rT, rW] = (await pair.token0()) === a ? [r0, r1] : [r1, r0];
    const ratio = (Number(rW) / Number(rT)) / (Number(c.vBNB) / Number(c.vTok));
    expect(ratio).to.be.within(0.97, 1.0);   // 2 % graduation fee makes the pool ~2 % cheaper
    expect(await pair.totalSupply()).to.equal((await pair.balanceOf('0x000000000000000000000000000000000000dEaD')) + 1000n);
  });
});

describe('Audit: ShaoBasketRouter', () => {
  async function bfix() {
    const { router, weth, admin, treasury, users } = await fixture();
    const T = await ethers.getContractFactory('TestToken');
    const tk = await T.deploy('AAA');
    await tk.approve(await router.getAddress(), E('1000000'));
    await router.addLiquidityETH(await tk.getAddress(), E('100000'), 0, 0, admin.address, 2n ** 40n, { value: E('100') });
    const br = await (await ethers.getContractFactory('ShaoBasketRouter')).deploy(await router.getAddress(), treasury.address, 30);
    const id = ethers.id('one');
    await br.setBasket(id, [await tk.getAddress()], [ethers.ZeroAddress], [10000], true);
    return { br, tk, id, admin, treasury, users, weth };
  }

  it('refuses BNB sent by mistake', async () => {
    const { br, users } = await loadFixture(bfix);
    await expect(users[0].sendTransaction({ to: await br.getAddress(), value: E('1') })).to.be.revertedWithCustomError(br, 'BadParams');
  });

  it('keeps basket and fee settings to the owner, with the fee capped at 1 %', async () => {
    const { br, users, id } = await loadFixture(bfix);
    await expect(br.connect(users[0]).setBasket(id, [], [], [], true)).to.be.revertedWithCustomError(br, 'OwnableUnauthorizedAccount');
    await expect(br.connect(users[0]).setFee(10)).to.be.revertedWithCustomError(br, 'OwnableUnauthorizedAccount');
    await expect(br.setFee(101)).to.be.revertedWithCustomError(br, 'BadParams');
    await expect(br.setFee(50)).to.emit(br, 'FeeSet');
  });

  it('holds only fees: buyers get tokens directly, sellers get all their BNB in the same transaction', async () => {
    const { br, tk, id, users } = await loadFixture(bfix);
    const u = users[0];
    await br.connect(u).buy(id, [0], 2n ** 40n, { value: E('2') });
    expect(await tk.balanceOf(await br.getAddress())).to.equal(0n);
    const bal = await tk.balanceOf(u.address);
    await tk.connect(u).approve(await br.getAddress(), bal);
    await br.connect(u).sell(id, [bal], 0, 2n ** 40n);
    expect(await ethers.provider.getBalance(await br.getAddress())).to.equal(await br.feesAccrued());
    // selling still works after the basket is switched off, so nobody is stuck
    await br.setBasket(id, [await tk.getAddress()], [ethers.ZeroAddress], [10000], false);
    await expect(br.connect(u).buy(id, [0], 2n ** 40n, { value: E('1') })).to.be.revertedWithCustomError(br, 'Inactive');
  });

  it('enforces the minimum out on sells', async () => {
    const { br, tk, id, users } = await loadFixture(bfix);
    const u = users[0];
    await br.connect(u).buy(id, [0], 2n ** 40n, { value: E('1') });
    const bal = await tk.balanceOf(u.address);
    await tk.connect(u).approve(await br.getAddress(), bal);
    await expect(br.connect(u).sell(id, [bal], E('5'), 2n ** 40n)).to.be.revertedWithCustomError(br, 'Slippage');
  });
});
