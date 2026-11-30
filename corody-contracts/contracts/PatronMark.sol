// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";

/// @title PatronMark
/// @notice A non-transferable mark for each patron of each agent: one per (agent, patron), minted by that agent's
/// endowment on the first gift of a dollar or more. It records who backed whom; it carries no claim on any funds.
contract PatronMark is ERC721 {
    address public immutable factory;
    uint256 public nextId = 1;
    mapping(address => bool) public isMinter;                     // endowments, set by the factory
    mapping(uint256 => mapping(address => uint256)) public markOf; // agentId => patron => tokenId
    mapping(uint256 => uint256) public agentOfMark;                 // tokenId => agentId

    event Minter(address indexed endowment);
    event Marked(uint256 indexed agentId, address indexed patron, uint256 tokenId);

    error OnlyFactory();
    error OnlyMinter();
    error Soulbound();

    constructor(address factory_) ERC721("Corody Patron Mark", "PATRON") { factory = factory_; }

    function addMinter(address endowment) external {
        if (msg.sender != factory) revert OnlyFactory();
        isMinter[endowment] = true;
        emit Minter(endowment);
    }

    /// @notice Mint the mark if this patron has none for this agent. Returns the token id either way.
    function mark(uint256 agentId, address patron) external returns (uint256 id) {
        if (!isMinter[msg.sender]) revert OnlyMinter();
        id = markOf[agentId][patron];
        if (id != 0) return id;
        id = nextId++;
        markOf[agentId][patron] = id;
        agentOfMark[id] = agentId;
        _mint(patron, id);
        emit Marked(agentId, patron, id);
    }

    /// @dev Marks can be minted, never moved.
    function _update(address to, uint256 tokenId, address auth) internal override returns (address from) {
        from = _ownerOf(tokenId);
        if (from != address(0) && to != address(0)) revert Soulbound();
        return super._update(to, tokenId, auth);
    }
}
