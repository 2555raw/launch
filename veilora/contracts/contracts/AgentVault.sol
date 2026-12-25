// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IPancakeRouter02, IWBNB} from "./interfaces/IPancakeRouter02.sol";
import {AggregatorV3Interface} from "./interfaces/AggregatorV3Interface.sol";

/// @title AgentVault
/// @notice A vault owned by one person that an automated trading agent may trade inside, and only trade.
///
/// What the agent can do: swap between tokens the owner allowed, on the one router fixed at deployment,
/// within a per-trade size, a rolling 24 hour volume and a slippage bound the owner set. The slippage
/// bound is checked against the pool's quote and against independent price feeds (Chainlink) the owner
/// chose, so moving the pool's price inside the same block cannot widen it. The output of
/// every swap is sent to this vault; the recipient is not a parameter, so the agent cannot route funds out.
///
/// What the agent cannot do: withdraw, transfer, approve anything but the router for the exact trade size,
/// change any limit, extend its own permission, or unpause the vault.
///
/// What the owner can do at any time, paused or not: withdraw everything, revoke the agent, change limits.
///
/// This vault is not private. Every deposit, swap and withdrawal is a public BNB Chain transaction.
contract AgentVault is Ownable2Step, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant BPS = 10_000;
    /// @notice The highest swap fee any vault can carry: 0.5%.
    uint256 public constant MAX_FEE_BPS = 50;
    /// @notice The loosest slippage bound an owner can allow: 10%.
    uint256 public constant MAX_SLIPPAGE_BPS = 1_000;
    uint256 public constant WINDOW = 1 days;
    uint256 public constant MAX_PATH = 3;
    /// @notice The longest a price may go without an update before swaps stop: one day.
    uint256 public constant MAX_FEED_AGE = 1 days;

    struct PriceFeed {
        AggregatorV3Interface feed; // TOKEN / USD
        uint32 maxAge; // seconds since the feed's last update after which its price is refused
    }

    struct TokenConfig {
        bool allowed;
        uint128 maxTrade; // largest single trade, in this token's units, when it is the token sold
        uint128 maxDaily; // largest volume sold of this token per window
        uint64 windowStart;
        uint128 spentInWindow;
    }

    IPancakeRouter02 public immutable router;
    address public immutable wbnb;
    /// @notice Fee terms are fixed when the vault is created; nobody can raise them later.
    address public immutable feeRecipient;
    uint256 public immutable feeBps;

    address public agent;
    uint64 public agentExpiry;
    uint256 public maxSlippageBps;

    mapping(address token => TokenConfig) public tokenConfig;
    mapping(address token => PriceFeed) public priceFeed;

    event Deposited(address indexed from, address indexed token, uint256 amount);
    event Withdrawn(address indexed token, address indexed to, uint256 amount);
    event AgentSet(address indexed agent, uint64 expiry);
    event AgentRevoked(address indexed agent);
    event TokenConfigured(address indexed token, bool allowed, uint128 maxTrade, uint128 maxDaily);
    event MaxSlippageSet(uint256 bps);
    event PriceFeedSet(address indexed token, address indexed feed, uint32 maxAge);
    event Swapped(
        address indexed agent,
        address indexed tokenIn,
        address indexed tokenOut,
        uint256 amountIn,
        uint256 amountOut,
        uint256 fee
    );

    error NotAgent();
    error AgentExpired();
    error InvalidAddress();
    error InvalidExpiry();
    error InvalidPath();
    error TokenNotAllowed(address token);
    error TradeTooLarge(uint256 amountIn, uint256 maxTrade);
    error DailyLimitExceeded(uint256 wouldSpend, uint256 maxDaily);
    error SlippageTooLoose(uint256 minAmountOut, uint256 floor);
    error InvalidSlippage();
    error NoPriceFeed(address token);
    error StalePrice(address token, uint256 updatedAt);
    error BadPrice(address token);
    error InvalidMaxAge();
    error BelowOraclePrice(uint256 minAmountOut, uint256 floor);
    error InvalidFee();
    error ZeroAmount();
    error NativeTransferFailed();
    error RenounceDisabled();

    modifier onlyAgent() {
        if (msg.sender != agent) revert NotAgent();
        if (block.timestamp >= agentExpiry) revert AgentExpired();
        _;
    }

    constructor(
        address initialOwner,
        IPancakeRouter02 router_,
        address feeRecipient_,
        uint256 feeBps_,
        uint256 maxSlippageBps_
    ) Ownable(initialOwner) {
        if (address(router_) == address(0)) revert InvalidAddress();
        if (feeBps_ > MAX_FEE_BPS) revert InvalidFee();
        if (feeBps_ > 0 && feeRecipient_ == address(0)) revert InvalidAddress();
        if (maxSlippageBps_ > MAX_SLIPPAGE_BPS) revert InvalidSlippage();
        router = router_;
        wbnb = router_.WETH();
        feeRecipient = feeRecipient_;
        feeBps = feeBps_;
        maxSlippageBps = maxSlippageBps_;
        emit MaxSlippageSet(maxSlippageBps_);
    }

    // ----------------------------------------------------------------- deposits

    /// @notice Native BNB sent here is wrapped to WBNB, the form the router trades.
    receive() external payable {
        if (msg.sender == wbnb) return; // WBNB paying out an unwrap
        IWBNB(wbnb).deposit{value: msg.value}();
        emit Deposited(msg.sender, wbnb, msg.value);
    }

    function depositToken(address token, uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        uint256 before = IERC20(token).balanceOf(address(this));
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        emit Deposited(msg.sender, token, IERC20(token).balanceOf(address(this)) - before);
    }

    // ------------------------------------------------------- owner: withdrawals

    /// @notice Works while paused: pausing stops the agent, never the owner.
    function withdraw(address token, uint256 amount, address to) external onlyOwner nonReentrant {
        if (to == address(0)) revert InvalidAddress();
        if (amount == 0) revert ZeroAmount();
        IERC20(token).safeTransfer(to, amount);
        emit Withdrawn(token, to, amount);
    }

    /// @notice Unwraps WBNB and sends native BNB.
    function withdrawBNB(uint256 amount, address payable to) external onlyOwner nonReentrant {
        if (to == address(0)) revert InvalidAddress();
        if (amount == 0) revert ZeroAmount();
        IWBNB(wbnb).withdraw(amount);
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert NativeTransferFailed();
        emit Withdrawn(address(0), to, amount);
    }

    // ------------------------------------------------------ owner: permissions

    function setAgent(address agent_, uint64 expiry) external onlyOwner {
        if (agent_ == address(0) || agent_ == owner()) revert InvalidAddress();
        if (expiry <= block.timestamp) revert InvalidExpiry();
        agent = agent_;
        agentExpiry = expiry;
        emit AgentSet(agent_, expiry);
    }

    function revokeAgent() external onlyOwner {
        address old = agent;
        agent = address(0);
        agentExpiry = 0;
        emit AgentRevoked(old);
    }

    function configureToken(address token, bool allowed, uint128 maxTrade, uint128 maxDaily) external onlyOwner {
        if (token == address(0)) revert InvalidAddress();
        TokenConfig storage cfg = tokenConfig[token];
        cfg.allowed = allowed;
        cfg.maxTrade = maxTrade;
        cfg.maxDaily = maxDaily;
        emit TokenConfigured(token, allowed, maxTrade, maxDaily);
    }

    /// @notice Sets the TOKEN / USD feed swaps into or out of `token` are checked against. A zero `feed`
    /// removes it, which stops the agent trading that token in or out.
    function setPriceFeed(address token, AggregatorV3Interface feed, uint32 maxAge) external onlyOwner {
        if (token == address(0)) revert InvalidAddress();
        if (address(feed) == address(0)) {
            delete priceFeed[token];
            emit PriceFeedSet(token, address(0), 0);
            return;
        }
        if (maxAge == 0 || maxAge > MAX_FEED_AGE) revert InvalidMaxAge();
        priceFeed[token] = PriceFeed(feed, maxAge);
        _price(token); // refuse a feed that does not answer with a fresh, positive price now
        emit PriceFeedSet(token, address(feed), maxAge);
    }

    function setMaxSlippageBps(uint256 bps) external onlyOwner {
        if (bps > MAX_SLIPPAGE_BPS) revert InvalidSlippage();
        maxSlippageBps = bps;
        emit MaxSlippageSet(bps);
    }

    /// @notice The owner or the agent can stop trading; only the owner can resume it.
    function pause() external {
        if (msg.sender != owner() && msg.sender != agent) revert NotAgent();
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    /// @dev A vault without an owner would lock its funds for good.
    function renounceOwnership() public pure override {
        revert RenounceDisabled();
    }

    // ------------------------------------------------------------- agent: trade

    /// @notice Sell exactly `amountIn` of path[0] for path[path.length - 1], into this vault.
    /// @param minAmountOut Must sit within maxSlippageBps of the router's own quote for this trade.
    function agentSwap(address[] calldata path, uint256 amountIn, uint256 minAmountOut, uint256 deadline)
        external
        onlyAgent
        whenNotPaused
        nonReentrant
        returns (uint256 netOut)
    {
        _checkPath(path);
        if (amountIn == 0) revert ZeroAmount();

        TokenConfig storage cfg = tokenConfig[path[0]];
        if (amountIn > cfg.maxTrade) revert TradeTooLarge(amountIn, cfg.maxTrade);
        _consumeDaily(cfg, amountIn);
        _checkSlippage(path, amountIn, minAmountOut);

        address tokenOut = path[path.length - 1];
        _checkOracle(path[0], tokenOut, amountIn, minAmountOut);
        uint256 received = _swap(path, amountIn, minAmountOut, deadline);
        uint256 fee = (received * feeBps) / BPS;
        if (fee > 0) IERC20(tokenOut).safeTransfer(feeRecipient, fee);
        netOut = received - fee;
        emit Swapped(msg.sender, path[0], tokenOut, amountIn, netOut, fee);
    }

    /// @dev Every token on the path must be allowed and appear once: no loops back through a pool.
    function _checkPath(address[] calldata path) private view {
        uint256 len = path.length;
        if (len < 2 || len > MAX_PATH) revert InvalidPath();
        for (uint256 i; i < len; ++i) {
            if (!tokenConfig[path[i]].allowed) revert TokenNotAllowed(path[i]);
            for (uint256 j; j < i; ++j) {
                if (path[i] == path[j]) revert InvalidPath();
            }
        }
    }

    /// @dev The agent's minimum must sit within maxSlippageBps of the router's quote for this exact trade.
    function _checkSlippage(address[] calldata path, uint256 amountIn, uint256 minAmountOut) private view {
        uint256[] memory quote = router.getAmountsOut(amountIn, path);
        uint256 floor = (quote[path.length - 1] * (BPS - maxSlippageBps)) / BPS;
        if (minAmountOut < floor) revert SlippageTooLoose(minAmountOut, floor);
    }

    /// @dev The agent's minimum must also sit within maxSlippageBps of what the price feeds say the trade
    /// is worth. The router then refuses to pay out less than that minimum, so a pool pushed off its
    /// price in the same block makes the swap revert instead of filling at the pushed price.
    function _checkOracle(address tokenIn, address tokenOut, uint256 amountIn, uint256 minAmountOut) private view {
        uint256 floor = (oracleAmountOut(tokenIn, tokenOut, amountIn) * (BPS - maxSlippageBps)) / BPS;
        if (minAmountOut < floor) revert BelowOraclePrice(minAmountOut, floor);
    }

    /// @dev A feed's price and decimals, refused when missing, non-positive or older than its maxAge.
    function _price(address token) private view returns (uint256 price, uint256 feedDecimals) {
        PriceFeed memory f = priceFeed[token];
        if (address(f.feed) == address(0)) revert NoPriceFeed(token);
        (, int256 answer,, uint256 updatedAt,) = f.feed.latestRoundData();
        if (answer <= 0) revert BadPrice(token);
        if (updatedAt > block.timestamp || block.timestamp - updatedAt > f.maxAge) revert StalePrice(token, updatedAt);
        return (uint256(answer), f.feed.decimals());
    }

    /// @dev The recipient is this vault, always. The approval is exact and reset after the call.
    function _swap(address[] calldata path, uint256 amountIn, uint256 minAmountOut, uint256 deadline)
        private
        returns (uint256 received)
    {
        IERC20 tokenIn = IERC20(path[0]);
        IERC20 tokenOut = IERC20(path[path.length - 1]);
        uint256 before = tokenOut.balanceOf(address(this));
        tokenIn.forceApprove(address(router), amountIn);
        router.swapExactTokensForTokensSupportingFeeOnTransferTokens(
            amountIn, minAmountOut, path, address(this), deadline
        );
        tokenIn.forceApprove(address(router), 0);
        received = tokenOut.balanceOf(address(this)) - before;
    }

    // ------------------------------------------------------------------- views

    /// @notice What `amountIn` of `tokenIn` is worth in `tokenOut` at the price feeds' prices.
    function oracleAmountOut(address tokenIn, address tokenOut, uint256 amountIn) public view returns (uint256) {
        (uint256 pIn, uint256 fIn) = _price(tokenIn);
        (uint256 pOut, uint256 fOut) = _price(tokenOut);
        uint256 dIn = IERC20Metadata(tokenIn).decimals();
        uint256 dOut = IERC20Metadata(tokenOut).decimals();
        // amountIn / 10^dIn * pIn / 10^fIn = USD value; out = value * 10^fOut / pOut * 10^dOut
        return Math.mulDiv(amountIn, pIn * 10 ** (dOut + fOut), pOut * 10 ** (dIn + fIn));
    }

    function agentActive() external view returns (bool) {
        return agent != address(0) && block.timestamp < agentExpiry && !paused();
    }

    /// @notice How much of `token` the agent may still sell in the current window.
    function remainingDaily(address token) external view returns (uint256) {
        TokenConfig storage cfg = tokenConfig[token];
        if (block.timestamp >= uint256(cfg.windowStart) + WINDOW) return cfg.maxDaily;
        return cfg.spentInWindow >= cfg.maxDaily ? 0 : cfg.maxDaily - cfg.spentInWindow;
    }

    function _consumeDaily(TokenConfig storage cfg, uint256 amountIn) private {
        if (block.timestamp >= uint256(cfg.windowStart) + WINDOW) {
            cfg.windowStart = uint64(block.timestamp);
            cfg.spentInWindow = 0;
        }
        uint256 wouldSpend = uint256(cfg.spentInWindow) + amountIn;
        if (wouldSpend > cfg.maxDaily) revert DailyLimitExceeded(wouldSpend, cfg.maxDaily);
        cfg.spentInWindow = uint128(wouldSpend);
    }
}
