// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {ShaoToken} from "./ShaoToken.sol";

interface IPancakeFactory {
    function getPair(address a, address b) external view returns (address);
    function createPair(address a, address b) external returns (address);
}

interface IPancakePair {
    function mint(address to) external returns (uint256);
}

interface IWBNB {
    function deposit() external payable;
    function transfer(address to, uint256 value) external returns (bool);
}

/// @title SHAO launchpad
/// @notice Anyone can create a token. Each token trades on its own bonding curve
/// (constant product over virtual reserves). When the curve sells out, the BNB it
/// raised and the reserved tokens go into a PancakeSwap V2 pool and the LP tokens
/// are burnt, so that liquidity can never be pulled.
contract ShaoLaunchpad is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Curve {
        address creator;
        address pair;
        uint128 vBNB;      // virtual BNB reserve (includes realBNB)
        uint128 vTok;      // virtual token reserve
        uint128 realBNB;   // BNB actually held for this token
        uint128 tokLeft;   // tokens still for sale on the curve
        bool graduated;
    }

    address public constant DEAD = 0x000000000000000000000000000000000000dEaD;
    uint256 public constant TOTAL_SUPPLY = 1_000_000_000 ether;
    uint256 public constant MAX_TRADE_FEE_BPS = 200;     // 2 %
    uint256 public constant MAX_GRAD_FEE_BPS = 500;      // 5 %
    uint256 public constant MAX_CREATE_FEE = 0.1 ether;

    IPancakeFactory public immutable factory;
    address public immutable wbnb;
    uint256 public immutable initVBNB;
    uint256 public immutable initVTok;
    uint256 public immutable curveSupply;               // sold on the curve; the rest goes to the pool

    address public treasury;
    uint256 public tradeFeeBps;
    uint256 public gradFeeBps;
    uint256 public createFee;
    uint256 public feesAccrued;

    mapping(address => Curve) public curves;
    address[] public tokens;

    event Created(address indexed token, address indexed creator, string name, string symbol, string metaURI, address pair);
    event Trade(address indexed token, address indexed trader, bool isBuy, uint256 bnb, uint256 amount, uint256 vBNB, uint256 vTok, uint256 realBNB);
    event Graduated(address indexed token, address pair, uint256 bnb, uint256 amount, uint256 liquidity);
    event FeesSet(uint256 tradeFeeBps, uint256 gradFeeBps, uint256 createFee);
    event TreasurySet(address treasury);

    error BadParams();
    error UnknownToken();
    error AlreadyGraduated();
    error Slippage();
    error ZeroAmount();
    error TransferFailed();

    constructor(
        address factory_, address wbnb_, address treasury_,
        uint256 initVBNB_, uint256 initVTok_, uint256 curveSupply_,
        uint256 tradeFeeBps_, uint256 gradFeeBps_, uint256 createFee_
    ) Ownable(msg.sender) {
        if (factory_ == address(0) || wbnb_ == address(0) || treasury_ == address(0)) revert BadParams();
        if (curveSupply_ == 0 || curveSupply_ >= TOTAL_SUPPLY || initVTok_ <= curveSupply_ || initVBNB_ == 0) revert BadParams();
        factory = IPancakeFactory(factory_);
        wbnb = wbnb_;
        treasury = treasury_;
        initVBNB = initVBNB_;
        initVTok = initVTok_;
        curveSupply = curveSupply_;
        _setFees(tradeFeeBps_, gradFeeBps_, createFee_);
    }

    receive() external payable {
        if (msg.sender != wbnb) revert BadParams();
    }

    // ------------------------------------------------------------------ create

    function createToken(string calldata name, string calldata symbol, string calldata metaURI, uint256 minTokensOut)
        external payable nonReentrant returns (address token)
    {
        uint256 nl = bytes(name).length;
        uint256 sl = bytes(symbol).length;
        if (nl == 0 || nl > 32 || sl == 0 || sl > 12 || bytes(metaURI).length > 200) revert BadParams();
        if (msg.value < createFee) revert BadParams();

        token = address(new ShaoToken(name, symbol, metaURI, TOTAL_SUPPLY));
        address pair = factory.getPair(token, wbnb);
        if (pair == address(0)) pair = factory.createPair(token, wbnb);
        ShaoToken(token).initPair(pair);

        curves[token] = Curve({
            creator: msg.sender, pair: pair,
            vBNB: uint128(initVBNB), vTok: uint128(initVTok),
            realBNB: 0, tokLeft: uint128(curveSupply), graduated: false
        });
        tokens.push(token);
        feesAccrued += createFee;
        emit Created(token, msg.sender, name, symbol, metaURI, pair);

        uint256 rest = msg.value - createFee;
        if (rest > 0) _buy(token, rest, minTokensOut);
        else if (minTokensOut > 0) revert Slippage();
    }

    // ------------------------------------------------------------------ trade

    function buy(address token, uint256 minTokensOut) external payable nonReentrant {
        _buy(token, msg.value, minTokensOut);
    }

    function sell(address token, uint256 amount, uint256 minBNBOut) external nonReentrant {
        Curve storage c = _live(token);
        if (amount == 0) revert ZeroAmount();
        (uint256 out, uint256 fee) = quoteSell(token, amount);
        if (out < minBNBOut) revert Slippage();

        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        uint256 gross = out + fee;
        c.vBNB -= uint128(gross);
        c.vTok += uint128(amount);
        c.realBNB -= uint128(gross);
        c.tokLeft += uint128(amount);
        feesAccrued += fee;
        emit Trade(token, msg.sender, false, out, amount, c.vBNB, c.vTok, c.realBNB);
        _send(msg.sender, out);
    }

    /// @return tokensOut tokens the buyer gets
    /// @return cost BNB that goes into the curve
    /// @return fee trading fee
    /// @return refund unused BNB sent back (only on the buy that sells the curve out)
    function quoteBuy(address token, uint256 value)
        public view returns (uint256 tokensOut, uint256 cost, uint256 fee, uint256 refund)
    {
        Curve storage c = curves[token];
        if (c.creator == address(0)) revert UnknownToken();
        if (c.graduated) revert AlreadyGraduated();
        fee = value * tradeFeeBps / 10_000;
        cost = value - fee;
        tokensOut = uint256(c.vTok) * cost / (uint256(c.vBNB) + cost);
        if (tokensOut >= c.tokLeft) {
            tokensOut = c.tokLeft;
            cost = Math.ceilDiv(uint256(c.vBNB) * tokensOut, uint256(c.vTok) - tokensOut);
            fee = cost * tradeFeeBps / (10_000 - tradeFeeBps);
            if (cost + fee > value) fee = value - cost;   // rounding can push it 1 wei over
            refund = value - cost - fee;
        }
    }

    /// @return out BNB the seller gets
    /// @return fee trading fee
    function quoteSell(address token, uint256 amount) public view returns (uint256 out, uint256 fee) {
        Curve storage c = curves[token];
        if (c.creator == address(0)) revert UnknownToken();
        if (c.graduated) revert AlreadyGraduated();
        uint256 gross = uint256(c.vBNB) * amount / (uint256(c.vTok) + amount);
        if (gross > c.realBNB) gross = c.realBNB;
        fee = gross * tradeFeeBps / 10_000;
        out = gross - fee;
    }

    function tokenCount() external view returns (uint256) {
        return tokens.length;
    }

    // ------------------------------------------------------------------ admin

    function setFees(uint256 tradeFeeBps_, uint256 gradFeeBps_, uint256 createFee_) external onlyOwner {
        _setFees(tradeFeeBps_, gradFeeBps_, createFee_);
    }

    function setTreasury(address treasury_) external onlyOwner {
        if (treasury_ == address(0)) revert BadParams();
        treasury = treasury_;
        emit TreasurySet(treasury_);
    }

    /// @notice Sends the fees collected so far to the treasury. Anyone may call it.
    function withdrawFees() external nonReentrant {
        uint256 amt = feesAccrued;
        feesAccrued = 0;
        _send(treasury, amt);
    }

    // ------------------------------------------------------------------ internal

    function _live(address token) private view returns (Curve storage c) {
        c = curves[token];
        if (c.creator == address(0)) revert UnknownToken();
        if (c.graduated) revert AlreadyGraduated();
    }

    function _buy(address token, uint256 value, uint256 minTokensOut) private {
        Curve storage c = _live(token);
        if (value == 0) revert ZeroAmount();
        (uint256 out, uint256 cost, uint256 fee, uint256 refund) = quoteBuy(token, value);
        if (out == 0 || out < minTokensOut) revert Slippage();

        c.vBNB += uint128(cost);
        c.vTok -= uint128(out);
        c.realBNB += uint128(cost);
        c.tokLeft -= uint128(out);
        feesAccrued += fee;
        IERC20(token).safeTransfer(msg.sender, out);
        emit Trade(token, msg.sender, true, cost + fee, out, c.vBNB, c.vTok, c.realBNB);

        if (c.tokLeft == 0) _graduate(token, c);
        if (refund > 0) _send(msg.sender, refund);
    }

    /// The pool is filled by hand (deposit, transfer, mint) instead of through the
    /// router, so BNB that someone sent to the empty pair beforehand cannot block it:
    /// it simply ends up in the pool.
    function _graduate(address token, Curve storage c) private {
        c.graduated = true;
        ShaoToken(token).setGraduated();

        uint256 bnb = c.realBNB;
        uint256 gfee = bnb * gradFeeBps / 10_000;
        uint256 liq = bnb - gfee;
        uint256 amount = TOTAL_SUPPLY - curveSupply;
        c.realBNB = 0;
        feesAccrued += gfee;

        IWBNB(wbnb).deposit{value: liq}();
        if (!IWBNB(wbnb).transfer(c.pair, liq)) revert TransferFailed();
        IERC20(token).safeTransfer(c.pair, amount);
        uint256 lp = IPancakePair(c.pair).mint(DEAD);
        emit Graduated(token, c.pair, liq, amount, lp);
    }

    function _setFees(uint256 t, uint256 g, uint256 c) private {
        if (t > MAX_TRADE_FEE_BPS || g > MAX_GRAD_FEE_BPS || c > MAX_CREATE_FEE) revert BadParams();
        tradeFeeBps = t;
        gradFeeBps = g;
        createFee = c;
        emit FeesSet(t, g, c);
    }

    function _send(address to, uint256 amt) private {
        if (amt == 0) return;
        (bool ok,) = to.call{value: amt}("");
        if (!ok) revert TransferFailed();
    }
}
