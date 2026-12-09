/* Full rehearsal on BSC Testnet (chain 97) against the real PancakeSwap V3 testnet deployment.
   Testnet has no tokenized stocks, so it deploys stand-ins with the same symbols (BABAB, PDDB,
   BILIon), gives each a small WBNB pool, opens them on the launchpad, then launches a token,
   buys, sells everything back and collects fees.
   PRIVATE_KEY=0x… BSC_TESTNET_RPC=https://bsc-testnet-rpc.publicnode.com \
     npx hardhat run scripts/testnet.js --network bscTestnet */
const { ethers, network } = require('hardhat');
const E = ethers.parseEther;
const NPM = '0x427bF5b37357632377eCbEC9de3626C71A5396c1', ROUTER = '0x1b81D678ffb9C0263b24A97847620C99d213eB14';
const QUOTER = '0xbC203d7f83677c7ed3F7acEc959963E7F4ECC5C2', V2ROUTER = '0xD99D1c33F9fC3444f8101754aBC46c52416550D1';
const NPM_ABI = ['function createAndInitializePoolIfNecessary(address,address,uint24,uint160) payable returns (address)',
  'function mint((address token0,address token1,uint24 fee,int24 tickLower,int24 tickUpper,uint256 amount0Desired,uint256 amount1Desired,uint256 amount0Min,uint256 amount1Min,address recipient,uint256 deadline)) payable returns (uint256,uint128,uint256,uint256)',
  'function WETH9() view returns (address)'];
const R_ABI = ['function exactInput((bytes path,address recipient,uint256 deadline,uint256 amountIn,uint256 amountOutMinimum)) payable returns (uint256)',
  'function multicall(bytes[]) payable returns (bytes[])', 'function unwrapWETH9(uint256,address) payable'];
const STOCKS = [['BABAB', 5], ['PDDB', 5], ['BILIon', 30]];   // stock tokens per BNB in the stand-in pools
const BNB_USD = 600, START_FDV = 5000;

async function main() {
  if (network.config.chainId !== 97) throw new Error('testnet only');
  const [me] = await ethers.getSigners();
  const bal = await ethers.provider.getBalance(me.address);
  console.log(`deployer ${me.address} · ${ethers.formatEther(bal)} tBNB`);
  const wait = async p => (await p).wait();
  const npm = new ethers.Contract(NPM, NPM_ABI, me), W = await npm.WETH9();

  const lp = await (await ethers.getContractFactory('ShaoStockLaunchpad')).deploy(NPM, ROUTER, me.address, E('0.005'));
  await lp.waitForDeployment();
  const block = (await lp.deploymentTransaction().wait()).blockNumber;
  console.log('ShaoStockLaunchpad', await lp.getAddress(), 'block', block);
  const br = await (await ethers.getContractFactory('ShaoBasketRouter')).deploy(V2ROUTER, me.address, 30);
  await br.waitForDeployment();
  console.log('ShaoBasketRouter', await br.getAddress());

  const T = await ethers.getContractFactory('TestToken'), stocks = {};
  for (const [sym, perBnb] of STOCKS) {
    const t = await T.deploy(sym); await t.waitForDeployment();
    const S = await t.getAddress(), [a, b] = BigInt(S) < BigInt(W) ? [S, W] : [W, S];
    const price = a === W ? perBnb : 1 / perBnb;                       // token1 per token0
    const sqrtP = BigInt(Math.floor(Math.sqrt(price) * 2 ** 48)) * 2n ** 48n;
    await wait(npm.createAndInitializePoolIfNecessary(a, b, 2500, sqrtP));
    await wait(t.approve(NPM, E('1000000')));
    const bnbIn = E('0.02'), sIn = E(String(perBnb * 0.02));
    await wait(npm.mint({ token0: a, token1: b, fee: 2500, tickLower: -887250, tickUpper: 887250,
      amount0Desired: a === W ? bnbIn : sIn, amount1Desired: a === W ? sIn : bnbIn, amount0Min: 0, amount1Min: 0,
      recipient: me.address, deadline: 2n ** 40n }, { value: bnbIn }));
    const usd = BNB_USD / perBnb, tick = Math.floor(Math.log(START_FDV / 1e9 / usd) / Math.log(1.0001) / 200) * 200;
    await wait(lp.setStock(S, true, tick));
    stocks[sym] = S;
    console.log(`${sym} ${S} pool WBNB/2500 opened at tick ${tick}`);
  }

  // rehearsal: launch with an initial buy, buy through the router, sell all back to BNB, collect
  const S = stocks.BABAB, path = ethers.solidityPacked(['address', 'uint24', 'address'], [W, 2500, S]);
  const rc = await wait(lp.launch('SHAO Testnet', 'TSHAO', '', S, ethers.hexlify(ethers.randomBytes(32)), path, 1, { value: E('0.015') }));
  const ev = rc.logs.map(l => { try { return lp.interface.parseLog(l); } catch { return null; } }).filter(Boolean);
  const L = ev.find(x => x.name === 'Launched').args, B = ev.find(x => x.name === 'InitialBuy').args;
  console.log(`launched ${L.token} pool ${L.pool} position #${L.tokenId}; initial buy 0.01 tBNB -> ${ethers.formatEther(B.tokensOut)}`);
  const router = new ethers.Contract(ROUTER, R_ABI, me), token = await ethers.getContractAt('ShaoStockToken', L.token);
  const full = ethers.concat([path, ethers.toBeHex(10000, 3), L.token]);
  await wait(router.exactInput({ path: full, recipient: me.address, deadline: 2n ** 40n, amountIn: E('0.005'), amountOutMinimum: 1 }, { value: E('0.005') }));
  const got = await token.balanceOf(me.address);
  await wait(token.approve(ROUTER, got));
  const back = ethers.solidityPacked(['address', 'uint24', 'address', 'uint24', 'address'], [L.token, 10000, S, 2500, W]);
  const b0 = await ethers.provider.getBalance(me.address);
  await wait(router.multicall([
    router.interface.encodeFunctionData('exactInput', [{ path: back, recipient: ROUTER, deadline: 2n ** 40n, amountIn: got, amountOutMinimum: 1 }]),
    router.interface.encodeFunctionData('unwrapWETH9', [1, me.address])]));
  console.log(`sold ${ethers.formatEther(got)} back; balance change ${ethers.formatEther((await ethers.provider.getBalance(me.address)) - b0)} tBNB (gas included)`);
  const c = await wait(lp.collect(L.token));
  const f = c.logs.map(l => { try { return lp.interface.parseLog(l); } catch { return null; } }).find(x => x && x.name === 'FeesCollected').args;
  console.log(`fees to creator: ${ethers.formatEther(f[2])} BABAB + ${ethers.formatEther(f[1])} TSHAO`);

  console.log(`\nCHAIN_ID=97\nLAUNCHPAD_ADDRESS=${await lp.getAddress()}\nLAUNCHPAD_BLOCK=${block}\nBASKET_ROUTER_ADDRESS=${await br.getAddress()}\nBSC_RPC=https://bsc-testnet-rpc.publicnode.com`);
  console.log(`left: ${ethers.formatEther(await ethers.provider.getBalance(me.address))} tBNB`);
}
main().catch(e => { console.error(e); process.exitCode = 1; });
