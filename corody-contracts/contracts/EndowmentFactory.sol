// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import {Ownable2Step, Ownable} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Endowment} from "./Endowment.sol";
import {MandateAccount} from "./MandateAccount.sol";
import {PatronMark} from "./PatronMark.sol";

interface IAgentRegistry { function ownerOf(uint256 agentId) external view returns (address); }

/// @title EndowmentFactory
/// @notice Opens one endowment and one mandate per agent, as cheap clones of audited implementations. Only the agent's
/// owner can open them. The factory's owner (a timelock) can change the treasury that receives the 1% fee, and nothing
/// else: it cannot touch any endowment's funds.
contract EndowmentFactory is Ownable2Step {
    address public immutable endowmentImpl;
    address public immutable mandateImpl;
    PatronMark public immutable patronMark;
    address public immutable registry;
    address public immutable usdc;
    address public immutable principal;
    address public immutable priceGuard;
    address public immutable wrappedNative;
    address public immutable swapRouter;
    address public treasury;

    mapping(uint256 => address) public endowmentOf;
    mapping(uint256 => address) public mandateOf;

    event Opened(uint256 indexed agentId, address endowment, address mandate, uint256 rateBps);
    event Treasury(address treasury);

    error NotAgentOwner();
    error AlreadyOpen();

    constructor(address owner_, address registry_, address usdc_, address principal_, address priceGuard_, address wrappedNative_, address swapRouter_, address treasury_)
        Ownable(owner_)
    {
        endowmentImpl = address(new Endowment());
        mandateImpl = address(new MandateAccount());
        patronMark = new PatronMark(address(this));
        registry = registry_; usdc = usdc_; principal = principal_; priceGuard = priceGuard_; wrappedNative = wrappedNative_; swapRouter = swapRouter_;
        treasury = treasury_;
        emit Treasury(treasury_);
    }

    struct Limits { uint256 perPayment; uint256 perDay; uint256 perMonth; uint256 approvalAbove; }

    /// @notice Open the endowment and mandate for an agent you own.
    function open(uint256 agentId, uint256 rateBps, address agentKey, Limits calldata l) external returns (address endowment, address mandate) {
        if (IAgentRegistry(registry).ownerOf(agentId) != msg.sender) revert NotAgentOwner();
        if (endowmentOf[agentId] != address(0)) revert AlreadyOpen();
        bytes32 salt = bytes32(agentId);
        mandate = Clones.cloneDeterministic(mandateImpl, salt);
        MandateAccount(mandate).initialize(registry, agentId, usdc, agentKey, l.perPayment, l.perDay, l.perMonth, l.approvalAbove);
        endowment = Clones.cloneDeterministic(endowmentImpl, salt);
        Endowment(payable(endowment)).initialize(Endowment.Init({
            registry: registry, agentId: agentId, mandate: mandate, usdc: usdc, principal: principal, priceGuard: priceGuard,
            patronMark: address(patronMark), wrappedNative: wrappedNative, treasury: treasury, rateBps: rateBps, swapRouter: swapRouter }));
        patronMark.addMinter(endowment);
        endowmentOf[agentId] = endowment; mandateOf[agentId] = mandate;
        emit Opened(agentId, endowment, mandate, rateBps);
    }

    /// @notice Where an agent's endowment and mandate live, opened or not.
    function addressesOf(uint256 agentId) external view returns (address endowment, address mandate) {
        endowment = Clones.predictDeterministicAddress(endowmentImpl, bytes32(agentId));
        mandate = Clones.predictDeterministicAddress(mandateImpl, bytes32(agentId));
    }

    /// @notice New endowments send their fee here. Endowments already open keep the treasury they started with.
    function setTreasury(address t) external onlyOwner { treasury = t; emit Treasury(t); }
}
