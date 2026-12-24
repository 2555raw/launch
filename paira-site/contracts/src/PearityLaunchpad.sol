// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title Pearity launchpad: tokens paired with on-chain Chinese stock tokens on BNB Chain.
/// @notice Each launch deploys a fixed-supply token, puts the whole supply into a PancakeSwap V3
/// pool against an allowlisted stock token (BABAB, JDon, TCENTx...), one-sided from the launch
/// price upward, and keeps the liquidity NFT in this contract forever: there is no function that
/// removes liquidity or moves the NFT. Pool fees can be collected by anyone and are split 50/50
/// between the creator and the treasury.
///
/// Post-quantum signature: every launch carries an ML-DSA-44 (FIPS 204) public key and a
/// signature over `launchHash`. This contract checks their sizes and records them in events so
/// anyone can verify them off-chain; it does NOT verify the lattice signature on-chain.

interface IERC20Min {
    function balanceOf(address) external view returns (uint256);
    function approve(address, uint256) external returns (bool);
}

interface IPancakeV3Factory {
    function getPool(address, address, uint24) external view returns (address);
    function createPool(address, address, uint24) external returns (address);
}

interface IPancakeV3Pool {
    function initialize(uint160 sqrtPriceX96) external;
    function swap(address recipient, bool zeroForOne, int256 amountSpecified, uint160 sqrtPriceLimitX96, bytes calldata data)
        external
        returns (int256 amount0, int256 amount1);
}

interface INonfungiblePositionManager {
    struct MintParams {
        address token0;
        address token1;
        uint24 fee;
        int24 tickLower;
        int24 tickUpper;
        uint256 amount0Desired;
        uint256 amount1Desired;
        uint256 amount0Min;
        uint256 amount1Min;
        address recipient;
        uint256 deadline;
    }

    struct CollectParams {
        uint256 tokenId;
        address recipient;
        uint128 amount0Max;
        uint128 amount1Max;
    }

    function mint(MintParams calldata) external payable returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1);
    function collect(CollectParams calldata) external payable returns (uint256 amount0, uint256 amount1);
}

