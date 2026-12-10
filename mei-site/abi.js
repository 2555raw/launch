/* Contract interfaces, shared by the server (indexer) and the browser (wallet calls). */
(function () {
  const ABI = {
    // ShaoStockLaunchpad: tokens paired with tokenized stocks in PancakeSwap V3 1% pools
    launchpad: [
      'event StockSet(address indexed stock, bool enabled, int24 startTick)',
      'event Launched(address indexed token, address indexed creator, address indexed stock, address pool, uint256 tokenId, int24 floorTick, bool tokenIs0)',
      'event InitialBuy(address indexed token, address indexed buyer, uint256 bnbIn, uint256 tokensOut)',
      'event FeesCollected(address indexed token, uint256 tokenToCreator, uint256 stockToCreator, uint256 tokenToTreasury, uint256 stockToTreasury)',
      'event CreatorChanged(address indexed token, address creator)',
      'function launch(string name, string symbol, string metaURI, address stock, bytes32 salt, bytes quotePath, uint256 minTokensOut) payable returns (address)',
      'function collect(address token) returns (uint256, uint256)',
      'function setCreator(address token, address creator)',
      'function launches(address) view returns (address creator, address stock, address pool, uint256 tokenId, int24 floorTick, bool tokenIs0)',
      'function stocks(address) view returns (bool enabled, int24 startTick)',
      'function launchFee() view returns (uint256)',
      'function treasury() view returns (address)',
      'function npm() view returns (address)',
      'function router() view returns (address)',
      'function wbnb() view returns (address)',
      'function tokenCount() view returns (uint256)',
      'function allTokens(uint256) view returns (address)',
    ],
    token: [
      'function name() view returns (string)',
      'function symbol() view returns (string)',
      'function metaURI() view returns (string)',
      'function stock() view returns (address)',
    ],
    pool: [
      // Uniswap V3 and PancakeSwap V3 (which adds the protocol fees to the event)
      'event Swap(address indexed sender, address indexed recipient, int256 amount0, int256 amount1, uint160 sqrtPriceX96, uint128 liquidity, int24 tick)',
      'event Swap(address indexed sender, address indexed recipient, int256 amount0, int256 amount1, uint160 sqrtPriceX96, uint128 liquidity, int24 tick, uint128 protocolFeesToken0, uint128 protocolFeesToken1)',
      'function slot0() view returns (uint160 sqrtPriceX96, int24 tick)',
    ],
    router: [
      'function exactInput((bytes path, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum)) payable returns (uint256)',
      'function multicall(bytes[] data) payable returns (bytes[])',
      'function unwrapWETH9(uint256 amountMinimum, address recipient) payable',
      'function refundETH() payable',
    ],
    // Uniswap V3 SwapRouter02 (no deadline field) and PancakeSwap V2: where some stock tokens trade
    uniRouter: [
      'function exactInput((bytes path, address recipient, uint256 amountIn, uint256 amountOutMinimum)) payable returns (uint256)',
      'function multicall(bytes[] data) payable returns (bytes[])',
      'function unwrapWETH9(uint256 amountMinimum, address recipient) payable',
    ],
    v2Router: [
      'function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[])',
      'function swapExactETHForTokens(uint256 amountOutMin, address[] path, address to, uint256 deadline) payable returns (uint256[])',
      'function swapExactTokensForETH(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) returns (uint256[])',
    ],
    quoter: [
      'function quoteExactInput(bytes path, uint256 amountIn) returns (uint256 amountOut, uint160[] sqrtPriceX96AfterList, uint32[] initializedTicksCrossedList, uint256 gasEstimate)',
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
  if (typeof module !== 'undefined') module.exports = ABI; else window.SHAO_ABI = ABI;
})();
