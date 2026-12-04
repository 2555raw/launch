// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

interface IPancakeRouter {
    function WETH() external pure returns (address);
    function getAmountsOut(uint256 amountIn, address[] calldata path) external view returns (uint256[] memory);
    function swapExactETHForTokensSupportingFeeOnTransferTokens(uint256 amountOutMin, address[] calldata path, address to, uint256 deadline) external payable;
    function swapExactTokensForETHSupportingFeeOnTransferTokens(uint256 amountIn, uint256 amountOutMin, address[] calldata path, address to, uint256 deadline) external;
}

/// @title SHAO basket router
/// @notice Buys every token of an index basket in one transaction, split by the
/// basket's weights, through PancakeSwap. The tokens go straight to the buyer:
/// the router never holds them. Selling does the reverse.
contract ShaoBasketRouter is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Basket {
        address[] tokens;
        address[] bridges;   // address(0): token/WBNB pool; otherwise WBNB -> bridge -> token
        uint16[] weights;    // basis points, sum 10 000
        bool active;
    }

    uint256 public constant MAX_FEE_BPS = 100;   // 1 %
    IPancakeRouter public immutable router;
    address public immutable wbnb;
    address public treasury;
    uint256 public feeBps;
    uint256 public feesAccrued;
    mapping(bytes32 => Basket) private baskets;

    event BasketSet(bytes32 indexed id, address[] tokens, address[] bridges, uint16[] weights, bool active);
    event Bought(bytes32 indexed id, address indexed buyer, uint256 bnb, uint256 fee);
    event FeeSet(uint256 feeBps);
    event TreasurySet(address treasury);
    event Sold(bytes32 indexed id, address indexed seller, uint256 bnb, uint256 fee);

    error BadParams();
    error Inactive();
    error Slippage();
    error TransferFailed();

    constructor(address router_, address treasury_, uint256 feeBps_) Ownable(msg.sender) {
        if (router_ == address(0) || treasury_ == address(0) || feeBps_ > MAX_FEE_BPS) revert BadParams();
        router = IPancakeRouter(router_);
        wbnb = IPancakeRouter(router_).WETH();
        treasury = treasury_;
        feeBps = feeBps_;
    }

    /// Only the PancakeSwap router sends BNB here (sale proceeds), so BNB sent by
    /// mistake is refused instead of getting stuck.
    receive() external payable {
        if (msg.sender != address(router)) revert BadParams();
    }

    function setBasket(bytes32 id, address[] calldata tokens, address[] calldata bridges, uint16[] calldata weights, bool active)
        external onlyOwner
    {
        uint256 n = tokens.length;
        if (n == 0 || n > 20 || bridges.length != n || weights.length != n) revert BadParams();
        uint256 sum;
        for (uint256 i; i < n; ++i) {
            if (tokens[i] == address(0) || weights[i] == 0) revert BadParams();
            sum += weights[i];
        }
        if (sum != 10_000) revert BadParams();
        baskets[id] = Basket(tokens, bridges, weights, active);
        emit BasketSet(id, tokens, bridges, weights, active);
    }

    function setFee(uint256 feeBps_) external onlyOwner {
        if (feeBps_ > MAX_FEE_BPS) revert BadParams();
        feeBps = feeBps_;
        emit FeeSet(feeBps_);
    }

    function setTreasury(address treasury_) external onlyOwner {
        if (treasury_ == address(0)) revert BadParams();
        treasury = treasury_;
        emit TreasurySet(treasury_);
    }

    function getBasket(bytes32 id) external view returns (address[] memory, address[] memory, uint16[] memory, bool) {
        Basket storage b = baskets[id];
        return (b.tokens, b.bridges, b.weights, b.active);
    }

    /// @notice What each part of a buy of `value` BNB would get right now (before slippage).
    function quoteBuy(bytes32 id, uint256 value) external view returns (uint256[] memory outs) {
        Basket storage b = _active(id);
        uint256 net = value - value * feeBps / 10_000;
        outs = new uint256[](b.tokens.length);
        for (uint256 i; i < outs.length; ++i) {
            uint256[] memory a = router.getAmountsOut(_part(net, b, i), _pathIn(b, i));
            outs[i] = a[a.length - 1];
        }
    }

    function buy(bytes32 id, uint256[] calldata minOuts, uint256 deadline) external payable nonReentrant {
        Basket storage b = _active(id);
        uint256 n = b.tokens.length;
        if (minOuts.length != n || msg.value == 0) revert BadParams();
        uint256 fee = msg.value * feeBps / 10_000;
        uint256 net = msg.value - fee;
        feesAccrued += fee;
        for (uint256 i; i < n; ++i) {
            router.swapExactETHForTokensSupportingFeeOnTransferTokens{value: _part(net, b, i)}(minOuts[i], _pathIn(b, i), msg.sender, deadline);
        }
        emit Bought(id, msg.sender, msg.value, fee);
    }

    /// @param amounts how much of each basket token to sell (0 skips it); approve them first
    function sell(bytes32 id, uint256[] calldata amounts, uint256 minBNBOut, uint256 deadline) external nonReentrant {
        Basket storage b = baskets[id];
        uint256 n = b.tokens.length;
        if (n == 0 || amounts.length != n) revert BadParams();
        uint256 before = address(this).balance;
        for (uint256 i; i < n; ++i) {
            if (amounts[i] == 0) continue;
            IERC20 tk = IERC20(b.tokens[i]);
            uint256 b0 = tk.balanceOf(address(this));
            tk.safeTransferFrom(msg.sender, address(this), amounts[i]);
            uint256 got = tk.balanceOf(address(this)) - b0;
            tk.forceApprove(address(router), got);
            router.swapExactTokensForETHSupportingFeeOnTransferTokens(got, 0, _pathOut(b, i), address(this), deadline);
        }
        uint256 gross = address(this).balance - before;
        uint256 fee = gross * feeBps / 10_000;
        uint256 out = gross - fee;
        if (out < minBNBOut) revert Slippage();
        feesAccrued += fee;
        emit Sold(id, msg.sender, out, fee);
        (bool ok,) = msg.sender.call{value: out}("");
        if (!ok) revert TransferFailed();
    }

    function withdrawFees() external nonReentrant {
        uint256 amt = feesAccrued;
        feesAccrued = 0;
        (bool ok,) = treasury.call{value: amt}("");
        if (!ok) revert TransferFailed();
    }

    function _active(bytes32 id) private view returns (Basket storage b) {
        b = baskets[id];
        if (!b.active) revert Inactive();
    }

    function _part(uint256 net, Basket storage b, uint256 i) private view returns (uint256 v) {
        if (i + 1 < b.tokens.length) return net * b.weights[i] / 10_000;
        uint256 used;
        for (uint256 j; j < i; ++j) used += net * b.weights[j] / 10_000;
        return net - used;
    }

    function _pathIn(Basket storage b, uint256 i) private view returns (address[] memory p) {
        if (b.bridges[i] == address(0)) { p = new address[](2); p[0] = wbnb; p[1] = b.tokens[i]; }
        else { p = new address[](3); p[0] = wbnb; p[1] = b.bridges[i]; p[2] = b.tokens[i]; }
    }

    function _pathOut(Basket storage b, uint256 i) private view returns (address[] memory p) {
        if (b.bridges[i] == address(0)) { p = new address[](2); p[0] = b.tokens[i]; p[1] = wbnb; }
        else { p = new address[](3); p[0] = b.tokens[i]; p[1] = b.bridges[i]; p[2] = wbnb; }
    }
}
