// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Assetria Orders
/// @notice Limit orders for tokens on one Uniswap v3 deployment. An order says: swap `amountIn` of
///         `tokenIn` for at least `minOut` of `tokenOut` in the `fee` pool, before `expiresAt`.
///         The tokens stay in the owner's wallet until the order fills: at fill time the contract pulls
///         `amountIn + tip` from the owner's allowance, swaps `amountIn` in the pool, sends the output
///         straight to the owner and pays `tip` (in tokenIn) to whoever filled it.
/// @dev    Anyone may fill an order. The owner's protection is `minOut`, checked against the owner's own
///         balance after the swap, so a filler can never make an order fill below its limit. There is no
///         admin, no owner, no upgrade and no pause: nobody can move a user's tokens except through a fill
///         the user signed for, and the owner can cancel at any time or revoke the allowance.
///         Not audited.
interface IERC20 {
    function balanceOf(address account) external view returns (uint256);
}

interface IUniswapV3Factory {
    function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address);
}

interface IUniswapV3Pool {
    function swap(address recipient, bool zeroForOne, int256 amountSpecified, uint160 sqrtPriceLimitX96, bytes calldata data)
        external
        returns (int256 amount0, int256 amount1);
}

contract AssetriaOrders {
    enum Status { None, Open, Filled, Cancelled }

    struct Order {
        address owner;
        uint40 expiresAt;
        uint24 fee;
        Status status;
        address tokenIn;
        address tokenOut;
        uint128 amountIn;
        uint128 minOut;
        uint128 tip;
        uint128 received;
    }

    uint160 private constant MIN_SQRT_RATIO = 4295128739;
    uint160 private constant MAX_SQRT_RATIO = 1461446703485210103287273052203988822378723970342;
    uint256 public constant MAX_TIP_BPS = 500; // a tip can be at most 5% of the order

    IUniswapV3Factory public immutable factory;

    uint256 public orderCount;
    mapping(uint256 => Order) public orders;
    mapping(address => uint256[]) private _ordersOf;

    // Set only for the length of a fill: the pool allowed to call back, and who pays it.
    address private _pool;
    address private _payer;
    uint256 private _locked = 1;

    event Placed(uint256 indexed id, address indexed owner, address tokenIn, address tokenOut, uint24 fee, uint256 amountIn, uint256 minOut, uint256 tip, uint40 expiresAt);
    event Cancelled(uint256 indexed id, address indexed owner);
    event Filled(uint256 indexed id, address indexed owner, address indexed filler, uint256 amountIn, uint256 amountOut, uint256 tip);

    error Invalid();
    error NotOwner();
    error NotOpen();
    error Expired();
    error NoPool();
    error BelowLimit(uint256 received, uint256 minOut);
    error TransferFailed();
    error BadCallback();
    error Locked();

    modifier nonReentrant() {
        if (_locked != 1) revert Locked();
        _locked = 2;
        _;
        _locked = 1;
    }

    constructor(address factory_) {
        if (factory_ == address(0)) revert Invalid();
        factory = IUniswapV3Factory(factory_);
    }

    /// @notice Places an order. Approve this contract for `amountIn + tip` of `tokenIn` for it to fill.
    function place(address tokenIn, address tokenOut, uint24 fee, uint128 amountIn, uint128 minOut, uint128 tip, uint40 expiresAt)
        external
        returns (uint256 id)
    {
        if (tokenIn == tokenOut || tokenIn == address(0) || tokenOut == address(0)) revert Invalid();
        if (amountIn == 0 || minOut == 0) revert Invalid();
        if (uint256(tip) * 10_000 > uint256(amountIn) * MAX_TIP_BPS) revert Invalid();
        if (expiresAt != 0 && expiresAt <= block.timestamp) revert Expired();
        if (factory.getPool(tokenIn, tokenOut, fee) == address(0)) revert NoPool();
        id = ++orderCount;
        orders[id] = Order({
            owner: msg.sender,
            expiresAt: expiresAt,
            fee: fee,
            status: Status.Open,
            tokenIn: tokenIn,
            tokenOut: tokenOut,
            amountIn: amountIn,
            minOut: minOut,
            tip: tip,
            received: 0
        });
        _ordersOf[msg.sender].push(id);
        emit Placed(id, msg.sender, tokenIn, tokenOut, fee, amountIn, minOut, tip, expiresAt);
    }

    /// @notice Cancels an open order. Only its owner can.
    function cancel(uint256 id) external {
        Order storage o = orders[id];
        if (o.owner != msg.sender) revert NotOwner();
        if (o.status != Status.Open) revert NotOpen();
        o.status = Status.Cancelled;
        emit Cancelled(id, msg.sender);
    }

    /// @notice Fills an open order if the pool pays at least its limit. Reverts, changing nothing, otherwise.
    function fill(uint256 id) external nonReentrant returns (uint256 amountOut) {
        Order storage o = orders[id];
        if (o.status != Status.Open) revert NotOpen();
        if (o.expiresAt != 0 && block.timestamp > o.expiresAt) revert Expired();
        o.status = Status.Filled; // effects before interactions; a revert below undoes it

        address owner = o.owner;
        address tokenIn = o.tokenIn;
        address tokenOut = o.tokenOut;
        uint256 amountIn = o.amountIn;
        uint256 tip = o.tip;

        address pool = factory.getPool(tokenIn, tokenOut, o.fee);
        if (pool == address(0)) revert NoPool();

        if (tip != 0) _transferFrom(tokenIn, owner, msg.sender, tip);

        uint256 before = IERC20(tokenOut).balanceOf(owner);
        bool zeroForOne = tokenIn < tokenOut;
        _pool = pool;
        _payer = owner;
        IUniswapV3Pool(pool).swap(owner, zeroForOne, int256(amountIn), zeroForOne ? MIN_SQRT_RATIO + 1 : MAX_SQRT_RATIO - 1, abi.encode(tokenIn));
        _pool = address(0);
        _payer = address(0);

        amountOut = IERC20(tokenOut).balanceOf(owner) - before;
        if (amountOut < o.minOut) revert BelowLimit(amountOut, o.minOut);
        o.received = uint128(amountOut);
        emit Filled(id, owner, msg.sender, amountIn, amountOut, tip);
    }

    /// @dev Uniswap v3 asks for what the swap owes; only the pool of the fill in progress may ask, and
    ///      it is paid straight from the order owner's allowance, never from this contract.
    function uniswapV3SwapCallback(int256 amount0Delta, int256 amount1Delta, bytes calldata data) external {
        if (msg.sender != _pool || _pool == address(0)) revert BadCallback();
        address tokenIn = abi.decode(data, (address));
        uint256 owed = amount0Delta > 0 ? uint256(amount0Delta) : uint256(amount1Delta);
        _transferFrom(tokenIn, _payer, msg.sender, owed);
    }

    function ordersOf(address owner) external view returns (uint256[] memory) {
        return _ordersOf[owner];
    }

    function _transferFrom(address token, address from, address to, uint256 amount) private {
        (bool ok, bytes memory ret) = token.call(abi.encodeWithSelector(0x23b872dd, from, to, amount));
        if (!ok || (ret.length != 0 && !abi.decode(ret, (bool)))) revert TransferFailed();
    }
}
