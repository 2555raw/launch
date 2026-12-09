/* Local test chain: deploys a PancakeSwap-compatible DEX (Uniswap V3 and V2 builds), the stock-paired
   launchpad and the basket router to `npx hardhat node`, plus tokenized-stock stand-ins (same
   symbols as on BNB Chain) with WBNB pools, opened for launches. For development only.
   npx hardhat node   (other terminal)   then   npx hardhat run scripts/local.js --network localhost */
const { ethers } = require('hardhat');
const art = p => require(p);
const E = ethers.parseEther;

async function main() {
  const [me] = await ethers.getSigners();
  const deploy = async (a, ...args) => (await new ethers.ContractFactory(a.abi, a.bytecode, me).deploy(...args)).waitForDeployment();
  const at = c => c.getAddress();
  const weth = await deploy(art('@uniswap/v2-periphery/build/WETH9.json'));

  // V3: factory, position manager, router, quoter
  const v3f = await deploy(art('@uniswap/v3-core/artifacts/contracts/UniswapV3Factory.sol/UniswapV3Factory.json'));
  const npm = await deploy(art('@uniswap/v3-periphery/artifacts/contracts/NonfungiblePositionManager.sol/NonfungiblePositionManager.json'), await at(v3f), await at(weth), me.address);
  const v3r = await deploy(art('@uniswap/v3-periphery/artifacts/contracts/SwapRouter.sol/SwapRouter.json'), await at(v3f), await at(weth));
  const quoter = await deploy(art('@uniswap/v3-periphery/artifacts/contracts/lens/QuoterV2.sol/QuoterV2.json'), await at(v3f), await at(weth));
  // V2 for the basket router
  const v2f = await deploy(art('@uniswap/v2-core/build/UniswapV2Factory.json'), me.address);
  const v2r = await deploy(art('@uniswap/v2-periphery/build/UniswapV2Router02.json'), await at(v2f), await at(weth));

  const lp = await (await ethers.getContractFactory('ShaoStockLaunchpad')).deploy(await at(npm), await at(v3r), me.address, E('0.005'));
  await lp.waitForDeployment();
  const block = (await lp.deploymentTransaction().wait()).blockNumber;
  const br = await (await ethers.getContractFactory('ShaoBasketRouter')).deploy(await at(v2r), me.address, 30);
  await br.waitForDeployment();

  // stock stand-ins: 1 BNB buys `perBnb` stock tokens; start market cap ≈ $5,000 at BNB = $600
  const T = await ethers.getContractFactory('TestToken');
  const STOCKS = [['BABAB', 5], ['PDDB', 5], ['BILIon', 30], ['JDon', 0]];
  const Q96 = 2n ** 96n;
  for (const [sym, perBnb] of STOCKS) {
    const t = await T.deploy(sym); await t.waitForDeployment();
    const S = await at(t), W = await at(weth);
    if (perBnb) {
      const [a, b] = BigInt(S) < BigInt(W) ? [S, W] : [W, S];
      // price = token1 per token0
      const price = a === W ? perBnb : 1 / perBnb;
      const sqrtP = BigInt(Math.floor(Math.sqrt(price) * 2 ** 48)) * 2n ** 48n;
      await (await npm.createAndInitializePoolIfNecessary(a, b, 3000, sqrtP)).wait();
      await (await t.approve(await at(npm), E('1000000'))).wait();
      const amtS = E(String(perBnb * 50)), amtW = E('50');
      await (await npm.mint({ token0: a, token1: b, fee: 3000, tickLower: -887220, tickUpper: 887220,
        amount0Desired: a === W ? amtW : amtS, amount1Desired: a === W ? amtS : amtW, amount0Min: 0, amount1Min: 0,
        recipient: me.address, deadline: 2n ** 40n }, { value: amtW })).wait();
      const usd = 600 / perBnb;
      const tick = Math.floor(Math.log(5000 / 1e9 / usd) / Math.log(1.0001) / 200) * 200;
      await (await lp.setStock(S, true, tick)).wait();
    }
    console.error(`${sym} ${S}${perBnb ? '' : ' (no pool, not opened)'}`);
  }

  // basket stand-ins on V2, as before
  const toks = [];
  for (const s of ['BABAon', 'PDDon', 'JDon2', 'BIDUon', 'NTESon', 'TCOMon']) {
    const t = await T.deploy(s); await t.waitForDeployment();
    await (await t.approve(await at(v2r), E('1000000'))).wait();
    await (await v2r.addLiquidityETH(await at(t), E('100000'), 0, 0, me.address, 2n ** 40n, { value: E('100') })).wait();
    toks.push(await at(t));
  }
  await (await br.setBasket(ethers.id('adr6'), toks, toks.map(() => ethers.ZeroAddress), [1667, 1667, 1667, 1667, 1666, 1666], true)).wait();

  console.log(`CHAIN_ID=31337 LAUNCHPAD_ADDRESS=${await at(lp)} LAUNCHPAD_BLOCK=${block} BASKET_ROUTER_ADDRESS=${await at(br)} QUOTER_ADDRESS=${await at(quoter)}`);
}
main().catch(e => { console.error(e); process.exitCode = 1; });
