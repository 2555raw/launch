// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @notice The subset of the PancakeSwap V2 router (a Uniswap V2 fork) that AgentVault calls.
interface IPancakeRouter02 {
    function WETH() external view returns (address);

    function getAmountsOut(uint256 amountIn, address[] calldata path) external view returns (uint256[] memory amounts);

    function swapExactTokensForTokensSupportingFeeOnTransferTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external;
}

interface IWBNB {
    function deposit() external payable;

    function withdraw(uint256 amount) external;
}
