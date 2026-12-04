const { expect } = require('chai');
const { ethers } = require('hardhat');
const { loadFixture } = require('@nomicfoundation/hardhat-toolbox/network-helpers');

const art = p => require(p);
const FactoryArt = art('@uniswap/v2-core/build/UniswapV2Factory.json');
const PairArt = art('@uniswap/v2-core/build/UniswapV2Pair.json');
const WethArt = art('@uniswap/v2-periphery/build/WETH9.json');
const RouterArt = art('@uniswap/v2-periphery/build/UniswapV2Router02.json');
const E = ethers.parseEther;

async function dex() {
  const [admin] = await ethers.getSigners();
  const deploy = async (a, ...args) => (await new ethers.ContractFactory(a.abi, a.bytecode, admin).deploy(...args)).waitForDeployment();
  const factory = await deploy(FactoryArt, admin.address);
  const weth = await deploy(WethArt);
  const router = await deploy(RouterArt, await factory.getAddress(), await weth.getAddress());
  return { factory, weth, router };
}

async function fixture() {
  const [admin, alice, bob, treasury, eve] = await ethers.getSigners();
  const { factory, weth, router } = await dex();
  const LP = await ethers.getContractFactory('ShaoLaunchpad');
  const lp = await LP.deploy(await factory.getAddress(), await weth.getAddress(), treasury.address,
    E('6'), E('1073000000'), E('800000000'), 100, 200, E('0.005'));
  return { lp, factory, weth, router, admin, alice, bob, treasury, eve };
}

async function create(lp, who, value = E('0.005'), min = 0n) {
  const tx = await lp.connect(who).createToken('Peony', 'PEONY', 'shao:abc', min, { value });
  const rc = await tx.wait();
  const ev = rc.logs.map(l => { try { return lp.interface.parseLog(l); } catch { return null; } }).find(e => e && e.name === 'Created');
  return ethers.getContractAt('ShaoToken', ev.args.token);
}

