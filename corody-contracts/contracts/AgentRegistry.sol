// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC721URIStorage} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";

/// @title AgentRegistry
/// @notice Identity for AI agents, in the shape of ERC-8004's identity registry: each agent is an ERC-721 token whose
/// owner controls the agent, and whose URI points to the agent's card (name, endpoints, keys).
/// Corody reads ownership from here, so transferring the token moves control of the agent's endowment and mandate.
contract AgentRegistry is ERC721URIStorage {
    uint256 public nextAgentId = 1;

    event Registered(uint256 indexed agentId, address indexed owner, string agentURI);
    event AgentURIUpdated(uint256 indexed agentId, string agentURI);

    error NotAgentOwner();

    constructor() ERC721("Corody Agent", "AGENT") {}

    /// @notice Register a new agent owned by the caller.
    function register(string calldata agentURI) external returns (uint256 agentId) {
        agentId = nextAgentId++;
        _mint(msg.sender, agentId);   // not _safeMint: smart accounts (Safes, EIP-7702 wallets) may own agents without a receiver hook
        _setTokenURI(agentId, agentURI);
        emit Registered(agentId, msg.sender, agentURI);
    }

    /// @notice Point the agent at a new card.
    function setAgentURI(uint256 agentId, string calldata agentURI) external {
        if (ownerOf(agentId) != msg.sender) revert NotAgentOwner();
        _setTokenURI(agentId, agentURI);
        emit AgentURIUpdated(agentId, agentURI);
    }

    function exists(uint256 agentId) external view returns (bool) {
        return _ownerOf(agentId) != address(0);
    }
}
