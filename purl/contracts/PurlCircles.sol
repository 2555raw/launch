// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title PURL Circles
/// @notice A membership registry for PURL circles on Robinhood Chain. It holds no tokens and
///         no NFTs: a circle's weight is read off-chain from its members' own Uniswap v3
///         positions, which never leave their wallets. Anyone can join one circle at a time.
contract PurlCircles {
    uint8 public constant CIRCLE_COUNT = 5;
    uint8 public constant MAX_MEMBERS = 32;

    /// @dev circle id + 1, so 0 means "in no circle".
    mapping(address => uint8) private _circleOf;
    mapping(uint8 => address[]) private _members;
    mapping(address => uint256) private _index;
    mapping(uint8 => address) public captain;

    event Joined(uint8 indexed circle, address indexed member);
    event Left(uint8 indexed circle, address indexed member);
    event CaptainChanged(uint8 indexed circle, address indexed captain);

    error UnknownCircle();
    error AlreadyInCircle();
    error NotInCircle();
    error CircleFull();

    function join(uint8 circle) external {
        if (circle >= CIRCLE_COUNT) revert UnknownCircle();
        if (_circleOf[msg.sender] != 0) revert AlreadyInCircle();
        address[] storage list = _members[circle];
        if (list.length >= MAX_MEMBERS) revert CircleFull();
        _index[msg.sender] = list.length;
        list.push(msg.sender);
        _circleOf[msg.sender] = circle + 1;
        emit Joined(circle, msg.sender);
        if (captain[circle] == address(0)) {
            captain[circle] = msg.sender;
            emit CaptainChanged(circle, msg.sender);
        }
    }

    function leave() external {
        uint8 stored = _circleOf[msg.sender];
        if (stored == 0) revert NotInCircle();
        uint8 circle = stored - 1;
        address[] storage list = _members[circle];
        uint256 i = _index[msg.sender];
        address last = list[list.length - 1];
        list[i] = last;
        _index[last] = i;
        list.pop();
        delete _index[msg.sender];
        delete _circleOf[msg.sender];
        emit Left(circle, msg.sender);
        if (captain[circle] == msg.sender) {
            address next = list.length > 0 ? list[0] : address(0);
            captain[circle] = next;
            emit CaptainChanged(circle, next);
        }
    }

    /// @return inCircle whether the account is in a circle, and which one.
    function circleOf(address account) external view returns (bool inCircle, uint8 circle) {
        uint8 stored = _circleOf[account];
        return stored == 0 ? (false, 0) : (true, stored - 1);
    }

    function members(uint8 circle) external view returns (address[] memory) {
        return _members[circle];
    }

    function memberCounts() external view returns (uint8[CIRCLE_COUNT] memory counts) {
        for (uint8 c = 0; c < CIRCLE_COUNT; c++) counts[c] = uint8(_members[c].length);
    }
}
