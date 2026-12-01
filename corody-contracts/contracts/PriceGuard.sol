// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable2Step, Ownable} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @notice The read side of a Chainlink-style price feed. Pyth, RedStone and Chainlink all offer this interface.
interface IAggregatorV3 {
    function decimals() external view returns (uint8);
    function latestRoundData() external view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound);
}

/// @title PriceGuard
/// @notice USD prices for the assets an endowment holds, with a freshness check: a price older than its limit, or
/// zero or negative, reverts instead of being used. Prices come back with 18 decimals.
contract PriceGuard is Ownable2Step {
    struct Feed { IAggregatorV3 feed; uint32 maxAge; bool fixedOne; }
    mapping(address => Feed) public feeds;

    event FeedSet(address indexed asset, address feed, uint32 maxAge, bool fixedOne);

    error NoFeed(address asset);
    error StalePrice(address asset, uint256 updatedAt);
    error BadPrice(address asset, int256 answer);

    struct FeedInit { address asset; address feed; uint32 maxAge; bool fixedOne; }

    constructor(address owner_, FeedInit[] memory initial) Ownable(owner_) {
        for (uint256 i; i < initial.length; i++) _setFeed(initial[i].asset, initial[i].feed, initial[i].maxAge, initial[i].fixedOne);
    }

    /// @notice Set the feed for an asset. `fixedOne` prices it at exactly $1 (for USDC), with no feed.
    function setFeed(address asset, address feed, uint32 maxAge, bool fixedOne) external onlyOwner { _setFeed(asset, feed, maxAge, fixedOne); }

    function _setFeed(address asset, address feed, uint32 maxAge, bool fixedOne) internal {
        feeds[asset] = Feed(IAggregatorV3(feed), maxAge, fixedOne);
        emit FeedSet(asset, feed, maxAge, fixedOne);
    }

    /// @notice USD price of one whole unit of `asset`, 18 decimals.
    function price(address asset) public view returns (uint256) {
        Feed memory f = feeds[asset];
        if (f.fixedOne) return 1e18;
        if (address(f.feed) == address(0)) revert NoFeed(asset);
        (, int256 answer,, uint256 updatedAt,) = f.feed.latestRoundData();
        if (answer <= 0) revert BadPrice(asset, answer);
        if (block.timestamp > updatedAt + f.maxAge) revert StalePrice(asset, updatedAt);
        uint8 d = f.feed.decimals();
        return d <= 18 ? uint256(answer) * 10 ** (18 - d) : uint256(answer) / 10 ** (d - 18);
    }

    /// @notice USD value, 18 decimals, of `amount` base units of an asset with `assetDecimals`.
    function value(address asset, uint256 amount, uint8 assetDecimals) external view returns (uint256) {
        if (amount == 0) return 0;
        return amount * price(asset) / 10 ** assetDecimals;
    }
}
