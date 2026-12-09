/* Deploys the stock-paired launchpad (PancakeSwap V3) and the basket router to BNB Chain.
   PRIVATE_KEY=0x... TREASURY=0x... npm run deploy:testnet   (or deploy:bsc)
   The easier way is /deploy on the site, which deploys from your own wallet.
   Then open stocks for launches (setStock) and put the printed lines into the server's
   environment (Railway → Variables). */
const { ethers, network } = require('hardhat');

const V3 = {                           // PancakeSwap V3 position manager and swap router
  bsc: { npm: '0x46A15B0b27311cedF172AB29E4f4766fbE7F4364', router: '0x1b81D678ffb9C0263b24A97847620C99d213eB14' },
  bscTestnet: { npm: '0x427bF5b37357632377eCbEC9de3626C71A5396c1', router: '0x1b81D678ffb9C0263b24A97847620C99d213eB14' },
};
const V2ROUTER = {                     // PancakeSwap V2 router, for the basket router
  bsc: '0x10ED43C718714eb63d5aA57B78B54704E256024E',
  bscTestnet: '0xD99D1c33F9fC3444f8101754aBC46c52416550D1',
};

async function main() {
  const v3 = V3[network.name], v2 = process.env.ROUTER || V2ROUTER[network.name];
  if (!v3 || !v2) throw new Error('No PancakeSwap addresses for network ' + network.name);
  const [me] = await ethers.getSigners();
  const treasury = process.env.TREASURY || me.address;
  console.log(`network ${network.name} · deployer ${me.address} · balance ${ethers.formatEther(await ethers.provider.getBalance(me.address))} BNB · treasury ${treasury}`);

  const lp = await (await ethers.getContractFactory('ShaoStockLaunchpad')).deploy(v3.npm, v3.router, treasury, ethers.parseEther(process.env.LAUNCH_FEE || '0.005'));
  await lp.waitForDeployment();
  const lpBlock = (await lp.deploymentTransaction().wait()).blockNumber;

  const br = await (await ethers.getContractFactory('ShaoBasketRouter')).deploy(v2, treasury, +(process.env.BASKET_FEE_BPS || 30));
  await br.waitForDeployment();

  console.log('\nNext: open stocks for launches with setStock(stock, true, startTick) (the /deploy page computes the ticks).');
  console.log('Add these to the server environment:');
  console.log(`CHAIN_ID=${(await ethers.provider.getNetwork()).chainId}`);
  console.log(`LAUNCHPAD_ADDRESS=${await lp.getAddress()}`);
  console.log(`LAUNCHPAD_BLOCK=${lpBlock}`);
  console.log(`BASKET_ROUTER_ADDRESS=${await br.getAddress()}`);
}
main().catch(e => { console.error(e); process.exitCode = 1; });
