// Fork test of the site's trade modes for stock tokens without a PancakeSwap V3 BNB route,
// against the deployed launchpad: open the stock as its owner, launch with no initial buy, then
//  - buy in two steps: BNB -> stock on Uniswap V3 (SwapRouter02), stock -> token on PancakeSwap V3
//  - pay directly in the stock token, and sell back to the stock token
//  - sell in two steps: token -> stock on PancakeSwap V3, stock -> BNB on Uniswap (multicall + unwrap)
// FORK=1 npx hardhat test test/fork.ext.bsc.js
const { expect } = require('chai');
const { ethers, network } = require('hardhat');
const E = ethers.parseEther;
const LP = '0x51b0e11BE529383D714ebC567BBF50c9FbF1B712', OWNER = '0x2385192bD41fC7C907efCf80C4Db0B3D81ee05AD';
const ROUTER = '0x1b81D678ffb9C0263b24A97847620C99d213eB14', UNI = '0xB971eF87ede563556b2ED4b1C0b0019111Dd85d2';
const WBNB = '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c', USDT = '0x55d398326f99059fF775485246999027B3197955';
const TENCENTB = '0x' + require('../../data.js').CHAIN_STOCKS.tencent.addr.slice(2).toLowerCase();
const NIOon = require('../../data.js').CHAIN_STOCKS.nio.addr.toLowerCase();
const RABI = ['function exactInput((bytes path,address recipient,uint256 deadline,uint256 amountIn,uint256 amountOutMinimum)) payable returns (uint256)'];
const UABI = ['function exactInput((bytes path,address recipient,uint256 amountIn,uint256 amountOutMinimum)) payable returns (uint256)',
  'function multicall(bytes[]) payable returns (bytes[])', 'function unwrapWETH9(uint256,address) payable'];
const path = (t, f) => ethers.solidityPacked(t.flatMap((x, i) => i < f.length ? ['address', 'uint24'] : ['address']), t.flatMap((x, i) => i < f.length ? [x, f[i]] : [x]));

(process.env.FORK ? describe : describe.skip)('fork: two-step and stock-paid trades', function () {
  this.timeout(600000);
  let lp, owner;
  before(async () => {
    await network.provider.request({ method: 'hardhat_reset', params: [{ forking: { jsonRpcUrl: process.env.BSC_RPC || 'https://bsc-rpc.publicnode.com' } }] });
    await network.provider.request({ method: 'hardhat_impersonateAccount', params: [OWNER] });
    await network.provider.send('hardhat_setBalance', [OWNER, '0x56BC75E2D63100000']);
    owner = await ethers.getSigner(OWNER);
    lp = await ethers.getContractAt('ShaoStockLaunchpad', LP, owner);
  });
  async function launch(stock, tick) {
    const [, creator] = await ethers.getSigners();
    await lp.setStock(stock, true, tick);
    const rc = await (await lp.connect(creator).launch('Fork', 'FRK', '', stock, ethers.id(stock), '0x', 0, { value: await lp.launchFee() })).wait();
    const L = rc.logs.map(x => { try { return lp.interface.parseLog(x); } catch { return null; } }).find(x => x && x.name === 'Launched').args;
    return ethers.getContractAt('ShaoStockToken', L.token);
  }
  it('TENCENTB: two-step buy via Uniswap, pay in stock, two-step sell', async () => {
    const [, , buyer] = await ethers.getSigners();
    const tick = Math.floor(Math.log(5000 / 1e9 / 44.8) / Math.log(1.0001) / 200) * 200;
    const token = await launch(TENCENTB, tick), stk = await ethers.getContractAt('ShaoStockToken', TENCENTB);
    const uni = new ethers.Contract(UNI, UABI, buyer), pcs = new ethers.Contract(ROUTER, RABI, buyer);
    // step 1: BNB -> TENCENTB on Uniswap (WBNB -> USDT 0.05% -> TENCENTB 1%)
    const up = path([WBNB, USDT, TENCENTB], [500, 10000]);
    await uni.exactInput({ path: up, recipient: buyer.address, amountIn: E('0.5'), amountOutMinimum: 1 }, { value: E('0.5') });
    const s1 = await stk.balanceOf(buyer.address); console.log('      0.5 BNB ->', ethers.formatEther(s1), 'TENCENTB');
    expect(s1).to.be.gt(0);
    // step 2: half of it -> token on PancakeSwap
    await stk.connect(buyer).approve(ROUTER, s1);
    await pcs.exactInput({ path: path([TENCENTB, token.target], [10000]), recipient: buyer.address, deadline: 2n ** 40n, amountIn: s1 / 2n, amountOutMinimum: 1 });
    const t1 = await token.balanceOf(buyer.address); console.log('      ->', ethers.formatEther(t1), 'tokens'); expect(t1).to.be.gt(0);
    // pay directly with the rest of the stock
    await pcs.exactInput({ path: path([TENCENTB, token.target], [10000]), recipient: buyer.address, deadline: 2n ** 40n, amountIn: s1 - s1 / 2n, amountOutMinimum: 1 });
    const t2 = await token.balanceOf(buyer.address); expect(t2).to.be.gt(t1);
    // sell half back to the stock token
    await token.connect(buyer).approve(ROUTER, t2);
    const b0 = await stk.balanceOf(buyer.address);
    await pcs.exactInput({ path: path([token.target, TENCENTB], [10000]), recipient: buyer.address, deadline: 2n ** 40n, amountIn: t2 / 2n, amountOutMinimum: 1 });
    const got = (await stk.balanceOf(buyer.address)) - b0; console.log('      sold half ->', ethers.formatEther(got), 'TENCENTB'); expect(got).to.be.gt(0);
    // stock -> BNB on Uniswap: exactInput to address(2) then unwrap
    await stk.connect(buyer).approve(UNI, got);
    const n0 = await ethers.provider.getBalance(buyer.address);
    await uni.multicall([
      uni.interface.encodeFunctionData('exactInput', [{ path: path([TENCENTB, USDT, WBNB], [10000, 500]), recipient: '0x0000000000000000000000000000000000000002', amountIn: got, amountOutMinimum: 1 }]),
      uni.interface.encodeFunctionData('unwrapWETH9', [1, buyer.address])]);
    const n1 = await ethers.provider.getBalance(buyer.address); console.log('      -> BNB delta', ethers.formatEther(n1 - n0));
    expect(n1).to.be.gt(n0);
  });
  it('NIOon (no market anywhere): launch with no initial buy works', async () => {
    const tick = Math.floor(Math.log(5000 / 1e9 / 2.41) / Math.log(1.0001) / 200) * 200;
    const token = await launch(NIOon, tick);
    expect(await token.totalSupply()).to.equal(E('1000000000'));
  });
});