describe('ShaoLaunchpad', () => {
  it('creates a token with a pool and the full supply on the launchpad', async () => {
    const { lp, factory, weth, alice } = await loadFixture(fixture);
    const tk = await create(lp, alice);
    expect(await tk.totalSupply()).to.equal(E('1000000000'));
    expect(await tk.balanceOf(await lp.getAddress())).to.equal(E('1000000000'));
    expect(await tk.pair()).to.equal(await factory.getPair(await tk.getAddress(), await weth.getAddress()));
    expect(await lp.tokenCount()).to.equal(1n);
    expect(await lp.feesAccrued()).to.equal(E('0.005'));
  });

  it('rejects bad names and a missing creation fee', async () => {
    const { lp, alice } = await loadFixture(fixture);
    await expect(lp.connect(alice).createToken('', 'X', '', 0, { value: E('0.005') })).to.be.revertedWithCustomError(lp, 'BadParams');
    await expect(lp.connect(alice).createToken('A', 'X', '', 0, { value: E('0.001') })).to.be.revertedWithCustomError(lp, 'BadParams');
  });

  it('lets the creator buy in the same transaction', async () => {
    const { lp, alice } = await loadFixture(fixture);
    const tk = await create(lp, alice, E('1.005'));
    const bal = await tk.balanceOf(alice.address);
    // 0.99 BNB in after the 1 % fee: 1073e6 * 0.99 / 6.99
    expect(bal).to.be.closeTo(E('151969957'), E('1'));
  });

  it('buys and sells along the curve, keeping the fee', async () => {
    const { lp, alice, bob } = await loadFixture(fixture);
    const tk = await create(lp, alice);
    const a = await tk.getAddress();
    const [q] = await lp.quoteBuy(a, E('2'));
    await lp.connect(bob).buy(a, q, { value: E('2') });
    expect(await tk.balanceOf(bob.address)).to.equal(q);

    await expect(lp.connect(bob).buy(a, q, { value: E('2') })).to.be.revertedWithCustomError(lp, 'Slippage');

    const half = q / 2n;
    await tk.connect(bob).approve(await lp.getAddress(), half);
    const [out] = await lp.quoteSell(a, half);
    const before = await ethers.provider.getBalance(bob.address);
    const rc = await (await lp.connect(bob).sell(a, half, out)).wait();
    const after = await ethers.provider.getBalance(bob.address);
    expect(after - before + rc.gasUsed * rc.gasPrice).to.equal(out);

    const c = await lp.curves(a);
    expect(c.realBNB).to.equal(c.vBNB - E('6'));
    // the launchpad always holds enough BNB for its curves plus fees
    expect(await ethers.provider.getBalance(await lp.getAddress())).to.equal(c.realBNB + (await lp.feesAccrued()));
  });

  it('sells everything back without running out of BNB', async () => {
    const { lp, alice, bob } = await loadFixture(fixture);
    const tk = await create(lp, alice);
    const a = await tk.getAddress();
    for (const [who, v] of [[alice, '1.3'], [bob, '3.7'], [alice, '0.25']]) await lp.connect(who).buy(a, 0, { value: E(v) });
    for (const who of [bob, alice]) {
      const amt = await tk.balanceOf(who.address);
      await tk.connect(who).approve(await lp.getAddress(), amt);
      await lp.connect(who).sell(a, amt, 0);
    }
    const c = await lp.curves(a);
    expect(c.tokLeft).to.equal(E('800000000'));
    expect(await ethers.provider.getBalance(await lp.getAddress())).to.equal(c.realBNB + (await lp.feesAccrued()));
  });

  it('blocks seeding the pool before graduation', async () => {
    const { lp, alice } = await loadFixture(fixture);
    const tk = await create(lp, alice, E('1.005'));
    await expect(tk.connect(alice).transfer(await tk.pair(), 1n)).to.be.revertedWithCustomError(tk, 'PoolLocked');
  });

  it('graduates into a PancakeSwap pool, refunds the excess and burns the LP', async () => {
    const { lp, alice, bob, weth, router, treasury } = await loadFixture(fixture);
    const tk = await create(lp, alice);
    const a = await tk.getAddress();
    const [out, cost, fee, refund] = await lp.quoteBuy(a, E('30'));
    expect(out).to.equal(E('800000000'));
    expect(refund).to.be.gt(0n);

    await expect(lp.connect(bob).buy(a, 0, { value: E('30') })).to.emit(lp, 'Graduated');
    expect(await tk.graduated()).to.equal(true);
    const c = await lp.curves(a);
    expect(c.graduated).to.equal(true);

    const pair = await ethers.getContractAt(PairArt.abi, await tk.pair());
    const DEAD = '0x000000000000000000000000000000000000dEaD';
    expect(await pair.balanceOf(DEAD)).to.be.gt(0n);
    expect(await tk.balanceOf(await pair.getAddress())).to.equal(E('200000000'));
    // 2 % graduation fee kept, the rest is pool liquidity
    const raised = cost;
    expect(await weth.balanceOf(await pair.getAddress())).to.equal(raised - raised * 200n / 10000n);

    // trading moves to the pool; the curve is closed
    await expect(lp.connect(bob).buy(a, 0, { value: E('1') })).to.be.revertedWithCustomError(lp, 'AlreadyGraduated');
    await tk.connect(bob).approve(await router.getAddress(), E('1000'));
    await router.connect(bob).swapExactTokensForETH(E('1000'), 0, [a, await weth.getAddress()], bob.address, 2n ** 40n);

    // pool price is close to the curve's last price
    const [r0, r1] = await pair.getReserves();
    const t0 = await pair.token0();
    const [rT, rW] = t0 === a ? [r0, r1] : [r1, r0];
    const poolPrice = Number(rW) / Number(rT), curvePrice = Number(c.vBNB) / Number(c.vTok);
    expect(Math.abs(poolPrice / curvePrice - 1)).to.be.lt(0.05);

    // fees go to the treasury
    const tb = await ethers.provider.getBalance(treasury.address);
    const acc = await lp.feesAccrued();
    await lp.connect(bob).withdrawFees();
    expect(await ethers.provider.getBalance(treasury.address) - tb).to.equal(acc);
    expect(await ethers.provider.getBalance(await lp.getAddress())).to.equal(0n);
  });

  it('still graduates when someone donated WBNB to the empty pair', async () => {
    const { lp, alice, bob, eve, weth } = await loadFixture(fixture);
    const tk = await create(lp, alice);
    const pair = await ethers.getContractAt(PairArt.abi, await tk.pair());
    await weth.connect(eve).deposit({ value: E('5') });
    await weth.connect(eve).transfer(await pair.getAddress(), E('5'));
    await pair.connect(eve).sync();
    await expect(lp.connect(bob).buy(await tk.getAddress(), 0, { value: E('30') })).to.emit(lp, 'Graduated');
  });

  it('caps fees and keeps admin to the owner', async () => {
    const { lp, alice } = await loadFixture(fixture);
    await expect(lp.setFees(201, 0, 0)).to.be.revertedWithCustomError(lp, 'BadParams');
    await expect(lp.connect(alice).setFees(0, 0, 0)).to.be.revertedWithCustomError(lp, 'OwnableUnauthorizedAccount');
    await lp.setFees(50, 100, 0);
    expect(await lp.tradeFeeBps()).to.equal(50n);
  });
});

