// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {AgentVault} from "./AgentVault.sol";
import {IPancakeRouter02} from "./interfaces/IPancakeRouter02.sol";

/// @title AgentVaultFactory
/// @notice Deploys one AgentVault per call, owned by the caller. The factory admin can only change the fee
/// terms that future vaults are created with, capped at AgentVault.MAX_FEE_BPS. Existing vaults keep the
/// terms they were born with, and the admin has no power over any vault or its funds.
contract AgentVaultFactory is Ownable2Step {
    IPancakeRouter02 public immutable router;
    address public feeRecipient;
    uint256 public feeBps;

    mapping(address owner => address[]) private _vaults;
    mapping(address vault => bool) public isVault;

    event VaultCreated(address indexed owner, address indexed vault, uint256 feeBps);
    event FeeTermsSet(address indexed feeRecipient, uint256 feeBps);

    error InvalidFee();
    error InvalidAddress();

    constructor(address admin, IPancakeRouter02 router_, address feeRecipient_, uint256 feeBps_) Ownable(admin) {
        if (address(router_) == address(0)) revert InvalidAddress();
        router = router_;
        _setFeeTerms(feeRecipient_, feeBps_);
    }

    function createVault(uint256 maxSlippageBps) external returns (AgentVault vault) {
        vault = new AgentVault(msg.sender, router, feeRecipient, feeBps, maxSlippageBps);
        _vaults[msg.sender].push(address(vault));
        isVault[address(vault)] = true;
        emit VaultCreated(msg.sender, address(vault), feeBps);
    }

    function setFeeTerms(address feeRecipient_, uint256 feeBps_) external onlyOwner {
        _setFeeTerms(feeRecipient_, feeBps_);
    }

    function vaultsOf(address owner_) external view returns (address[] memory) {
        return _vaults[owner_];
    }

    function _setFeeTerms(address feeRecipient_, uint256 feeBps_) private {
        if (feeBps_ > 50) revert InvalidFee();
        if (feeBps_ > 0 && feeRecipient_ == address(0)) revert InvalidAddress();
        feeRecipient = feeRecipient_;
        feeBps = feeBps_;
        emit FeeTermsSet(feeRecipient_, feeBps_);
    }
}
