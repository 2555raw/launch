// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/*
  SHAO stock-paired launchpad (PancakeSwap V3).

  Every launch:
    1. deploys a fixed-supply ERC-20 (1,000,000,000 tokens, no owner, no mint, no tax);
    2. creates a new 1% PancakeSwap V3 pool TOKEN / STOCK, where STOCK is an allow-listed
       on-chain tokenized stock, initialised exactly at the launch price;
    3. puts the whole supply into one single-sided position that starts at the launch price
       and runs to the top of the price range.

  Consequences:
    - No liquidity of this launch exists below the launch price: every token in circulation
      was bought from the position at or above it, so selling everything back returns the
      price to the launch price and no lower (the "floor").
    - The position NFT is owned by this contract, which has no function that transfers it,
      decreases its liquidity or burns it: the liquidity is locked forever.
    - Anyone may call collect(); the 1% swap fees the position earned are paid out 50% to the
      token's creator and 50% to the treasury, in both the token and the stock.
*/

interface IV3Factory {
    function getPool(address a, address b, uint24 fee) external view returns (address);
    function feeAmountTickSpacing(uint24 fee) external view returns (int24);
}

interface INonfungiblePositionManager {
    struct MintParams {
        address token0; address token1; uint24 fee; int24 tickLower; int24 tickUpper;
        uint256 amount0Desired; uint256 amount1Desired; uint256 amount0Min; uint256 amount1Min;
        address recipient; uint256 deadline;
    }
    struct CollectParams { uint256 tokenId; address recipient; uint128 amount0Max; uint128 amount1Max; }
    function factory() external view returns (address);
    function createAndInitializePoolIfNecessary(address token0, address token1, uint24 fee, uint160 sqrtPriceX96)
        external payable returns (address pool);
    function mint(MintParams calldata p) external payable
        returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1);
    function collect(CollectParams calldata p) external payable returns (uint256 amount0, uint256 amount1);
}

interface ISwapRouter {
    struct ExactInputParams { bytes path; address recipient; uint256 deadline; uint256 amountIn; uint256 amountOutMinimum; }
    function exactInput(ExactInputParams calldata p) external payable returns (uint256 amountOut);
}

contract ShaoStockToken is ERC20 {
    string public metaURI;
    address public immutable stock;
    constructor(string memory n, string memory s, string memory uri, address stock_, uint256 supply) ERC20(n, s) {
        metaURI = uri; stock = stock_;
        _mint(msg.sender, supply);
    }
}

