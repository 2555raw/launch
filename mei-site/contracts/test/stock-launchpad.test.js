// ShaoStockLaunchpad against a local Uniswap V3 deployment (PancakeSwap V3 is a fork with the same
// position manager and router interfaces; the 1% tier uses tick spacing 200 on both).
const { expect } = require('chai');
const { ethers } = require('hardhat');
const E = ethers.parseEther;
const art = p => require(p);
const Q96 = 2n ** 96n;

async function deployArt(a, signer, ...args) {
  const c = await new ethers.ContractFactory(a.abi, a.bytecode, signer).deploy(...args);
  return c.waitForDeployment();
}

// price (stock per token) of a tick, as a float, for messages only
const px = t => Math.pow(1.0001, Number(t));

describe('ShaoStockLaunchpad (V3, stock-paired)', function () {
  this.timeout(120000);
  let me, creator, buyer, treasury, other, weth, factory, npm, router, stock, lp;
  const START_TICK = -170000; // ~4.1e-8 stock per token

  beforeEach(async () => {
    [me, creator, buyer, treasury, other] = await ethers.getSigners();
    weth = await deployArt(art('@uniswap/v2-periphery/build/WETH9.json'), me);
    factory = await deployArt(art('@uniswap/v3-core/artifacts/contracts/UniswapV3Factory.sol/UniswapV3Factory.json'), me);
    npm = await deployArt(art('@uniswap/v3-periphery/artifacts/contracts/NonfungiblePositionManager.sol/NonfungiblePositionManager.json'), me,
      await factory.getAddress(), await weth.getAddress(), me.address);
    router = await deployArt(art('@uniswap/v3-periphery/artifacts/contracts/SwapRouter.sol/SwapRouter.json'), me,
      await factory.getAddress(), await weth.getAddress());
    stock = await (await ethers.getContractFactory('TestToken')).deploy('BABAB');
    lp = await (await ethers.getContractFactory('ShaoStockLaunchpad')).deploy(await npm.getAddress(), await router.getAddress(), treasury.address, E('0.005'));
    await lp.setStock(await stock.getAddress(), true, START_TICK);

    // WBNB/STOCK pool (0.3%, full range) so an initial buy can route BNB -> stock -> token
    const [a, b] = [await weth.getAddress(), await stock.getAddress()].sort((x, y) => (BigInt(x) < BigInt(y) ? -1 : 1));
    await npm.createAndInitializePoolIfNecessary(a, b, 3000, Q96);
    await stock.approve(await npm.getAddress(), E('100000'));
    await npm.mint({ token0: a, token1: b, fee: 3000, tickLower: -887220, tickUpper: 887220, amount0Desired: E('10'), amount1Desired: E('10'),
      amount0Min: 0, amount1Min: 0, recipient: me.address, deadline: 2n ** 40n }, { value: E('10') });
    // hand the buyer some stock tokens
    await stock.transfer(buyer.address, E('10000'));
    await stock.transfer(other.address, E('10000'));
  });

  const pool = async l => new ethers.Contract(l.pool, art('@uniswap/v3-core/artifacts/contracts/UniswapV3Pool.sol/UniswapV3Pool.json').abi, ethers.provider);
  async function launch(from = creator, salt = ethers.id('a'), extra = {}) {
    const tx = await lp.connect(from).launch('Test', 'TST', 'ipfs://m', await stock.getAddress(), salt, extra.path || '0x', extra.min || 0,
      { value: extra.value ?? E('0.005') });
    const rc = await tx.wait();
    const ev = rc.logs.map(x => { try { return lp.interface.parseLog(x); } catch { return null; } }).find(x => x && x.name === 'Launched');
    const token = await ethers.getContractAt('ShaoStockToken', ev.args.token);
    return { token, l: await lp.launches(ev.args.token), rc };
  }
  // price of the token in stock (stock per token) from the pool, as a tick-equivalent bigint check
  async function stockPerTokenTick(l) {
    const [, tick] = await (await pool(l)).slot0();
    return l.tokenIs0 ? tick : -tick;
  }
  async function swap(signer, tokenIn, tokenOut, amountIn) {
    await (await ethers.getContractAt('IERC20', tokenIn)).connect(signer).approve(await router.getAddress(), amountIn);
    return router.connect(signer).exactInputSingle({ tokenIn, tokenOut, fee: 10000, recipient: signer.address, deadline: 2n ** 40n,
      amountIn, amountOutMinimum: 0, sqrtPriceLimitX96: 0 });
  }

  it('getSqrtRatioAtTick lands exactly on tick boundaries (checked against a real pool)', async () => {
    for (const t of [-887200, -170000, -1, 0, 1, 12345, 170000, 887200]) {
      const s = await lp.getSqrtRatioAtTick(t);
      const A = await (await ethers.getContractFactory('TestToken')).deploy('A');
      const B = await (await ethers.getContractFactory('TestToken')).deploy('B');
      const [a, b] = [await A.getAddress(), await B.getAddress()].sort((x, y) => (BigInt(x) < BigInt(y) ? -1 : 1));
      await factory.createPool(a, b, 500);
      const p = await ethers.getContractAt(art('@uniswap/v3-core/artifacts/contracts/UniswapV3Pool.sol/UniswapV3Pool.json').abi, await factory.getPool(a, b, 500));
      await p.initialize(s);
      expect((await p.slot0())[1]).to.equal(t);
      if (t > -887200) {
        await factory.createPool(a, b, 3000);
        const p2 = await ethers.getContractAt(p.interface, await factory.getPool(a, b, 3000));
        await p2.initialize(s - 1n);
        expect((await p2.slot0())[1]).to.equal(t - 1);
      }
    }
  });

  it('puts the whole supply in a locked single-sided position at the launch price, in both token orders', async () => {
    const seen = new Set();
    for (let i = 0; i < 60 && seen.size < 2; i++) {
      const { token, l } = await launch(creator, ethers.id('s' + i));
      seen.add(l.tokenIs0);
      expect(await token.totalSupply()).to.equal(E('1000000000'));
      expect(await token.balanceOf(await lp.getAddress())).to.equal(0);
      const inPool = await token.balanceOf(l.pool);
      expect(inPool).to.be.closeTo(E('1000000000'), 10n ** 6n);           // only rounding dust burned
      expect(await stock.balanceOf(l.pool)).to.equal(0);            // single-sided: no stock in it
      expect(await npm.ownerOf(l.tokenId)).to.equal(await lp.getAddress());
      expect(await stockPerTokenTick(l)).to.equal(START_TICK);
      expect(l.creator).to.equal(creator.address);
      expect(await token.stock()).to.equal(await stock.getAddress());
      expect(await token.metaURI()).to.equal('ipfs://m');
    }
    expect(seen.size).to.equal(2);
  });

  it('price never trades below the launch price: selling every bought token back returns it to the floor', async () => {
    const seen = new Set();
    for (let i = 0; i < 60 && seen.size < 2; i++) {
      const { token, l } = await launch(creator, ethers.id('f' + i));
      seen.add(l.tokenIs0);
      const S = await stock.getAddress(), T = await token.getAddress();
      await swap(buyer, S, T, E('0.02'));
      const got = await token.balanceOf(buyer.address);
      expect(got).to.be.gt(0);
      expect(await stockPerTokenTick(l)).to.be.gt(START_TICK);
      await swap(other, S, T, E('0.01'));
      // everyone dumps everything
      await swap(buyer, T, S, got);
      await token.connect(other).approve(await router.getAddress(), ethers.MaxUint256);
      await swap(other, T, S, await token.balanceOf(other.address));
      const tick = await stockPerTokenTick(l);
      expect(tick).to.be.gte(START_TICK);
      expect(tick).to.be.lte(START_TICK + 1);
    }
    expect(seen.size).to.equal(2);
  });

  it('collect() is public and splits fees 50/50 between creator and treasury, in token and stock', async () => {
    const { token, l } = await launch();
    const S = await stock.getAddress(), T = await token.getAddress();
    await swap(buyer, S, T, E('1'));
    await swap(buyer, T, S, (await token.balanceOf(buyer.address)) / 2n);
    const c0 = await stock.balanceOf(creator.address), tr0 = await stock.balanceOf(treasury.address);
    const tx = await lp.connect(other).collect(T);
    const ev = (await tx.wait()).logs.map(x => { try { return lp.interface.parseLog(x); } catch { return null; } }).find(x => x && x.name === 'FeesCollected');
    const [, tC, sC, tT, sT] = ev.args;
    expect(sC).to.be.closeTo(E('0.005'), E('0.0001'));               // ~1% of 1 stock, half of it
    expect(sT - sC).to.be.lte(1n); expect(tT - tC).to.be.lte(1n);
    expect(tC).to.be.gt(0);
    expect((await stock.balanceOf(creator.address)) - c0).to.equal(sC);
    expect((await stock.balanceOf(treasury.address)) - tr0).to.equal(sT);
    expect(await token.balanceOf(creator.address)).to.equal(tC);
    // second collect right after pays nothing
    await expect(lp.collect(T)).to.emit(lp, 'FeesCollected').withArgs(T, 0, 0, 0, 0);
    // liquidity untouched
    const pos = await npm.positions(l.tokenId);
    expect(pos.liquidity).to.be.gt(0);
  });

  it('creator can hand the fee rights to another address; nobody else can', async () => {
    const { token } = await launch();
    await expect(lp.connect(other).setCreator(await token.getAddress(), other.address)).to.be.revertedWithCustomError(lp, 'NotCreator');
    await lp.connect(creator).setCreator(await token.getAddress(), other.address);
    expect((await lp.launches(await token.getAddress())).creator).to.equal(other.address);
  });

  it('has no way to move, burn or shrink the position', async () => {
    const names = lp.interface.fragments.filter(f => f.type === 'function').map(f => f.name);
    for (const bad of ['withdraw', 'decreaseLiquidity', 'burn', 'transferNFT', 'safeTransferFrom', 'transferFrom', 'multicall', 'execute', 'call', 'sweep'])
      expect(names).to.not.include(bad);
    expect(names.sort()).to.deep.equal(['FEE', 'MAX_LAUNCH_FEE', 'MAX_TICK', 'SPACING', 'SUPPLY', 'acceptOwnership', 'allTokens', 'collect', 'factory',
      'getSqrtRatioAtTick', 'launch', 'launchFee', 'launches', 'listed', 'npm', 'onERC721Received', 'owner', 'pendingOwner', 'renounceOwnership',
      'router', 'setCreator', 'setLaunchFee', 'setStock', 'setTreasury', 'stockCount', 'stockList', 'stocks', 'tokenCount', 'transferOwnership',
      'treasury', 'wbnb'].sort());
  });

  it('launch fee goes to the treasury; extra BNB becomes an initial buy routed BNB -> stock -> token', async () => {
    const t0 = await ethers.provider.getBalance(treasury.address);
    const path = ethers.solidityPacked(['address', 'uint24', 'address'], [await weth.getAddress(), 3000, await stock.getAddress()]);
    const { token, rc } = await launch(creator, ethers.id('buy'), { value: E('0.105'), path, min: 1 });
    expect((await ethers.provider.getBalance(treasury.address)) - t0).to.equal(E('0.005'));
    expect(await token.balanceOf(creator.address)).to.be.gt(E('1000000'));
    expect(rc.logs.some(x => { try { return lp.interface.parseLog(x).name === 'InitialBuy'; } catch { return false; } })).to.equal(true);
    expect(await ethers.provider.getBalance(await lp.getAddress())).to.equal(0);
  });

  it('rejects bad paths, low fees, unlisted stocks and slippage', async () => {
    const S = await stock.getAddress();
    const bad = ethers.solidityPacked(['address', 'uint24', 'address'], [S, 3000, await weth.getAddress()]);
    await expect(lp.launch('a', 'b', '', S, ethers.id('x'), bad, 0, { value: E('0.01') })).to.be.revertedWithCustomError(lp, 'BadPath');
    await expect(lp.launch('a', 'b', '', S, ethers.id('x'), '0x', 0, { value: E('0.01') })).to.be.revertedWithCustomError(lp, 'BadPath');
    await expect(lp.launch('a', 'b', '', S, ethers.id('x'), '0x', 0, { value: E('0.004') })).to.be.revertedWithCustomError(lp, 'FeeTooLow');
    await expect(lp.launch('a', 'b', '', await weth.getAddress(), ethers.id('x'), '0x', 0, { value: E('0.005') })).to.be.revertedWithCustomError(lp, 'BadStock');
    const path = ethers.solidityPacked(['address', 'uint24', 'address'], [await weth.getAddress(), 3000, S]);
    await expect(lp.launch('a', 'b', '', S, ethers.id('x'), path, E('1000000000'), { value: E('0.105') })).to.be.reverted;
    await lp.setStock(S, false, START_TICK);
    await expect(lp.launch('a', 'b', '', S, ethers.id('x'), '0x', 0, { value: E('0.005') })).to.be.revertedWithCustomError(lp, 'BadStock');
  });

  it('refuses a launch whose pool was created in advance by someone else', async () => {
    const S = await stock.getAddress(), salt = ethers.id('grief');
    const next = (await ethers.provider.getBlockNumber()) + 2; // griefer's tx is mined first
    const F = await ethers.getContractFactory('ShaoStockToken');
    const init = ethers.concat([F.bytecode, F.interface.encodeDeploy(['Test', 'TST', 'ipfs://m', S, E('1000000000')])]);
    const predicted = ethers.getCreate2Address(await lp.getAddress(),
      ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(['address', 'bytes32', 'uint256'], [creator.address, salt, next])), ethers.keccak256(init));
    await factory.connect(other).createPool(predicted, S, 10000);
    await expect(lp.connect(creator).launch('Test', 'TST', 'ipfs://m', S, salt, '0x', 0, { value: E('0.005') }))
      .to.be.revertedWithCustomError(lp, 'PoolExists');
    await launch(creator, ethers.id('grief2')); // retry with another salt works
  });

  it('admin: only owner, tick must fit spacing, fee is capped', async () => {
    const S = await stock.getAddress();
    await expect(lp.connect(other).setStock(S, true, 0)).to.be.revertedWithCustomError(lp, 'OwnableUnauthorizedAccount');
    await expect(lp.setStock(S, true, 150)).to.be.revertedWithCustomError(lp, 'BadTick');
    await expect(lp.setStock(S, true, 887200)).to.be.revertedWithCustomError(lp, 'BadTick');
    await expect(lp.setLaunchFee(E('0.051'))).to.be.revertedWithCustomError(lp, 'FeeTooHigh');
    await lp.setStock(S, true, -160000);
    expect(await lp.stockCount()).to.equal(1);
    await expect(lp.connect(other).onERC721Received(other.address, other.address, 1, '0x')).to.be.revertedWithCustomError(lp, 'NotNpm');
  });
});
