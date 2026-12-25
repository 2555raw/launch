// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @dev Calls back into a target during transferFrom, to prove the vault's reentrancy guard holds.
contract ReentrantToken is ERC20 {
    address public target;
    bytes public payload;
    bool public attacked;
    bytes public lastRevert;

    constructor() ERC20("Reentrant", "RE") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function arm(address target_, bytes calldata payload_) external {
        target = target_;
        payload = payload_;
    }

    function transferFrom(address from, address to, uint256 value) public override returns (bool) {
        if (target != address(0) && !attacked) {
            attacked = true;
            (bool ok, bytes memory ret) = target.call(payload);
            require(!ok, "ReentrantToken: reentry succeeded");
            lastRevert = ret;
        }
        return super.transferFrom(from, to, value);
    }
}
