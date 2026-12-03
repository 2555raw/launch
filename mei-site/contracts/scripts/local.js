/* Local test chain: deploys a PancakeSwap-compatible DEX (Uniswap V2 build), the launchpad
   and the basket router to `npx hardhat node`, plus three tokenized-stock stand-ins with
   pools and a basket for the official index "adr6". For development only.
   npx hardhat node   (other terminal)   then   npx hardhat run scripts/local.js --network localhost */
const { ethers } = require('hardhat');
const art = p => require(p);
const E = ethers.parseEther;

async function main() {
  const [me] = await ethers.getSigners();
  const deploy = async (a, ...args) => (await new ethers.ContractFactory(a.abi, a.bytecode, me).deploy(...args)).waitForDeployment();
  const factory = await deploy(art('@uniswap/v2-core/build/UniswapV2Factory.json'), me.address);
  const weth = await deploy(art('@uniswap/v2-periphery/build/WETH9.json'));
  const router = await deploy(art('@uniswap/v2-periphery/build/UniswapV2Router02.json'), await factory.getAddress(), await weth.getAddress());

  const lp = await (await ethers.getContractFactory('XingLaunchpad')).deploy(await factory.getAddress(), await weth.getAddress(), me.address,
    E('6'), E('1073000000'), E('800000000'), 100, 200, E('0.005'));
  await lp.waitForDeployment();
  const block = (await lp.deploymentTransaction().wait()).blockNumber;
  const br = await (await ethers.getContractFactory('XingBasketRouter')).deploy(await router.getAddress(), me.address, 30);
  await br.waitForDeployment();

  const T = await ethers.getContractFactory('TestToken'), toks = [];
  for (const s of ['BABAon', 'PDDon', 'JDon', 'BIDUon', 'NTESon', 'TCOMon']) {
    const t = await T.deploy(s); await t.waitForDeployment();
    await (await t.approve(await router.getAddress(), E('1000000'))).wait();
    await (await router.addLiquidityETH(await t.getAddress(), E('100000'), 0, 0, me.address, 2n ** 40n, { value: E('100') })).wait();
    toks.push(await t.getAddress());
  }
  const w = [1667, 1667, 1667, 1667, 1666, 1666];
  await (await br.setBasket(ethers.id('adr6'), toks, toks.map(() => ethers.ZeroAddress), w, true)).wait();

  console.log(`CHAIN_ID=31337 LAUNCHPAD_ADDRESS=${await lp.getAddress()} LAUNCHPAD_BLOCK=${block} BASKET_ROUTER_ADDRESS=${await br.getAddress()}`);
}
main().catch(e => { console.error(e); process.exitCode = 1; });
