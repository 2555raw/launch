// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// Pulls OpenZeppelin's audited TimelockController (v5.1.0) into the build, unchanged, so it can be
/// deployed as the launchpad's owner: every owner action then waits `minDelay` in public before it runs.
/// Relative import on purpose: a global remapping would change PearityLaunchpad's build metadata.
import {TimelockController} from "../lib/openzeppelin-contracts/contracts/governance/TimelockController.sol";
