// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {PearityLaunchpad} from "../src/PearityLaunchpad.sol";
import {TimelockController} from "../src/Timelock.sol";

/// The deployed launchpad handed to a timelock controlled by a Safe (here an ordinary address).
contract TimelockTest is Test {
    PearityLaunchpad constant LP = PearityLaunchpad(0x475c98c8842D10d78012F87D20Ef342BEFDE0a6c);
    uint256 constant DELAY = 48 hours;
    address safe = makeAddr("safe");
    address stranger = makeAddr("stranger");
    TimelockController tl;
    address owner;

    function setUp() public {
        vm.createSelectFork("bsc");
        owner = LP.owner();
        address[] memory s = new address[](1);
        s[0] = safe;
        tl = new TimelockController(DELAY, s, s, address(0));
    }

    function _handOver() internal {
        vm.prank(owner);
        LP.transferOwnership(address(tl));
        bytes memory data = abi.encodeCall(PearityLaunchpad.acceptOwnership, ());
        vm.prank(safe);
        tl.schedule(address(LP), 0, data, bytes32(0), bytes32(0), DELAY);
        vm.warp(block.timestamp + DELAY);
        vm.prank(safe);
        tl.execute(address(LP), 0, data, bytes32(0), bytes32(0));
    }

    function test_handOverToTimelock() public {
        _handOver();
        assertEq(LP.owner(), address(tl));
        assertEq(LP.pendingOwner(), address(0));
        // the old owner has no power left
        vm.prank(owner);
        vm.expectRevert(PearityLaunchpad.NotOwner.selector);
        LP.setLaunchFee(0.01 ether);
    }

    function test_changesWaitTheDelay() public {
        _handOver();
        bytes memory data = abi.encodeCall(PearityLaunchpad.setLaunchFee, (0.01 ether));
        vm.prank(safe);
        tl.schedule(address(LP), 0, data, bytes32(0), bytes32("fee"), DELAY);
        // too early
        vm.warp(block.timestamp + DELAY - 1);
        vm.prank(safe);
        vm.expectRevert();
        tl.execute(address(LP), 0, data, bytes32(0), bytes32("fee"));
        // on time
        vm.warp(block.timestamp + 1);
        vm.prank(safe);
        tl.execute(address(LP), 0, data, bytes32(0), bytes32("fee"));
        assertEq(LP.launchFee(), 0.01 ether);
    }

    function test_onlyTheSafeCanPropose() public {
        bytes memory data = abi.encodeCall(PearityLaunchpad.setLaunchFee, (0));
        vm.prank(stranger);
        vm.expectRevert();
        tl.schedule(address(LP), 0, data, bytes32(0), bytes32(0), DELAY);
    }

    function test_delayCannotBeShortenedWithoutWaiting() public {
        bytes memory data = abi.encodeCall(TimelockController.updateDelay, (0));
        vm.prank(safe);
        vm.expectRevert(); // only the timelock itself may call updateDelay
        tl.updateDelay(0);
        vm.prank(safe);
        vm.expectRevert(); // scheduling below the minimum delay is refused
        tl.schedule(address(tl), 0, data, bytes32(0), bytes32(0), 1 hours);
    }
}
