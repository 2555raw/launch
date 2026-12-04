// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title Token created on the SHAO launchpad.
/// @notice Fixed supply, minted once to the launchpad. No owner, no mint, no tax.
/// Until the token graduates, nobody but the launchpad can send tokens to its
/// PancakeSwap pair, so no one can seed that pool at a price of their choosing.
contract ShaoToken is ERC20 {
    address public immutable launchpad;
    address public pair;
    string public metaURI;
    bool public graduated;

    error PoolLocked();
    error OnlyLaunchpad();

    constructor(string memory name_, string memory symbol_, string memory metaURI_, uint256 supply)
        ERC20(name_, symbol_)
    {
        launchpad = msg.sender;
        metaURI = metaURI_;
        _mint(msg.sender, supply);
    }

    /// @notice Set once by the launchpad, right after it creates the pool.
    function initPair(address pair_) external {
        if (msg.sender != launchpad || pair != address(0) || pair_ == address(0)) revert OnlyLaunchpad();
        pair = pair_;
    }

    /// @notice Called once by the launchpad when the curve sells out.
    function setGraduated() external {
        if (msg.sender != launchpad) revert OnlyLaunchpad();
        graduated = true;
    }

    function _update(address from, address to, uint256 value) internal override {
        if (!graduated && to == pair && from != launchpad) revert PoolLocked();
        super._update(from, to, value);
    }
}
