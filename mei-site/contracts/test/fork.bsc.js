// Fork test against real BNB Chain state: real PancakeSwap V3 and real tokenized stocks.
// FORK=1 npx hardhat test test/fork.bsc.js   (needs network access to a BSC RPC)
const { expect } = require('chai');
const { ethers, network } = require('hardhat');
const E = ethers.parseEther;
const NPM = '0x46A15B0b27311cedF172AB29E4f4766fbE7F4364', ROUTER = '0x1b81D678ffb9C0263b24A97847620C99d213eB14';
const WBNB = '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c', USDT = '0x55d398326f99059fF775485246999027B3197955';
const STOCKS = { BABAB: '0x4ef9d3062c7f6eba4aae4990c5036598c6eff4ec', PDDB: '0x95b0409679b55c31772daa2fb4bee7b125b77521', BILIon: '0x91fc7371d6de682a1e8cfcb4eb7da693312a03a4' };
const RABI = ['function exactInput((bytes path,address recipient,uint256 deadline,uint256 amountIn,uint256 amountOutMinimum)) payable returns (uint256)',
  'function multicall(bytes[]) payable returns (bytes[])', 'function unwrapWETH9(uint256,address) payable'];

(process.env.FORK ? describe : describe.skip)('fork: BNB Chain mainnet', function () {
  this.timeout(600000);
  before(async () => {
    await network.provider.request({ method: 'hardhat_reset', params: [{ forking: { jsonRpcUrl: process.env.BSC_RPC || 'https://bsc-dataseed.bnbchain.org' } }] });
  });
  for (const [name, addr] of Object.entries(STOCKS)) {
    it(`launch paired with ${name}, buy with BNB, sell back to BNB, collect fees`, async () => {
      const [me, creator, buyer, treasury] = await ethers.getSigners();
      const lp = await (await ethers.getContractFactory('ShaoStockLaunchpad')).deploy(NPM, ROUTER, treasury.address, E('0.005'));
      await lp.setStock(addr, true, -170000);
      const quotePath = ethers.solidityPacked(['address', 'uint24', 'address', 'uint24', 'address'], [WBNB, 100, USDT, 2500, addr]);
      const rc = await (await lp.connect(creator).launch('Fork', 'FRK', '', addr, ethers.id(name), quotePath, 1, { value: E('0.105') })).wait();
      const ev = rc.logs.map(x => { try { return lp.interface.parseLog(x); } catch { return null; } }).filter(Boolean);
      const L = ev.find(x => x.name === 'Launched').args, B = ev.find(x => x.name === 'InitialBuy').args;
      const token = await ethers.getContractAt('ShaoStockToken', L.token);
      console.log(`      ${name}: tokenIs0=${L.tokenIs0} initial buy 0.1 BNB -> ${ethers.formatEther(B.tokensOut)} tokens`);
      expect(B.tokensOut).to.be.gt(0);
      // a third party buys through the PancakeSwap router directly, as the site does
      const router = new ethers.Contract(ROUTER, RABI, buyer);
      const full = ethers.concat([quotePath, ethers.toBeHex(10000, 3), L.token]);
      await router.exactInput({ path: full, recipient: buyer.address, deadline: 2n ** 40n, amountIn: E('0.2'), amountOutMinimum: 1 }, { value: E('0.2') });
      const got = await token.balanceOf(buyer.address);
      // sell everything back to BNB: token -> stock -> USDT -> WBNB, unwrap
      const back = ethers.solidityPacked(['address', 'uint24', 'address', 'uint24', 'address', 'uint24', 'address'], [L.token, 10000, addr, 2500, USDT, 100, WBNB]);
      await token.connect(buyer).approve(ROUTER, got);
      const b0 = await ethers.provider.getBalance(buyer.address);
      await router.multicall([
        router.interface.encodeFunctionData('exactInput', [{ path: back, recipient: ROUTER, deadline: 2n ** 40n, amountIn: got, amountOutMinimum: 1 }]),
        router.interface.encodeFunctionData('unwrapWETH9', [1, buyer.address])]);
      const b1 = await ethers.provider.getBalance(buyer.address);
      console.log(`      ${name}: bought ${ethers.formatEther(got)} for 0.2 BNB, sold back for ${ethers.formatEther(b1 - b0)} BNB (minus gas)`);
      expect(b1).to.be.gt(b0);
      const c = await (await lp.collect(L.token)).wait();
      const f = c.logs.map(x => { try { return lp.interface.parseLog(x); } catch { return null; } }).find(x => x && x.name === 'FeesCollected').args;
      console.log(`      ${name}: fees to creator ${ethers.formatEther(f[2])} ${name} + ${ethers.formatEther(f[1])} FRK`);
      expect(f[2]).to.be.gt(0);
    });
  }
});
