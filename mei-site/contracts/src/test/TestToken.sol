// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
/// Plain token for the tests only.
contract TestToken is ERC20 {
    constructor(string memory s) ERC20(s, s) { _mint(msg.sender, 1_000_000 ether); }
}