contract ShaoStockLaunchpad is Ownable2Step, ReentrancyGuard, IERC721Receiver {
    using SafeERC20 for IERC20;

    uint24 public constant FEE = 10000;               // 1% pool
    int24 public constant SPACING = 200;              // tick spacing of the 1% tier
    int24 public constant MAX_TICK = 887200;          // largest usable tick for spacing 200
    uint256 public constant SUPPLY = 1_000_000_000 ether;
    uint256 public constant MAX_LAUNCH_FEE = 0.05 ether;
    address private constant DEAD = 0x000000000000000000000000000000000000dEaD;

    INonfungiblePositionManager public immutable npm;
    IV3Factory public immutable factory;
    ISwapRouter public immutable router;
    address public immutable wbnb;

    address public treasury;
    uint256 public launchFee;

    struct Stock { bool enabled; int24 startTick; }   // startTick: price in stock per token, as a tick
    mapping(address => Stock) public stocks;
    address[] public stockList;
    mapping(address => bool) public listed;

    struct Launch { address creator; address stock; address pool; uint256 tokenId; int24 floorTick; bool tokenIs0; }
    mapping(address => Launch) public launches;
    address[] public allTokens;

    event StockSet(address indexed stock, bool enabled, int24 startTick);
    event Launched(address indexed token, address indexed creator, address indexed stock, address pool, uint256 tokenId,
        int24 floorTick, bool tokenIs0); // name, symbol and metaURI are stored on the token
    event InitialBuy(address indexed token, address indexed buyer, uint256 bnbIn, uint256 tokensOut);
    event FeesCollected(address indexed token, uint256 tokenToCreator, uint256 stockToCreator, uint256 tokenToTreasury, uint256 stockToTreasury);
    event CreatorChanged(address indexed token, address creator);
    event LaunchFeeSet(uint256 fee);
    event TreasurySet(address treasury);

    error BadStock(); error BadTick(); error FeeTooLow(); error PoolExists(); error BadPath(); error NotCreator();
    error ZeroAddress(); error FeeTooHigh(); error NotNpm(); error Unknown();

    constructor(address npm_, address router_, address treasury_, uint256 launchFee_) Ownable(msg.sender) {
        if (npm_ == address(0) || router_ == address(0) || treasury_ == address(0)) revert ZeroAddress();
        if (launchFee_ > MAX_LAUNCH_FEE) revert FeeTooHigh();
        npm = INonfungiblePositionManager(npm_);
        factory = IV3Factory(INonfungiblePositionManager(npm_).factory());
        if (factory.feeAmountTickSpacing(FEE) != SPACING) revert BadTick();
        router = ISwapRouter(router_);
        wbnb = _weth(npm_);
        treasury = treasury_;
        launchFee = launchFee_;
    }

    function _weth(address npm_) private view returns (address w) {
        (bool ok, bytes memory r) = npm_.staticcall(abi.encodeWithSignature("WETH9()"));
        if (!ok || r.length != 32) revert ZeroAddress();
        w = abi.decode(r, (address));
    }

    // ---------------------------------------------------------------- launch

    /// @param quotePath PancakeSwap V3 path from WBNB to `stock` used to spend the BNB sent above
    ///        the launch fee on an initial buy (empty when no initial buy). The final hop to the new
    ///        token is appended by the contract.
    function launch(string calldata name, string calldata symbol, string calldata metaURI, address stock,
        bytes32 salt, bytes calldata quotePath, uint256 minTokensOut) external payable nonReentrant returns (address token)
    {
        Stock memory st = stocks[stock];
        if (!st.enabled) revert BadStock();
        if (msg.value < launchFee) revert FeeTooLow();

        token = address(new ShaoStockToken{salt: keccak256(abi.encode(msg.sender, salt, block.number))}(
            name, symbol, metaURI, stock, SUPPLY));
        // A pool for a not-yet-deployed address can be created and initialised by anyone at any price.
        // Refuse it: the launch then reverts and can be retried with another salt.
        if (factory.getPool(token, stock, FEE) != address(0)) revert PoolExists();

        Launch memory l = _seed(token, stock, st.startTick);
        launches[token] = l;
        allTokens.push(token);
        emit Launched(token, msg.sender, stock, l.pool, l.tokenId, l.floorTick, l.tokenIs0);

        if (launchFee > 0) _sendBNB(treasury, launchFee);
        if (msg.value > launchFee) _initialBuy(token, stock, msg.value - launchFee, quotePath, minTokensOut);
    }

    function _seed(address token, address stock, int24 startTick) private returns (Launch memory l) {
        l.creator = msg.sender; l.stock = stock; l.floorTick = startTick;
        l.tokenIs0 = token < stock;
        (address t0, address t1) = l.tokenIs0 ? (token, stock) : (stock, token);
        // Pool price is token1 per token0; startTick is stock per token.
        (int24 lower, int24 upper) = l.tokenIs0 ? (startTick, MAX_TICK) : (-MAX_TICK, -startTick);
        l.pool = npm.createAndInitializePoolIfNecessary(t0, t1, FEE, getSqrtRatioAtTick(l.tokenIs0 ? lower : upper));

        IERC20(token).forceApprove(address(npm), SUPPLY);
        uint256 a0; uint256 a1;
        (l.tokenId,, a0, a1) = npm.mint(INonfungiblePositionManager.MintParams({
            token0: t0, token1: t1, fee: FEE, tickLower: lower, tickUpper: upper,
            amount0Desired: l.tokenIs0 ? SUPPLY : 0, amount1Desired: l.tokenIs0 ? 0 : SUPPLY,
            amount0Min: 0, amount1Min: 0, recipient: address(this), deadline: block.timestamp
        }));
        // The position must hold the token only; rounding dust is burned.
        if ((l.tokenIs0 ? a1 : a0) != 0) revert BadTick();
        uint256 dust = IERC20(token).balanceOf(address(this));
        if (dust > 0) IERC20(token).safeTransfer(DEAD, dust);
    }

    function _initialBuy(address token, address stock, uint256 amount, bytes calldata quotePath, uint256 minOut) private {
        if (quotePath.length < 43 || (quotePath.length - 20) % 23 != 0) revert BadPath();
        if (address(bytes20(quotePath[:20])) != wbnb || address(bytes20(quotePath[quotePath.length - 20:])) != stock) revert BadPath();
        uint256 out = router.exactInput{value: amount}(ISwapRouter.ExactInputParams({
            path: bytes.concat(quotePath, bytes3(FEE), bytes20(token)),
            recipient: msg.sender, deadline: block.timestamp, amountIn: amount, amountOutMinimum: minOut
        }));
        emit InitialBuy(token, msg.sender, amount, out);
    }

    // ---------------------------------------------------------------- fees

    /// Anyone may trigger it. Pays the swap fees earned so far 50/50 to the creator and the treasury.
    function collect(address token) external nonReentrant returns (uint256 amtToken, uint256 amtStock) {
        Launch memory l = launches[token];
        if (l.creator == address(0)) revert Unknown();
        (uint256 a0, uint256 a1) = npm.collect(INonfungiblePositionManager.CollectParams(
            l.tokenId, address(this), type(uint128).max, type(uint128).max));
        (amtToken, amtStock) = l.tokenIs0 ? (a0, a1) : (a1, a0);
        uint256 ct = amtToken / 2; uint256 cs = amtStock / 2;
        if (ct > 0) IERC20(token).safeTransfer(l.creator, ct);
        if (cs > 0) IERC20(l.stock).safeTransfer(l.creator, cs);
        if (amtToken - ct > 0) IERC20(token).safeTransfer(treasury, amtToken - ct);
        if (amtStock - cs > 0) IERC20(l.stock).safeTransfer(treasury, amtStock - cs);
        emit FeesCollected(token, ct, cs, amtToken - ct, amtStock - cs);
    }

    function setCreator(address token, address creator) external {
        if (launches[token].creator != msg.sender) revert NotCreator();
        if (creator == address(0)) revert ZeroAddress();
        launches[token].creator = creator;
        emit CreatorChanged(token, creator);
    }

    // ---------------------------------------------------------------- admin (cannot touch positions)

    function setStock(address stock, bool enabled, int24 startTick) external onlyOwner {
        if (stock == address(0)) revert ZeroAddress();
        if (startTick % SPACING != 0 || startTick <= -MAX_TICK || startTick >= MAX_TICK) revert BadTick();
        if (!listed[stock]) { listed[stock] = true; stockList.push(stock); }
        stocks[stock] = Stock(enabled, startTick);
        emit StockSet(stock, enabled, startTick);
    }

    function setLaunchFee(uint256 fee) external onlyOwner {
        if (fee > MAX_LAUNCH_FEE) revert FeeTooHigh();
        launchFee = fee; emit LaunchFeeSet(fee);
    }

    function setTreasury(address t) external onlyOwner {
        if (t == address(0)) revert ZeroAddress();
        treasury = t; emit TreasurySet(t);
    }

    // ---------------------------------------------------------------- views

    function stockCount() external view returns (uint256) { return stockList.length; }
    function tokenCount() external view returns (uint256) { return allTokens.length; }

    function onERC721Received(address, address, uint256, bytes calldata) external view returns (bytes4) {
        if (msg.sender != address(npm)) revert NotNpm();
        return IERC721Receiver.onERC721Received.selector;
    }

    function _sendBNB(address to, uint256 v) private {
        (bool ok,) = to.call{value: v}("");
        require(ok, "BNB");
    }

    /// sqrt(1.0001^tick) * 2^96, the same value the pool and position manager use.
    function getSqrtRatioAtTick(int24 tick) public pure returns (uint160) {
        unchecked {
            uint256 a = tick < 0 ? uint256(-int256(tick)) : uint256(int256(tick));
            require(a <= 887272, "T");
            uint256 r = a & 0x1 != 0 ? 0xfffcb933bd6fad37aa2d162d1a594001 : 0x100000000000000000000000000000000;
            if (a & 0x2 != 0) r = (r * 0xfff97272373d413259a46990580e213a) >> 128;
            if (a & 0x4 != 0) r = (r * 0xfff2e50f5f656932ef12357cf3c7fdcc) >> 128;
            if (a & 0x8 != 0) r = (r * 0xffe5caca7e10e4e61c3624eaa0941cd0) >> 128;
            if (a & 0x10 != 0) r = (r * 0xffcb9843d60f6159c9db58835c926644) >> 128;
            if (a & 0x20 != 0) r = (r * 0xff973b41fa98c081472e6896dfb254c0) >> 128;
            if (a & 0x40 != 0) r = (r * 0xff2ea16466c96a3843ec78b326b52861) >> 128;
            if (a & 0x80 != 0) r = (r * 0xfe5dee046a99a2a811c461f1969c3053) >> 128;
            if (a & 0x100 != 0) r = (r * 0xfcbe86c7900a88aedcffc83b479aa3a4) >> 128;
            if (a & 0x200 != 0) r = (r * 0xf987a7253ac413176f2b074cf7815e54) >> 128;
            if (a & 0x400 != 0) r = (r * 0xf3392b0822b70005940c7a398e4b70f3) >> 128;
            if (a & 0x800 != 0) r = (r * 0xe7159475a2c29b7443b29c7fa6e889d9) >> 128;
            if (a & 0x1000 != 0) r = (r * 0xd097f3bdfd2022b8845ad8f792aa5825) >> 128;
            if (a & 0x2000 != 0) r = (r * 0xa9f746462d870fdf8a65dc1f90e061e5) >> 128;
            if (a & 0x4000 != 0) r = (r * 0x70d869a156d2a1b890bb3df62baf32f7) >> 128;
            if (a & 0x8000 != 0) r = (r * 0x31be135f97d08fd981231505542fcfa6) >> 128;
            if (a & 0x10000 != 0) r = (r * 0x9aa508b5b7a84e1c677de54f3e99bc9) >> 128;
            if (a & 0x20000 != 0) r = (r * 0x5d6af8dedb81196699c329225ee604) >> 128;
            if (a & 0x40000 != 0) r = (r * 0x2216e584f5fa1ea926041bedfe98) >> 128;
            if (a & 0x80000 != 0) r = (r * 0x48a170391f7dc42444e8fa2) >> 128;
            if (tick > 0) r = type(uint256).max / r;
            return uint160((r >> 32) + (r % (1 << 32) == 0 ? 0 : 1));
        }
    }

    receive() external payable { revert(); }
}
