// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

interface ILaunchpad {
    function buy(address token, uint256 minTokensOut) external payable;
    function sell(address token, uint256 amount, uint256 minBNBOut) external;
    function withdrawFees() external;
}

interface IERC20Min {
    function approve(address, uint256) external returns (bool);
    function balanceOf(address) external view returns (uint256);
}

/// Test only: tries to re-enter the launchpad when it receives BNB.
contract Reenter {
    ILaunchpad public immutable lp;
    address public token;
    uint256 public attempts;
    uint256 public successes;

    constructor(address lp_) { lp = ILaunchpad(lp_); }

    function attackBuy(address token_) external payable {
        token = token_;
        lp.buy{value: msg.value}(token_, 0);
    }

    function attackSell(address token_) external {
        token = token_;
        uint256 bal = IERC20Min(token_).balanceOf(address(this));
        IERC20Min(token_).approve(address(lp), type(uint256).max);
        lp.sell(token_, bal / 2, 0);
    }

    receive() external payable {
        if (attempts > 0 || token == address(0)) return;
        attempts++;
        uint256 bal = IERC20Min(token).balanceOf(address(this));
        try lp.sell(token, bal / 4, 0) { successes++; } catch {}
        try lp.buy{value: 1 ether}(token, 0) { successes++; } catch {}
        try lp.withdrawFees() { successes++; } catch {}
    }
}
