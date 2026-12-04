/* Deploys the launchpad and the basket router to BNB Chain.
   PRIVATE_KEY=0x... TREASURY=0x... npm run deploy:testnet   (or deploy:bsc)
   Then put the printed lines into the server's environment (Railway → Variables). */
const { ethers, network } = require('hardhat');

const ROUTER = {                       // PancakeSwap V2 router
  bsc: '0x10ED43C718714eb63d5aA57B78B54704E256024E',
  bscTestnet: '0xD99D1c33F9fC3444f8101754aBC46c52416550D1',
};
const routerAbi = ['function factory() view returns (address)', 'function WETH() view returns (address)'];

async function main() {
  const routerAddr = process.env.ROUTER || ROUTER[network.name];
  if (!routerAddr) throw new Error('No PancakeSwap router for network ' + network.name);
  const [me] = await ethers.getSigners();
  const treasury = process.env.TREASURY || me.address;
  const router = new ethers.Contract(routerAddr, routerAbi, me);
  const [factory, wbnb] = await Promise.all([router.factory(), router.WETH()]);
  console.log(`network ${network.name} · deployer ${me.address} · balance ${ethers.formatEther(await ethers.provider.getBalance(me.address))} BNB`);
  console.log(`router ${routerAddr} · factory ${factory} · WBNB ${wbnb} · treasury ${treasury}`);

  const E = ethers.parseEther;
  const LP = await ethers.getContractFactory('ShaoLaunchpad');
  const lp = await LP.deploy(factory, wbnb, treasury,
    E(process.env.INIT_VBNB || '6'), E('1073000000'), E('800000000'),     // ≈ 17.6 BNB raised at graduation
    +(process.env.TRADE_FEE_BPS || 100), +(process.env.GRAD_FEE_BPS || 200), E(process.env.CREATE_FEE || '0.005'));
  await lp.waitForDeployment();
  const lpBlock = (await lp.deploymentTransaction().wait()).blockNumber;

  const BR = await ethers.getContractFactory('ShaoBasketRouter');
  const br = await BR.deploy(routerAddr, treasury, +(process.env.BASKET_FEE_BPS || 30));
  await br.waitForDeployment();

  console.log('\nAdd these to the server environment:');
  console.log(`CHAIN_ID=${(await ethers.provider.getNetwork()).chainId}`);
  console.log(`LAUNCHPAD_ADDRESS=${await lp.getAddress()}`);
  console.log(`LAUNCHPAD_BLOCK=${lpBlock}`);
  console.log(`BASKET_ROUTER_ADDRESS=${await br.getAddress()}`);
}
main().catch(e => { console.error(e); process.exitCode = 1; });
