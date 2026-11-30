// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Initializable} from "@openzeppelin/contracts/proxy/utils/Initializable.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";

interface IAgentOwner { function ownerOf(uint256 agentId) external view returns (address); }

/// @title MandateAccount
/// @notice The account an agent spends from. Its owner (whoever owns the agent in the registry) sets the limits;
/// the agent's key can pay only inside them. Payments above a threshold wait for the owner's approval.
/// Funds are a single token, USDC, which arrives from the endowment's draw or from direct deposits.
contract MandateAccount is Initializable, ReentrancyGuardTransient {
    using SafeERC20 for IERC20;

    IAgentOwner public registry;
    uint256 public agentId;
    IERC20 public token;

    address public agentKey;            // the key the agent signs with; may pay inside the limits
    uint256 public perPayment;          // cap per payment, token units
    uint256 public perDay;              // cap per UTC day
    uint256 public perMonth;            // cap per 30-day window
    uint256 public approvalAbove;       // payments above this wait for the owner; 0 means none wait
    bool public allowlistOn;            // when on, only allowed recipients can be paid
    bool public paused;

    mapping(address => bool) public allowed;
    mapping(uint256 => uint256) public spentOnDay;     // day index => spent
    mapping(uint256 => uint256) public spentInMonth;   // 30-day window index => spent

    struct Pending { address to; uint256 amount; bytes32 memo; uint64 createdAt; bool done; }
    Pending[] public pending;

    event Limits(uint256 perPayment, uint256 perDay, uint256 perMonth, uint256 approvalAbove);
    event AgentKey(address key);
    event Allowed(address indexed to, bool ok);
    event AllowlistOn(bool on);
    event Paused(bool paused);
    event Paid(address indexed to, uint256 amount, bytes32 memo, address by);
    event Requested(uint256 indexed id, address indexed to, uint256 amount, bytes32 memo);
    event Approved(uint256 indexed id);
    event Rejected(uint256 indexed id);
    event Withdrawn(address indexed to, uint256 amount);

    error NotOwner();
    error NotAgent();
    error IsPaused();
    error NotAllowed(address to);
    error OverPerPayment(uint256 amount, uint256 cap);
    error OverDay(uint256 wouldSpend, uint256 cap);
    error OverMonth(uint256 wouldSpend, uint256 cap);
    error BadRequest();
    error ZeroAmount();

    modifier onlyOwner() { if (msg.sender != owner()) revert NotOwner(); _; }

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() { _disableInitializers(); }

    function initialize(address registry_, uint256 agentId_, address token_, address agentKey_,
        uint256 perPayment_, uint256 perDay_, uint256 perMonth_, uint256 approvalAbove_) external initializer {
        registry = IAgentOwner(registry_); agentId = agentId_; token = IERC20(token_); agentKey = agentKey_;
        _setLimits(perPayment_, perDay_, perMonth_, approvalAbove_);
        emit AgentKey(agentKey_);
    }

    /// @notice The agent's owner in the registry. Transferring the agent moves control of this account.
    function owner() public view returns (address) { return registry.ownerOf(agentId); }

    function balance() public view returns (uint256) { return token.balanceOf(address(this)); }

    function day() public view returns (uint256) { return block.timestamp / 1 days; }
    function month() public view returns (uint256) { return block.timestamp / 30 days; }

    /// @notice What the agent can still spend today and this month, given the caps and the balance.
    function headroom() external view returns (uint256 today, uint256 thisMonth, uint256 bal) {
        uint256 d = spentOnDay[day()];
        uint256 m = spentInMonth[month()];
        today = d >= perDay ? 0 : perDay - d;
        thisMonth = m >= perMonth ? 0 : perMonth - m;
        bal = balance();
    }

    // ---------------------------------------------------------------- agent

    /// @notice Pay `to` from this account. Inside the limits it settles at once; above the approval threshold it
    /// becomes a request the owner approves or rejects. Returns the request id, or type(uint256).max when paid.
    function pay(address to, uint256 amount, bytes32 memo) external nonReentrant returns (uint256) {
        if (msg.sender != agentKey) revert NotAgent();
        _check(to, amount);
        if (approvalAbove != 0 && amount > approvalAbove) {
            pending.push(Pending(to, amount, memo, uint64(block.timestamp), false));
            uint256 id = pending.length - 1;
            emit Requested(id, to, amount, memo);
            return id;
        }
        _spend(to, amount, memo);
        return type(uint256).max;
    }

    // ---------------------------------------------------------------- owner

    function approve(uint256 id) external onlyOwner nonReentrant {
        if (id >= pending.length || pending[id].done) revert BadRequest();
        Pending storage p = pending[id];
        p.done = true;
        if (paused) revert IsPaused();
        // the owner's approval lifts the threshold, not the caps
        _checkCaps(p.amount);
        emit Approved(id);
        _spend(p.to, p.amount, p.memo);
    }

    function reject(uint256 id) external onlyOwner {
        if (id >= pending.length || pending[id].done) revert BadRequest();
        pending[id].done = true;
        emit Rejected(id);
    }

    function setLimits(uint256 perPayment_, uint256 perDay_, uint256 perMonth_, uint256 approvalAbove_) external onlyOwner {
        _setLimits(perPayment_, perDay_, perMonth_, approvalAbove_);
    }

    function setAgentKey(address key) external onlyOwner { agentKey = key; emit AgentKey(key); }

    function setAllowed(address to, bool ok) external onlyOwner { allowed[to] = ok; emit Allowed(to, ok); }

    function setAllowlistOn(bool on) external onlyOwner { allowlistOn = on; emit AllowlistOn(on); }

    function setPaused(bool p) external onlyOwner { paused = p; emit Paused(p); }

    /// @notice The owner can take funds out of the mandate, for example to stop an agent completely.
    function withdraw(address to, uint256 amount) external onlyOwner nonReentrant {
        if (amount == 0) revert ZeroAmount();
        token.safeTransfer(to, amount);
        emit Withdrawn(to, amount);
    }

    function pendingCount() external view returns (uint256) { return pending.length; }

    // ---------------------------------------------------------------- internal

    function _setLimits(uint256 a, uint256 b, uint256 c, uint256 d) internal {
        perPayment = a; perDay = b; perMonth = c; approvalAbove = d;
        emit Limits(a, b, c, d);
    }

    function _check(address to, uint256 amount) internal view {
        if (paused) revert IsPaused();
        if (amount == 0) revert ZeroAmount();
        if (to == address(0) || to == address(this)) revert NotAllowed(to);
        if (allowlistOn && !allowed[to]) revert NotAllowed(to);
        _checkCaps(amount);
    }

    function _checkCaps(uint256 amount) internal view {
        if (amount > perPayment) revert OverPerPayment(amount, perPayment);
        uint256 d = spentOnDay[day()] + amount;
        if (d > perDay) revert OverDay(d, perDay);
        uint256 m = spentInMonth[month()] + amount;
        if (m > perMonth) revert OverMonth(m, perMonth);
    }

    function _spend(address to, uint256 amount, bytes32 memo) internal {
        spentOnDay[day()] += amount;
        spentInMonth[month()] += amount;
        token.safeTransfer(to, amount);
        emit Paid(to, amount, memo, msg.sender);
    }
}
