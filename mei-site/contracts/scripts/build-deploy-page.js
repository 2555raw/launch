// Builds ../deploy.html: a page that deploys the contracts from the owner's own wallet
// (MetaMask etc.), so no private key ever leaves it. Run after `npx hardhat compile`.
const fs = require('fs');
const path = require('path');

const art = n => {
  const a = JSON.parse(fs.readFileSync(path.join(__dirname, `../artifacts/src/${n}.sol/${n}.json`), 'utf8'));
  return { abi: a.abi, bytecode: a.bytecode };
};
const bundle = { launchpad: art('ShaoStockLaunchpad'), basket: art('ShaoBasketRouter') };
const { CHAIN_STOCKS } = require('../../data.js');
const tpl = fs.readFileSync(path.join(__dirname, 'deploy.template.html'), 'utf8');
const out = tpl.replace('/*__ARTIFACTS__*/null', JSON.stringify(bundle)).replace('/*__STOCKS__*/{}', JSON.stringify(CHAIN_STOCKS));
fs.writeFileSync(path.join(__dirname, '../../deploy.html'), out);
console.log('wrote deploy.html', (out.length / 1024).toFixed(0) + ' KB');
