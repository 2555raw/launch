// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Initializable} from "@openzeppelin/contracts/proxy/utils/Initializable.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";

interface IRegistry { function ownerOf(uint256 agentId) external view returns (address); }
interface IPriceGuard { function value(address asset, uint256 amount, uint8 assetDecimals) external view returns (uint256); }
interface IPatronMark { function mark(uint256 agentId, address patron) external returns (uint256); }
interface IWrappedNative { function deposit() external payable; }

/// @title Endowment
/// @notice Money for one AI agent that keeps working. Patrons give the principal asset (HYPE, wrapped or liquid-staked)
/// or USDC. Once the agent's owner accepts, the endowment pays a quarterly draw in USDC into the agent's mandate:
/// the chosen yearly rate, at most 6%, applied to the average of the last twelve quarterly valuations. The principal
/// asset is never withdrawn by anyone. When the USDC held falls short of the next draw, anyone (usually the keeper) may
/// sell just enough principal for USDC through the swap router, in the week before the draw, at no worse than 3% under
/// the guarded price. Only USDC leaves, and only as a draw. Corody takes 1% of each draw.
contract Endowment is Initializable, ReentrancyGuardTransient {
    using SafeERC20 for IERC20;

    uint256 public constant MAX_RATE_BPS = 600;        // 6% a year
    uint256 public constant FEE_BPS = 100;             // 1% of each draw
    uint256 public constant QUARTER = 90 days;
    uint256 public constant RECLAIM_AFTER = 180 days;  // patrons of an endowment never accepted can take back their gift
    uint256 public constant WINDOW = 12;               // quarters averaged
    uint256 public constant MARK_MIN_USD = 1e18;       // a gift of $1 or more earns a patron mark
    uint256 public constant CONVERT_WINDOW = 7 days;   // principal can be sold for the draw only in the week before it
    uint256 public constant MAX_SLIPPAGE_BPS = 300;    // a sale must return at least 97% of the guarded value

    IRegistry public registry;
    uint256 public agentId;
    address public mandate;          // where the draw goes
    IERC20 public usdc;
    IERC20 public principal;         // HYPE as an ERC-20: WHYPE, or a liquid staking token such as kHYPE
    IPriceGuard public priceGuard;
    IPatronMark public patronMark;
    address public wrappedNative;    // WHYPE, so a patron can give native HYPE; zero if the principal is not WHYPE
    address public treasury;
    uint256 public rateBps;
    address public swapRouter;       // aggregator router the principal is sold through for the draw; zero disables it

    uint64 public createdAt;
    uint64 public acceptedAt;
    uint64 public lastDraw;
    uint256[WINDOW] public valuations;   // ring of quarterly valuations, USD with 18 decimals
    uint256 public valuationCount;

    mapping(address => uint256) public usdcGiven;       // per patron, for a reclaim before acceptance
    mapping(address => uint256) public principalGiven;

    event Gift(address indexed patron, address indexed asset, uint256 amount, uint256 usdValue);
    event Accepted(address indexed owner, uint256 at);
    event Reclaimed(address indexed patron, uint256 usdcAmount, uint256 principalAmount);
    event Draw(uint256 indexed quarter, uint256 valuation, uint256 average, uint256 owed, uint256 paid, uint256 fee);
    event Shortfall(uint256 indexed quarter, uint256 owedUsdc, uint256 paidUsdc);
    event Converted(uint256 principalSold, uint256 usdcReceived, uint256 usdcExpected);

    error NotOwner();
    error AlreadyAccepted();
    error NotAccepted();
    error TooEarly(uint256 at);
    error NothingToReclaim();
    error ZeroAmount();
    error NoNative();
    error NoRouter();
    error NotNeeded();
    error TooMuch(uint256 usdValue, uint256 needed);
    error BadSwap(uint256 sold, uint256 received, uint256 minReceived);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() { _disableInitializers(); }

    struct Init {
        address registry; uint256 agentId; address mandate; address usdc; address principal; address priceGuard;
        address patronMark; address wrappedNative; address treasury; uint256 rateBps; address swapRouter;
    }

    function initialize(Init calldata c) external initializer {
        require(c.rateBps > 0 && c.rateBps <= MAX_RATE_BPS, "rate");
        registry = IRegistry(c.registry); agentId = c.agentId; mandate = c.mandate; usdc = IERC20(c.usdc);
        principal = IERC20(c.principal); priceGuard = IPriceGuard(c.priceGuard); patronMark = IPatronMark(c.patronMark);
        wrappedNative = c.wrappedNative; treasury = c.treasury; rateBps = c.rateBps; swapRouter = c.swapRouter; createdAt = uint64(block.timestamp);
    }

    function owner() public view returns (address) { return registry.ownerOf(agentId); }
    function accepted() public view returns (bool) { return acceptedAt != 0; }

    // ---------------------------------------------------------------- gifts

    function giveUsdc(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        usdc.safeTransferFrom(msg.sender, address(this), amount);
        if (!accepted()) usdcGiven[msg.sender] += amount;
        _gifted(address(usdc), amount, amount * 1e12);   // USDC has 6 decimals and is valued at $1
    }

    function givePrincipal(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        principal.safeTransferFrom(msg.sender, address(this), amount);
        if (!accepted()) principalGiven[msg.sender] += amount;
        _gifted(address(principal), amount, _principalUsd(amount));
    }

    /// @notice Give native HYPE; it is wrapped into the principal. Only when the principal is WHYPE.
    function giveNative() external payable nonReentrant {
        if (msg.value == 0) revert ZeroAmount();
        if (wrappedNative == address(0) || wrappedNative != address(principal)) revert NoNative();
        IWrappedNative(wrappedNative).deposit{value: msg.value}();
        if (!accepted()) principalGiven[msg.sender] += msg.value;
        _gifted(address(principal), msg.value, _principalUsd(msg.value));
    }

    function _gifted(address asset, uint256 amount, uint256 usd) internal {
        if (usd >= MARK_MIN_USD) patronMark.mark(agentId, msg.sender);
        emit Gift(msg.sender, asset, amount, usd);
    }

    // ---------------------------------------------------------------- acceptance

    /// @notice The agent's owner accepts. From here gifts are final, and the first draw comes a quarter later.
    function accept() external {
        if (msg.sender != owner()) revert NotOwner();
        if (accepted()) revert AlreadyAccepted();
        acceptedAt = uint64(block.timestamp);
        lastDraw = uint64(block.timestamp);
        emit Accepted(msg.sender, block.timestamp);
    }

    /// @notice A patron takes back their gift if the owner has not accepted within 180 days.
    function reclaim() external nonReentrant {
        if (accepted()) revert AlreadyAccepted();
        if (block.timestamp < createdAt + RECLAIM_AFTER) revert TooEarly(createdAt + RECLAIM_AFTER);
        uint256 u = usdcGiven[msg.sender];
        uint256 p = principalGiven[msg.sender];
        if (u == 0 && p == 0) revert NothingToReclaim();
        usdcGiven[msg.sender] = 0; principalGiven[msg.sender] = 0;
        if (u != 0) usdc.safeTransfer(msg.sender, u);
        if (p != 0) principal.safeTransfer(msg.sender, p);
        emit Reclaimed(msg.sender, u, p);
    }

    // ---------------------------------------------------------------- the draw

    /// @notice Current value of everything the endowment holds, USD with 18 decimals.
    function valuation() public view returns (uint256) {
        return usdc.balanceOf(address(this)) * 1e12 + _principalUsd(principal.balanceOf(address(this)));
    }

    /// @notice Average of the stored quarterly valuations (up to twelve).
    function average() public view returns (uint256) {
        uint256 n = valuationCount < WINDOW ? valuationCount : WINDOW;
        if (n == 0) return 0;
        uint256 s;
        for (uint256 i; i < n; i++) s += valuations[i];
        return s / n;
    }

    function nextDrawAt() external view returns (uint256) { return accepted() ? lastDraw + QUARTER : 0; }

    /// @notice What the next draw would owe at today's valuation, in USDC units (6 decimals), before the fee.
    function previewDraw() external view returns (uint256) {
        uint256 v = valuation();
        uint256 n = valuationCount;
        uint256 s;
        uint256 k;
        if (n < WINDOW) {
            for (uint256 i; i < n; i++) s += valuations[i];
            s += v; k = n + 1;
        } else {
            uint256 slot = n % WINDOW;   // the oldest valuation, which the next draw replaces
            for (uint256 i; i < WINDOW; i++) s += i == slot ? v : valuations[i];
            k = WINDOW;
        }
        return s / k * rateBps / 10_000 / 4 / 1e12;
    }

    /// @notice Pay the quarter's draw. Anyone can call it once a quarter has passed; a keeper usually does.
    /// The draw is paid from the USDC the endowment holds; if that falls short, it pays what there is and says so.
    function draw() external nonReentrant returns (uint256 paid) {
        if (!accepted()) revert NotAccepted();
        if (block.timestamp < lastDraw + QUARTER) revert TooEarly(lastDraw + QUARTER);
        lastDraw += uint64(QUARTER);
        uint256 v = valuation();
        valuations[valuationCount % WINDOW] = v;
        uint256 q = ++valuationCount;
        uint256 avg = average();
        uint256 owed = avg * rateBps / 10_000 / 4 / 1e12;          // USD 18 decimals -> USDC 6 decimals, a quarter of the yearly rate
        uint256 bal = usdc.balanceOf(address(this));
        paid = owed < bal ? owed : bal;
        uint256 fee = paid * FEE_BPS / 10_000;
        if (fee != 0) usdc.safeTransfer(treasury, fee);
        if (paid - fee != 0) usdc.safeTransfer(mandate, paid - fee);
        if (paid < owed) emit Shortfall(q, owed, paid);
        emit Draw(q, v, avg, owed, paid, fee);
    }

    /// @notice Sell `amount` principal for USDC so the next draw can be paid in full. `data` is the router call, built
    /// off chain (KyberSwap), with this endowment as the recipient. The router may take at most `amount`; the endowment
    /// must receive at least 97% of what the guarded price says it is worth; and the sale can cover only what the next
    /// draw still lacks, plus 5% and $1 for price moves. Anyone may call it; the checks hold whoever builds `data`.
    function convert(uint256 amount, bytes calldata data) external nonReentrant returns (uint256 received) {
        if (swapRouter == address(0)) revert NoRouter();
        if (!accepted()) revert NotAccepted();
        if (block.timestamp + CONVERT_WINDOW < lastDraw + QUARTER) revert TooEarly(lastDraw + QUARTER - CONVERT_WINDOW);
        if (amount == 0) revert ZeroAmount();
        uint256 need = this.previewDraw();
        uint256 u0 = usdc.balanceOf(address(this));
        if (u0 >= need) revert NotNeeded();
        uint256 worth = _principalUsd(amount) / 1e12;                 // USDC units
        uint256 cap = (need - u0) * 105 / 100 + 1e6;
        if (worth > cap) revert TooMuch(worth, cap);
        uint256 p0 = principal.balanceOf(address(this));
        principal.forceApprove(swapRouter, amount);
        (bool ok, bytes memory ret) = swapRouter.call(data);
        if (!ok) assembly { revert(add(ret, 32), mload(ret)) }
        principal.forceApprove(swapRouter, 0);
        uint256 sold = p0 - principal.balanceOf(address(this));
        received = usdc.balanceOf(address(this)) - u0;
        uint256 minOut = worth * (10_000 - MAX_SLIPPAGE_BPS) / 10_000;
        if (sold > amount || received < minOut) revert BadSwap(sold, received, minOut);
        emit Converted(sold, received, worth);
    }

    function _principalUsd(uint256 amount) internal view returns (uint256) {
        if (amount == 0) return 0;
        return priceGuard.value(address(principal), amount, IERC20Metadata(address(principal)).decimals());
    }
}
