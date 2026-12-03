/* Contract interfaces, shared by the server (indexer) and the browser (wallet calls). */
(function () {
  const ABI = {
    launchpad: [
      'event Created(address indexed token, address indexed creator, string name, string symbol, string metaURI, address pair)',
      'event Trade(address indexed token, address indexed trader, bool isBuy, uint256 bnb, uint256 amount, uint256 vBNB, uint256 vTok, uint256 realBNB)',
      'event Graduated(address indexed token, address pair, uint256 bnb, uint256 amount, uint256 liquidity)',
      'function createToken(string name, string symbol, string metaURI, uint256 minTokensOut) payable returns (address)',
      'function buy(address token, uint256 minTokensOut) payable',
      'function sell(address token, uint256 amount, uint256 minBNBOut)',
      'function quoteBuy(address token, uint256 value) view returns (uint256 tokensOut, uint256 cost, uint256 fee, uint256 refund)',
      'function quoteSell(address token, uint256 amount) view returns (uint256 out, uint256 fee)',
      'function curves(address) view returns (address creator, address pair, uint128 vBNB, uint128 vTok, uint128 realBNB, uint128 tokLeft, bool graduated)',
      'function initVBNB() view returns (uint256)',
      'function initVTok() view returns (uint256)',
      'function curveSupply() view returns (uint256)',
      'function tradeFeeBps() view returns (uint256)',
      'function gradFeeBps() view returns (uint256)',
      'function createFee() view returns (uint256)',
      'function feesAccrued() view returns (uint256)',
    ],
    basket: [
      'function getBasket(bytes32 id) view returns (address[] tokens, address[] bridges, uint16[] weights, bool active)',
      'function quoteBuy(bytes32 id, uint256 value) view returns (uint256[] outs)',
      'function buy(bytes32 id, uint256[] minOuts, uint256 deadline) payable',
      'function feeBps() view returns (uint256)',
    ],
    erc20: [
      'function balanceOf(address) view returns (uint256)',
      'function allowance(address, address) view returns (uint256)',
      'function approve(address, uint256) returns (bool)',
      'function symbol() view returns (string)',
      'function decimals() view returns (uint8)',
    ],
  };
  if (typeof module !== 'undefined') module.exports = ABI; else window.XING_ABI = ABI;
})();