/// @notice Fixed-supply ERC-20 minted once to the launchpad. No owner, no mint, no fees, no blacklist.
contract PearityToken {
    string public name;
    string public symbol;
    uint8 public constant decimals = 18;
    uint256 public immutable totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    constructor(string memory name_, string memory symbol_, uint256 supply, address to) {
        name = name_;
        symbol = symbol_;
        totalSupply = supply;
        balanceOf[to] = supply;
        emit Transfer(address(0), to, supply);
    }

    function approve(address spender, uint256 value) external returns (bool) {
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transfer(address to, uint256 value) external returns (bool) {
        _transfer(msg.sender, to, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        uint256 a = allowance[from][msg.sender];
        if (a != type(uint256).max) {
            require(a >= value, "allowance");
            unchecked { allowance[from][msg.sender] = a - value; }
        }
        _transfer(from, to, value);
        return true;
    }

    function _transfer(address from, address to, uint256 value) private {
        uint256 b = balanceOf[from];
        require(b >= value, "balance");
        unchecked {
            balanceOf[from] = b - value;
            balanceOf[to] += value;
        }
        emit Transfer(from, to, value);
    }
}

contract PearityLaunchpad {
    // ---- constants ----
    uint256 public constant SUPPLY = 1_000_000_000 ether;
    uint24 public constant POOL_FEE = 10_000; // 1%
    int24 public constant TICK_SPACING = 200;
    int24 public constant MAX_TICK = 887_200; // largest multiple of 200 within PancakeSwap V3's range
    uint256 public constant CREATOR_SHARE_BPS = 5_000;
    uint256 public constant MAX_LAUNCH_FEE = 0.05 ether;
    uint256 public constant PQ_PUBLIC_KEY_BYTES = 1_312; // ML-DSA-44
    uint256 public constant PQ_SIGNATURE_BYTES = 2_420; // ML-DSA-44
    address public constant DEAD = 0x000000000000000000000000000000000000dEaD;
    uint160 internal constant MIN_SQRT_RATIO_PLUS_ONE = 4_295_128_740;
    uint160 internal constant MAX_SQRT_RATIO_MINUS_ONE = 1461446703485210103287273052203988822378723970341;

    IPancakeV3Factory public immutable factory;
    INonfungiblePositionManager public immutable positionManager;

    // ---- admin ----
    address public owner;
    address public pendingOwner;
    address public treasury;
    uint256 public launchFee;
    mapping(address => bool) public isQuoteToken;

    // ---- launches ----
    struct Launch {
        address token;
        address quote;
        address pool;
        address creator;
        uint256 positionId;
        int24 launchTick; // tick of the launch price, quote per token, as if the token were token0
        uint64 createdAt;
        uint64 blockNumber; // where the Launched and PqSignature events are
        bytes32 launchHash;
        bytes32 pqKeyHash;
    }

    struct LaunchParams {
        string name;
        string symbol;
        address quote;
        int24 launchTick;
        uint160 sqrtPriceX96; // pool price at launch, in the pool's own token order
        uint256 initialBuy; // amount of quote token to spend in the same transaction (0 for none)
        bytes32 salt;
        string meta; // JSON with description and links, recorded in an event only
        bytes pqPublicKey;
        bytes pqSignature;
    }

    /// Payments that could not be sent (e.g. a stock token issuer froze the receiver). Claimable later.
    mapping(address => mapping(address => uint256)) public owed;
    /// Launch fees the treasury could not receive. Anyone can push them again with sweepFees().
    uint256 public unsentFees;

    Launch[] internal _launches;
    mapping(address => uint256) public launchIdPlusOne; // token => id + 1

    // ---- reentrancy and swap-callback context ----
    uint256 private _lock = 1;
    address private _cbPool;
    address private _cbPayer;
    address private _cbToken;
    uint256 private _cbMax;

    event Launched(
        uint256 indexed id, address indexed token, address indexed quote, address pool, address creator,
        int24 launchTick, uint256 positionId, bytes32 launchHash, bytes32 pqKeyHash
    );
    event PqSignature(uint256 indexed id, bytes publicKey, bytes signature);
    event LaunchMeta(uint256 indexed id, string meta);
    event InitialBuy(uint256 indexed id, address indexed buyer, uint256 quoteIn, uint256 tokensOut);
    event FeesCollected(uint256 indexed id, uint256 tokenAmount, uint256 quoteAmount, uint256 toCreatorToken, uint256 toCreatorQuote);
    event PaymentDeferred(address indexed token, address indexed to, uint256 amount);
    event Claimed(address indexed token, address indexed to, uint256 amount);
    event QuoteTokenSet(address indexed quote, bool allowed);
    event TreasurySet(address treasury);
    event LaunchFeeSet(uint256 fee);
    event OwnershipTransferStarted(address indexed from, address indexed to);
    event OwnershipTransferred(address indexed from, address indexed to);

    error NotOwner();
    error Reentrancy();
    error QuoteNotAllowed();
    error WrongFee();
    error BadName();
    error BadSymbol();
    error BadTick();
    error BadPqKey();
    error BadPqSignature();
    error PoolPriceMismatch();
    error NoLaunch();
    error BadCallback();
    error TransferFailed();
    error ZeroAddress();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrancy();
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor(address factory_, address positionManager_, address treasury_, uint256 launchFee_, address[] memory quotes) {
        if (factory_ == address(0) || positionManager_ == address(0) || treasury_ == address(0)) revert ZeroAddress();
        if (launchFee_ > MAX_LAUNCH_FEE) revert WrongFee();
        factory = IPancakeV3Factory(factory_);
        positionManager = INonfungiblePositionManager(positionManager_);
        owner = msg.sender;
        treasury = treasury_;
        launchFee = launchFee_;
        emit OwnershipTransferred(address(0), msg.sender);
        for (uint256 i; i < quotes.length; ++i) {
            isQuoteToken[quotes[i]] = true;
            emit QuoteTokenSet(quotes[i], true);
        }
    }

    // ================= launch =================

    /// @notice The hash the creator signs with ML-DSA-44. Binds every launch parameter to the
    /// chain, this contract and the sender, so a signature cannot be replayed elsewhere.
    function launchHash(address creator, LaunchParams calldata p) public view returns (bytes32) {
        return keccak256(
            abi.encode(
                block.chainid, address(this), creator, keccak256(bytes(p.name)), keccak256(bytes(p.symbol)), p.quote,
                p.launchTick, p.initialBuy, p.salt, keccak256(bytes(p.meta)), keccak256(p.pqPublicKey)
            )
        );
    }

    /// @notice Address the token of a launch will have, before it is made.
    function predictToken(address creator, string calldata name_, string calldata symbol_, bytes32 salt) external view returns (address) {
        bytes32 initHash = keccak256(abi.encodePacked(type(PearityToken).creationCode, abi.encode(name_, symbol_, SUPPLY, address(this))));
        return address(uint160(uint256(keccak256(abi.encodePacked(bytes1(0xff), address(this), keccak256(abi.encode(creator, salt)), initHash)))));
    }

    function launch(LaunchParams calldata p) external payable nonReentrant returns (uint256 id, address token) {
        if (!isQuoteToken[p.quote]) revert QuoteNotAllowed();
        if (msg.value != launchFee) revert WrongFee();
        uint256 nl = bytes(p.name).length;
        if (nl == 0 || nl > 64) revert BadName();
        uint256 sl = bytes(p.symbol).length;
        if (sl == 0 || sl > 10) revert BadSymbol();
        if (p.launchTick % TICK_SPACING != 0 || p.launchTick <= -MAX_TICK || p.launchTick >= MAX_TICK) revert BadTick();
        if (p.pqPublicKey.length != PQ_PUBLIC_KEY_BYTES) revert BadPqKey();
        if (p.pqSignature.length != PQ_SIGNATURE_BYTES) revert BadPqSignature();

        bytes32 lh = launchHash(msg.sender, p);

        token = address(new PearityToken{salt: keccak256(abi.encode(msg.sender, p.salt))}(p.name, p.symbol, SUPPLY, address(this)));
        bool tokenIs0 = token < p.quote;
        int24 poolTick = tokenIs0 ? p.launchTick : -p.launchTick;

        address pool = factory.getPool(token, p.quote, POOL_FEE);
        if (pool == address(0)) pool = factory.createPool(token, p.quote, POOL_FEE);
        (uint160 sqrtNow,) = _slot0(pool);
        if (sqrtNow == 0) IPancakeV3Pool(pool).initialize(p.sqrtPriceX96);
        (, int24 tickNow) = _slot0(pool);
        // The pool must sit at the launch price. Any mismatch (including a pool someone created
        // beforehand at another price) reverts; the creator retries with another salt.
        if (tickNow != poolTick && tickNow != poolTick - 1) revert PoolPriceMismatch();

        // Whole supply, one-sided: above the launch price when the token is token0, below it
        // (in pool terms) when the token is token1. Both mean "sold upward from the launch price".
        PearityToken(token).approve(address(positionManager), SUPPLY);
        (uint256 positionId,, uint256 used0, uint256 used1) = positionManager.mint(
            INonfungiblePositionManager.MintParams({
                token0: tokenIs0 ? token : p.quote,
                token1: tokenIs0 ? p.quote : token,
                fee: POOL_FEE,
                tickLower: tokenIs0 ? poolTick : -MAX_TICK,
                tickUpper: tokenIs0 ? MAX_TICK : poolTick,
                amount0Desired: tokenIs0 ? SUPPLY : 0,
                amount1Desired: tokenIs0 ? 0 : SUPPLY,
                amount0Min: 0,
                amount1Min: 0,
                recipient: address(this),
                deadline: block.timestamp
            })
        );
        PearityToken(token).approve(address(positionManager), 0);
        uint256 used = tokenIs0 ? used0 : used1;
        if (used < SUPPLY) PearityToken(token).transfer(DEAD, SUPPLY - used); // rounding dust, burned

        id = _launches.length;
        bytes32 pqKeyHash = keccak256(p.pqPublicKey);
        _launches.push(
            Launch({
                token: token,
                quote: p.quote,
                pool: pool,
                creator: msg.sender,
                positionId: positionId,
                launchTick: p.launchTick,
                createdAt: uint64(block.timestamp),
                blockNumber: uint64(block.number),
                launchHash: lh,
                pqKeyHash: pqKeyHash
            })
        );
        launchIdPlusOne[token] = id + 1;
        emit Launched(id, token, p.quote, pool, msg.sender, p.launchTick, positionId, lh, pqKeyHash);
        emit PqSignature(id, p.pqPublicKey, p.pqSignature);
        emit LaunchMeta(id, p.meta);

        if (p.initialBuy > 0) {
            uint256 got = _buy(pool, p.quote, token, !tokenIs0, p.initialBuy);
            emit InitialBuy(id, msg.sender, p.initialBuy, got);
        }

        if (msg.value > 0) {
            (bool sent,) = treasury.call{value: msg.value}("");
            if (!sent) unsentFees += msg.value; // a broken treasury must not stop launches
        }
    }

    /// @dev Swaps `amountIn` of quote for the token in the given pool, quote paid by msg.sender in
    /// the callback, tokens sent to msg.sender. Runs in the launch transaction, so nobody can trade
    /// in between.
    function _buy(address pool, address quote, address token, bool quoteIs0, uint256 amountIn) private returns (uint256 out) {
        _cbPool = pool;
        _cbPayer = msg.sender;
        _cbToken = quote;
        _cbMax = amountIn;
        uint256 before = PearityToken(token).balanceOf(msg.sender);
        IPancakeV3Pool(pool).swap(
            msg.sender, quoteIs0, int256(amountIn), quoteIs0 ? MIN_SQRT_RATIO_PLUS_ONE : MAX_SQRT_RATIO_MINUS_ONE, ""
        );
        _cbPool = address(0);
        _cbPayer = address(0);
        _cbToken = address(0);
        _cbMax = 0;
        out = PearityToken(token).balanceOf(msg.sender) - before;
    }

    function pancakeV3SwapCallback(int256 amount0Delta, int256 amount1Delta, bytes calldata) external {
        if (msg.sender != _cbPool || _cbPool == address(0)) revert BadCallback();
        uint256 owed;
        if (amount0Delta > 0) owed = uint256(amount0Delta);
        else if (amount1Delta > 0) owed = uint256(amount1Delta);
        else revert BadCallback();
        if (owed > _cbMax) revert BadCallback();
        _safeTransferFrom(_cbToken, _cbPayer, msg.sender, owed);
    }

    // ================= fees =================

    /// @notice Collects the pool fees of a launch's locked position. Anyone can call it; 50% goes
    /// to the creator, 50% to the treasury, in both the token and the stock token.
    function collectFees(uint256 id) external nonReentrant returns (uint256 tokenAmount, uint256 quoteAmount) {
        if (id >= _launches.length) revert NoLaunch();
        Launch memory l = _launches[id];
        (uint256 a0, uint256 a1) = positionManager.collect(
            INonfungiblePositionManager.CollectParams({
                tokenId: l.positionId,
                recipient: address(this),
                amount0Max: type(uint128).max,
                amount1Max: type(uint128).max
            })
        );
        bool tokenIs0 = l.token < l.quote;
        (tokenAmount, quoteAmount) = tokenIs0 ? (a0, a1) : (a1, a0);
        uint256 ct = tokenAmount * CREATOR_SHARE_BPS / 10_000;
        uint256 cq = quoteAmount * CREATOR_SHARE_BPS / 10_000;
        // Each payment is independent: if one receiver cannot be paid (frozen by the stock token's
        // issuer, for instance) its share is kept for it to claim and the others still go out.
        _pay(l.token, l.creator, ct);
        _pay(l.token, treasury, tokenAmount - ct);
        _pay(l.quote, l.creator, cq);
        _pay(l.quote, treasury, quoteAmount - cq);
        emit FeesCollected(id, tokenAmount, quoteAmount, ct, cq);
    }

    /// @notice Claims a payment that could not be sent earlier.
    function claim(address token) external nonReentrant returns (uint256 amount) {
        amount = owed[token][msg.sender];
        owed[token][msg.sender] = 0;
        if (amount > 0) _safeTransfer(token, msg.sender, amount);
        emit Claimed(token, msg.sender, amount);
    }

    /// @notice Sends launch fees that the treasury could not receive before.
    function sweepFees() external nonReentrant {
        uint256 v = unsentFees;
        unsentFees = 0;
        if (v > 0) _sendValue(treasury, v);
    }

    // ================= views =================

    function launchCount() external view returns (uint256) {
        return _launches.length;
    }

    function getLaunch(uint256 id) external view returns (Launch memory) {
        if (id >= _launches.length) revert NoLaunch();
        return _launches[id];
    }

    /// @notice Newest first, `count` launches starting `offset` from the newest.
    function getLaunches(uint256 offset, uint256 count) external view returns (Launch[] memory out) {
        uint256 n = _launches.length;
        if (offset >= n) return new Launch[](0);
        uint256 m = n - offset < count ? n - offset : count;
        out = new Launch[](m);
        for (uint256 i; i < m; ++i) out[i] = _launches[n - 1 - offset - i];
    }

    function onERC721Received(address, address, uint256, bytes calldata) external pure returns (bytes4) {
        return this.onERC721Received.selector;
    }

    // ================= admin =================
    // The owner can only change what future launches pair with and pay. There is no function
    // that touches an existing pool, position or token.

    function setQuoteToken(address quote, bool allowed) external onlyOwner {
        if (quote == address(0)) revert ZeroAddress();
        isQuoteToken[quote] = allowed;
        emit QuoteTokenSet(quote, allowed);
    }

    function setTreasury(address t) external onlyOwner {
        if (t == address(0)) revert ZeroAddress();
        treasury = t;
        emit TreasurySet(t);
    }

    function setLaunchFee(uint256 fee) external onlyOwner {
        if (fee > MAX_LAUNCH_FEE) revert WrongFee();
        launchFee = fee;
        emit LaunchFeeSet(fee);
    }

    function transferOwnership(address to) external onlyOwner {
        pendingOwner = to;
        emit OwnershipTransferStarted(owner, to);
    }

    function acceptOwnership() external {
        if (msg.sender != pendingOwner) revert NotOwner();
        emit OwnershipTransferred(owner, msg.sender);
        owner = msg.sender;
        pendingOwner = address(0);
    }

    // ================= internals =================

    function _slot0(address pool) private view returns (uint160 sqrtPriceX96, int24 tick) {
        (bool ok, bytes memory r) = pool.staticcall(abi.encodeWithSignature("slot0()"));
        require(ok && r.length >= 64, "slot0");
        (sqrtPriceX96, tick) = abi.decode(r, (uint160, int24));
    }

    function _pay(address t, address to, uint256 v) private {
        if (v == 0) return;
        (bool ok, bytes memory r) = t.call(abi.encodeWithSignature("transfer(address,uint256)", to, v));
        if (ok && (r.length == 0 ? t.code.length > 0 : (r.length == 32 && abi.decode(r, (bool))))) return;
        owed[t][to] += v;
        emit PaymentDeferred(t, to, v);
    }

    function _safeTransfer(address t, address to, uint256 v) private {
        (bool ok, bytes memory r) = t.call(abi.encodeWithSignature("transfer(address,uint256)", to, v));
        if (!ok || (r.length != 0 && !abi.decode(r, (bool)))) revert TransferFailed();
    }

    function _safeTransferFrom(address t, address from, address to, uint256 v) private {
        (bool ok, bytes memory r) = t.call(abi.encodeWithSignature("transferFrom(address,address,uint256)", from, to, v));
        if (!ok || (r.length != 0 && !abi.decode(r, (bool)))) revert TransferFailed();
    }

    function _sendValue(address to, uint256 v) private {
        (bool ok,) = to.call{value: v}("");
        if (!ok) revert TransferFailed();
    }
}
