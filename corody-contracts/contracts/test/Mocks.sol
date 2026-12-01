// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// Test-only tokens and feeds. Never deployed to mainnet.
contract MockToken is ERC20 {
    uint8 private immutable dec;
    constructor(string memory n, string memory s, uint8 d) ERC20(n, s) { dec = d; }
    function decimals() public view override returns (uint8) { return dec; }
    function mint(address to, uint256 a) external { _mint(to, a); }
}

contract MockWrappedNative is ERC20 {
    constructor() ERC20("Wrapped HYPE", "WHYPE") {}
    function deposit() external payable { _mint(msg.sender, msg.value); }
    function withdraw(uint256 a) external { _burn(msg.sender, a); payable(msg.sender).transfer(a); }
}

contract MockFeed {
    int256 public answer; uint256 public updatedAt; uint8 public immutable decimals;
    constructor(int256 a, uint8 d) { answer = a; updatedAt = block.timestamp; decimals = d; }
    function set(int256 a) external { answer = a; updatedAt = block.timestamp; }
    function setUpdatedAt(uint256 t) external { updatedAt = t; }
    function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80) { return (1, answer, updatedAt, updatedAt, 1); }
}

/// A stand-in for the aggregator router: takes `amountIn` of tokenIn from the caller and mints `out` of a MockToken to `to`.
contract MockRouter {
    function swap(address tokenIn, uint256 amountIn, address tokenOut, uint256 out, address to) external {
        ERC20(tokenIn).transferFrom(msg.sender, address(this), amountIn);
        MockToken(tokenOut).mint(to, out);
    }
}
