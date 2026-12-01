// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable2Step, Ownable} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @title PushFeed
/// @notice A price feed with the Chainlink read interface, written by a keeper. Elysium has no public oracle yet, so
/// the keeper posts HYPE's mark price from Hyperliquid. This is a trust point: the updater can post a wrong price.
/// To limit it, one update may move the price by at most `maxMoveBps`; a larger move needs the owner (a timelock or
/// multisig). PriceGuard rejects the price when it is older than its limit. Replace with a public oracle when one exists.
contract PushFeed is Ownable2Step {
    uint8 public immutable decimals;
    string public description;
    address public updater;
    uint16 public maxMoveBps;            // per update, for the updater

    uint80 public roundId;
    int256 public answer;
    uint256 public updatedAt;

    event Updater(address updater);
    event MaxMove(uint16 bps);
    event Posted(uint80 indexed roundId, int256 answer, uint256 updatedAt, address by);

    error NotUpdater();
    error BadAnswer();
    error MoveTooLarge(int256 from, int256 to);

    constructor(address owner_, address updater_, uint8 decimals_, string memory description_, uint16 maxMoveBps_, int256 firstAnswer)
        Ownable(owner_)
    {
        updater = updater_; decimals = decimals_; description = description_; maxMoveBps = maxMoveBps_;
        if (firstAnswer > 0) { answer = firstAnswer; updatedAt = block.timestamp; roundId = 1; emit Posted(1, firstAnswer, block.timestamp, msg.sender); }
    }

    function setUpdater(address u) external onlyOwner { updater = u; emit Updater(u); }
    function setMaxMove(uint16 bps) external onlyOwner { maxMoveBps = bps; emit MaxMove(bps); }

    /// @notice The keeper posts a new price. The first price, and any move past the limit, must come from the owner.
    function post(int256 a) external {
        bool isOwner = msg.sender == owner();
        if (msg.sender != updater && !isOwner) revert NotUpdater();
        if (a <= 0) revert BadAnswer();
        if (!isOwner) {
            if (answer == 0) revert MoveTooLarge(0, a);
            int256 diff = a > answer ? a - answer : answer - a;
            if (diff * 10_000 > answer * int256(uint256(maxMoveBps))) revert MoveTooLarge(answer, a);
        }
        answer = a; updatedAt = block.timestamp; roundId++;
        emit Posted(roundId, a, block.timestamp, msg.sender);
    }

    function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80) {
        return (roundId, answer, updatedAt, updatedAt, roundId);
    }
}