describe('ShaoBasketRouter', () => {
  async function basketFixture() {
    const [admin, alice, treasury] = await ethers.getSigners();
    const { factory, weth, router } = await dex();
    const T = await ethers.getContractFactory('TestToken');
    const toks = [];
    for (const s of ['AAA', 'BBB', 'CCC']) {
      const t = await T.deploy(s);
      await t.approve(await router.getAddress(), E('1000000'));
      await router.addLiquidityETH(await t.getAddress(), E('100000'), 0, 0, admin.address, 2n ** 40n, { value: E('100') });
      toks.push(t);
    }
    const R = await ethers.getContractFactory('ShaoBasketRouter');
    const br = await R.deploy(await router.getAddress(), treasury.address, 30);
    const id = ethers.id('cnai');
    const addrs = await Promise.all(toks.map(t => t.getAddress()));
    await br.setBasket(id, addrs, addrs.map(() => ethers.ZeroAddress), [5000, 3000, 2000], true);
    return { br, toks, id, alice, treasury };
  }

  it('buys every token by weight in one transaction and sells them back', async () => {
    const { br, toks, id, alice } = await loadFixture(basketFixture);
    const outs = await br.quoteBuy(id, E('1'));
    const mins = outs.map(o => o * 99n / 100n);
    await br.connect(alice).buy(id, mins, 2n ** 40n, { value: E('1') });
    const bals = await Promise.all(toks.map(t => t.balanceOf(alice.address)));
    bals.forEach((b, i) => expect(b).to.equal(outs[i]));
    expect(bals[0]).to.be.gt(bals[1]);
    expect(bals[1]).to.be.gt(bals[2]);

    for (const t of toks) await t.connect(alice).approve(await br.getAddress(), E('1000000'));
    const before = await ethers.provider.getBalance(alice.address);
    const rc = await (await br.connect(alice).sell(id, bals, E('0.9'), 2n ** 40n)).wait();
    const got = await ethers.provider.getBalance(alice.address) - before + rc.gasUsed * rc.gasPrice;
    expect(got).to.be.gt(E('0.98'));
  });

  it('rejects baskets whose weights do not add up and inactive baskets', async () => {
    const { br, toks, alice } = await loadFixture(basketFixture);
    const a = await toks[0].getAddress();
    await expect(br.setBasket(ethers.id('x'), [a], [ethers.ZeroAddress], [9000], true)).to.be.revertedWithCustomError(br, 'BadParams');
    await expect(br.connect(alice).buy(ethers.id('none'), [], 2n ** 40n, { value: 1 })).to.be.revertedWithCustomError(br, 'Inactive');
  });
});
