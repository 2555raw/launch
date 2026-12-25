// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

interface IMintable {
    function mint(address to, uint256 amount) external;
}

/// @dev A V2-shaped router with fixed rates. `deliveredBps` lets a test make the swap pay out less than
/// it quoted, the way a fee-on-transfer token or a price move between quote and swap would.
contract MockRouter {
    address public immutable WETH;
    mapping(address => mapping(address => uint256)) public rate; // 1e18 = 1:1
    uint256 public deliveredBps = 10_000;
    address public lastRecipient;

    constructor(address weth) {
        WETH = weth;
    }

    function setRate(address a, address b, uint256 r) external {
        rate[a][b] = r;
    }

    function setDeliveredBps(uint256 bps) external {
        deliveredBps = bps;
    }

    function getAmountsOut(uint256 amountIn, address[] calldata path) public view returns (uint256[] memory amounts) {
        amounts = new uint256[](path.length);
        amounts[0] = amountIn;
        for (uint256 i = 1; i < path.length; ++i) {
            uint256 r = rate[path[i - 1]][path[i]];
            require(r > 0, "MockRouter: no pair");
            amounts[i] = (amounts[i - 1] * r) / 1e18;
        }
    }

    function swapExactTokensForTokensSupportingFeeOnTransferTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external {
        require(block.timestamp <= deadline, "MockRouter: EXPIRED");
        IERC20(path[0]).transferFrom(msg.sender, address(this), amountIn);
        uint256[] memory amounts = getAmountsOut(amountIn, path);
        uint256 out = (amounts[amounts.length - 1] * deliveredBps) / 10_000;
        require(out >= amountOutMin, "MockRouter: INSUFFICIENT_OUTPUT_AMOUNT");
        lastRecipient = to;
        IMintable(path[path.length - 1]).mint(to, out);
    }
}
