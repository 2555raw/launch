// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test, console2} from "forge-std/Test.sol";
import {PearityLaunchpad, PearityToken, IPancakeV3Pool} from "../src/PearityLaunchpad.sol";

interface IERC20T {
    function balanceOf(address) external view returns (uint256);
    function approve(address, uint256) external returns (bool);
    function transfer(address, uint256) external returns (bool);
    function symbol() external view returns (string memory);
    function decimals() external view returns (uint8);
}

interface IFactoryT {
    function createPool(address, address, uint24) external returns (address);
}

interface IPoolT {
    function initialize(uint160) external;
    function slot0() external view returns (uint160, int24, uint16, uint16, uint16, uint32, bool);
}

contract RejectBNB {
    receive() external payable { revert("no"); }
}

/// Fork tests against BNB Chain mainnet: real PancakeSwap V3 and real stock tokens.
contract PearityLaunchpadTest is Test {
    address constant FACTORY = 0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865;
    address constant NPM = 0x46A15B0b27311cedF172AB29E4f4766fbE7F4364;

    // On-chain stock tokens (BNB Chain), from prisma-markets' asset list and LI.FI's token list.
    address constant BABAB = 0x4eF9d3062c7F6ebA4AAE4990c5036598C6eff4ec;
    address constant JDON = 0xE92bE960aE64F6a914Ca77014CaC9E56DE7f36C1;
    address constant BIDUON = 0x467e59ce5D5fe01686D4A80dd1E1DAE13549AA6c;
    address constant LION = 0x9810beac9af3C30d14cFB61cDd557E160f60FD50;
    address constant BILION = 0x91fc7371d6dE682A1e8CFcB4EB7dA693312A03a4;
    address constant TCENTX = 0xfa15e42C18CF57aEEf4b1baC1CEE7754af7CFe42;
    address constant MINIMAXX = 0x561a48C0019219a620F60387D483A1F30EbF7ce9;
    address constant PDDON = 0xF3e82EA164CB344B2b11Bad4c24b0Ea4F7BA4714;
    address constant NTESON = 0x282973969118F9fe39bf2FF3D8DD1EFEE82CCb11;
    address constant NIOON = 0xC6f9eDbeE6042a237D72493bBdA3eE2c3c62F708;
    address constant TCOMON = 0x6459303F58244Ff1E7A42b90aA3782Dfb6Ca6969;
    address constant FUTUON = 0x5acf40056ED51C8bBCD1b125Ef803581Ac89A627;

    PearityLaunchpad lp;
    address treasury = address(uint160(uint256(keccak256("pearity.treasury.test.v1"))));
    address creator = makeAddr("creator");
    address trader = makeAddr("trader");
    uint256 constant FEE = 0.005 ether;

    // swap callback context for direct trades in tests
    address private payToken;

    function quotes() internal pure returns (address[] memory q) {
        q = new address[](12);
        q[0] = BABAB; q[1] = JDON; q[2] = BIDUON; q[3] = LION; q[4] = BILION; q[5] = TCENTX;
        q[6] = MINIMAXX; q[7] = PDDON; q[8] = NTESON; q[9] = NIOON; q[10] = TCOMON; q[11] = FUTUON;
    }

    function setUp() public {
        vm.createSelectFork("bsc");
        lp = new PearityLaunchpad(FACTORY, NPM, treasury, FEE, quotes());
        vm.deal(creator, 10 ether);
        vm.deal(trader, 10 ether);
    }

    // ---------- helpers ----------

    function sqrtFor(int24 launchTick, bool tokenIs0) internal returns (uint160) {
        string[] memory cmd = new string[](5);
        cmd[0] = "node";
        cmd[1] = "../launch-math.mjs";
        cmd[2] = "sqrt";
        cmd[3] = vm.toString(int256(launchTick));
        cmd[4] = tokenIs0 ? "1" : "0";
        return uint160(uint256(bytes32(vm.ffi(cmd))));
    }

    function tickFor(uint256 quoteUsdCents) internal returns (int24) {
        string[] memory cmd = new string[](5);
        cmd[0] = "node";
        cmd[1] = "../launch-math.mjs";
        cmd[2] = "tick";
        cmd[3] = "5000";
        cmd[4] = vm.toString(quoteUsdCents / 100);
        return int24(vm.parseInt(string(vm.ffi(cmd))));
    }

    function params(address quote, int24 tick, uint256 initialBuy, bytes32 salt, address who)
        internal
        returns (PearityLaunchpad.LaunchParams memory p)
    {
        p.name = "Penguin Quantum";
        p.symbol = "PQPEN";
        p.quote = quote;
        p.launchTick = tick;
        p.initialBuy = initialBuy;
        p.salt = salt;
        p.meta = '{"description":"test"}';
        p.pqPublicKey = new bytes(1312);
        p.pqSignature = new bytes(2420);
        address predicted = lp.predictToken(who, p.name, p.symbol, salt);
        p.sqrtPriceX96 = sqrtFor(tick, predicted < quote);
    }

    function doLaunch(address quote, int24 tick, uint256 initialBuy, bytes32 salt) internal returns (uint256 id, address token) {
        PearityLaunchpad.LaunchParams memory p = params(quote, tick, initialBuy, salt, creator);
        vm.prank(creator);
        (id, token) = lp.launch{value: FEE}(p);
    }

    function fund(address token, address to, uint256 amount) internal {
        deal(token, to, amount);
        assertEq(IERC20T(token).balanceOf(to), amount, "deal");
    }

    /// direct pool swap from the test contract (acts as an ordinary trader)
    function swapExact(address pool, address tokenIn, address tokenOut, uint256 amountIn) internal returns (uint256 out) {
        payToken = tokenIn;
        bool zeroForOne = tokenIn < tokenOut;
        uint256 before = IERC20T(tokenOut).balanceOf(address(this));
        IPancakeV3Pool(pool).swap(
            address(this), zeroForOne, int256(amountIn),
            zeroForOne ? 4_295_128_740 : 1461446703485210103287273052203988822378723970341, ""
        );
        out = IERC20T(tokenOut).balanceOf(address(this)) - before;
    }

    function pancakeV3SwapCallback(int256 a0, int256 a1, bytes calldata) external {
        uint256 owed = a0 > 0 ? uint256(a0) : uint256(a1);
        IERC20T(payToken).transfer(msg.sender, owed);
    }

    // ---------- tests ----------

    function test_stockTokensAreReal() public view {
        address[] memory q = quotes();
        for (uint256 i; i < q.length; ++i) {
            assertGt(q[i].code.length, 0, "no code");
            assertEq(IERC20T(q[i]).decimals(), 18);
            console2.log(IERC20T(q[i]).symbol(), q[i]);
        }
    }

    function test_launchOnEveryStock() public {
        address[] memory q = quotes();
        for (uint256 i; i < q.length; ++i) {
            int24 tick = tickFor(5000); // quote at $50: starting cap about $5k
            (uint256 id, address token) = doLaunch(q[i], tick, 0, bytes32(i));
            PearityLaunchpad.Launch memory l = lp.getLaunch(id);
            assertEq(l.token, token);
            assertEq(l.creator, creator);
            assertEq(PearityToken(token).balanceOf(address(lp)), 0, "launchpad keeps no tokens");
            // whole supply in the pool, at most dust burned
            assertGe(PearityToken(token).balanceOf(l.pool), lp.SUPPLY() - 1e6);
            (, int24 t,,,,,) = IPoolT(l.pool).slot0();
            int24 poolTick = token < q[i] ? tick : -tick;
            assertTrue(t == poolTick || t == poolTick - 1, "pool at launch price");
        }
        assertEq(lp.launchCount(), q.length);
        assertEq(treasury.balance, FEE * q.length, "launch fees to treasury");
    }

    function test_initialBuyTradeFloorAndFees() public {
        int24 tick = tickFor(11000); // BABAB about $110
        fund(BABAB, creator, 5 ether);
        vm.prank(creator);
        IERC20T(BABAB).approve(address(lp), 1 ether);
        (uint256 id, address token) = doLaunch(BABAB, tick, 1 ether, keccak256("a"));
        PearityLaunchpad.Launch memory l = lp.getLaunch(id);

        uint256 creatorTokens = PearityToken(token).balanceOf(creator);
        assertGt(creatorTokens, 0, "initial buy delivered tokens");
        assertEq(IERC20T(BABAB).balanceOf(creator), 4 ether, "initial buy took exactly 1 BABAB");

        // an outside trader buys, then sells everything back
        fund(BABAB, address(this), 2 ether);
        uint256 got = swapExact(l.pool, BABAB, token, 2 ether);
        assertGt(got, 0);
        uint256 back = swapExact(l.pool, token, BABAB, got);
        assertLt(back, 2 ether, "round trip pays the 1% fee");

        // creator dumps everything: price can never go below the launch price
        vm.startPrank(creator);
        PearityToken(token).transfer(address(this), creatorTokens);
        vm.stopPrank();
        swapExact(l.pool, token, BABAB, creatorTokens);
        (, int24 t,,,,,) = IPoolT(l.pool).slot0();
        int24 poolTick = token < BABAB ? tick : -tick;
        if (token < BABAB) assertGe(t, poolTick - 1, "floor (token0)");
        else assertLe(t, poolTick, "floor (token1)");

        // selling more tokens than were ever bought yields nothing below the floor
        uint256 pooled = IERC20T(BABAB).balanceOf(l.pool);
        assertLt(pooled, 0.1 ether, "only fees (about 2% of 3 BABAB) stay in the pool");

        // fees: anyone can trigger, split 50/50
        uint256 cBefore = IERC20T(BABAB).balanceOf(creator);
        uint256 tBefore = IERC20T(BABAB).balanceOf(treasury);
        vm.prank(trader);
        (uint256 feeTok, uint256 feeQuote) = lp.collectFees(id);
        assertGt(feeQuote, 0, "quote fees");
        assertGt(feeTok, 0, "token fees");
        uint256 cGot = IERC20T(BABAB).balanceOf(creator) - cBefore;
        uint256 tGot = IERC20T(BABAB).balanceOf(treasury) - tBefore;
        assertEq(cGot + tGot, feeQuote);
        assertApproxEqAbs(cGot, tGot, 1);
        assertEq(IERC20T(BABAB).balanceOf(address(lp)), 0, "launchpad keeps nothing");
    }

    function test_ondoQuoteInitialBuy() public {
        int24 tick = tickFor(7800); // PDDon
        fund(PDDON, creator, 2 ether);
        vm.prank(creator);
        IERC20T(PDDON).approve(address(lp), 2 ether);
        (, address token) = doLaunch(PDDON, tick, 2 ether, keccak256("b"));
        assertGt(PearityToken(token).balanceOf(creator), 0);
    }

    function test_revert_wrongFee() public {
        PearityLaunchpad.LaunchParams memory p = params(BABAB, -169200, 0, bytes32(0), creator);
        vm.prank(creator);
        vm.expectRevert(PearityLaunchpad.WrongFee.selector);
        lp.launch{value: 0.001 ether}(p);
    }

    function test_revert_quoteNotAllowed() public {
        address usdt = 0x55d398326f99059fF775485246999027B3197955;
        PearityLaunchpad.LaunchParams memory p = params(usdt, -169200, 0, bytes32(0), creator);
        vm.prank(creator);
        vm.expectRevert(PearityLaunchpad.QuoteNotAllowed.selector);
        lp.launch{value: FEE}(p);
    }

    function test_revert_badTickAndPq() public {
        PearityLaunchpad.LaunchParams memory p = params(BABAB, -169200, 0, bytes32(0), creator);
        p.launchTick = -169201;
        vm.prank(creator);
        vm.expectRevert(PearityLaunchpad.BadTick.selector);
        lp.launch{value: FEE}(p);

        p = params(BABAB, -169200, 0, bytes32(0), creator);
        p.pqPublicKey = new bytes(32);
        vm.prank(creator);
        vm.expectRevert(PearityLaunchpad.BadPqKey.selector);
        lp.launch{value: FEE}(p);

        p = params(BABAB, -169200, 0, bytes32(0), creator);
        p.pqSignature = new bytes(64);
        vm.prank(creator);
        vm.expectRevert(PearityLaunchpad.BadPqSignature.selector);
        lp.launch{value: FEE}(p);
    }

    function test_revert_wrongSqrtPrice() public {
        PearityLaunchpad.LaunchParams memory p = params(BABAB, -169200, 0, bytes32(0), creator);
        p.sqrtPriceX96 = p.sqrtPriceX96 * 2; // far from the launch tick
        vm.prank(creator);
        vm.expectRevert(PearityLaunchpad.PoolPriceMismatch.selector);
        lp.launch{value: FEE}(p);
    }

    /// An attacker who predicts the token address and pre-creates the pool at another price can
    /// only make the launch revert; the creator retries with a new salt.
    function test_griefedPoolRevertsThenRetryWorks() public {
        PearityLaunchpad.LaunchParams memory p = params(BABAB, -169200, 0, keccak256("g"), creator);
        address predicted = lp.predictToken(creator, p.name, p.symbol, p.salt);
        address pool = IFactoryT(FACTORY).createPool(predicted, BABAB, 10_000);
        IPoolT(pool).initialize(uint160(1) << 96); // price 1
        vm.prank(creator);
        vm.expectRevert(PearityLaunchpad.PoolPriceMismatch.selector);
        lp.launch{value: FEE}(p);

        p = params(BABAB, -169200, 0, keccak256("g2"), creator);
        vm.prank(creator);
        lp.launch{value: FEE}(p);
    }

    /// Someone who pre-creates the pool at exactly the launch price changes nothing.
    function test_poolPreCreatedAtLaunchPriceIsFine() public {
        PearityLaunchpad.LaunchParams memory p = params(BABAB, -169200, 0, keccak256("h"), creator);
        address predicted = lp.predictToken(creator, p.name, p.symbol, p.salt);
        address pool = IFactoryT(FACTORY).createPool(predicted, BABAB, 10_000);
        IPoolT(pool).initialize(p.sqrtPriceX96);
        vm.prank(creator);
        lp.launch{value: FEE}(p);
    }

    function test_revert_callbackFromStranger() public {
        vm.expectRevert(PearityLaunchpad.BadCallback.selector);
        lp.pancakeV3SwapCallback(1, 0, "");
    }

    function test_initialBuyCannotTakeMoreThanApprovedAmount() public {
        fund(BABAB, creator, 5 ether);
        vm.prank(creator);
        IERC20T(BABAB).approve(address(lp), type(uint256).max);
        doLaunch(BABAB, -169200, 1 ether, keccak256("c"));
        assertEq(IERC20T(BABAB).balanceOf(creator), 4 ether);
    }

    function test_admin() public {
        vm.prank(trader);
        vm.expectRevert(PearityLaunchpad.NotOwner.selector);
        lp.setTreasury(trader);

        vm.expectRevert(PearityLaunchpad.WrongFee.selector);
        lp.setLaunchFee(1 ether);

        lp.transferOwnership(trader);
        assertEq(lp.owner(), address(this));
        vm.prank(trader);
        lp.acceptOwnership();
        assertEq(lp.owner(), trader);
    }

    function test_listNewestFirst() public {
        doLaunch(BABAB, -169200, 0, bytes32(uint256(1)));
        doLaunch(JDON, -155800, 0, bytes32(uint256(2)));
        PearityLaunchpad.Launch[] memory ls = lp.getLaunches(0, 10);
        assertEq(ls.length, 2);
        assertEq(ls[0].quote, JDON);
        assertEq(ls[1].quote, BABAB);
    }

    /// A stock token issuer freezing the treasury must not stop the creator from being paid.
    function test_frozenTreasuryDoesNotBlockCreatorFees() public {
        fund(BABAB, creator, 5 ether);
        vm.prank(creator);
        IERC20T(BABAB).approve(address(lp), 1 ether);
        (uint256 id, address token) = doLaunch(BABAB, -169200, 1 ether, keccak256("f"));
        fund(BABAB, address(this), 2 ether);
        PearityLaunchpad.Launch memory l = lp.getLaunch(id);
        swapExact(l.pool, BABAB, token, 2 ether);

        // the issuer blocks transfers to the treasury
        vm.mockCallRevert(BABAB, abi.encodeWithSignature("transfer(address,uint256)", treasury), "frozen");
        uint256 before = IERC20T(BABAB).balanceOf(creator);
        (, uint256 q) = lp.collectFees(id);
        assertGt(q, 0);
        assertGt(IERC20T(BABAB).balanceOf(creator), before, "creator still paid");
        uint256 held = lp.owed(BABAB, treasury);
        assertGt(held, 0, "treasury share kept");

        vm.clearMockedCalls();
        vm.prank(treasury);
        lp.claim(BABAB);
        assertEq(IERC20T(BABAB).balanceOf(treasury), held);
        assertEq(lp.owed(BABAB, treasury), 0);
    }

    /// Nobody can push the creator's or treasury's fees into `owed` by calling collectFees with
    /// just too little gas: at every gas limit the call either pays everyone or reverts.
    function test_lowGasCannotDeferPayments() public {
        fund(BABAB, creator, 5 ether);
        vm.prank(creator);
        IERC20T(BABAB).approve(address(lp), 1 ether);
        (uint256 id, address token) = doLaunch(BABAB, -169200, 1 ether, keccak256("g"));
        fund(BABAB, address(this), 2 ether);
        PearityLaunchpad.Launch memory l = lp.getLaunch(id);
        uint256 got = swapExact(l.pool, BABAB, token, 2 ether);
        swapExact(l.pool, token, BABAB, got / 2); // fees in both tokens

        address griefer = makeAddr("griefer");
        uint256 successes;
        for (uint256 g = 60_000; g <= 400_000; g += 1_500) {
            uint256 snap = vm.snapshotState();
            vm.prank(griefer);
            (bool ok,) = address(lp).call{gas: g}(abi.encodeCall(PearityLaunchpad.collectFees, (id)));
            if (ok) {
                successes++;
                assertEq(lp.owed(token, creator), 0, "creator token share deferred");
                assertEq(lp.owed(BABAB, creator), 0, "creator quote share deferred");
                assertEq(lp.owed(token, treasury), 0, "treasury token share deferred");
                assertEq(lp.owed(BABAB, treasury), 0, "treasury quote share deferred");
            }
            vm.revertToState(snap);
        }
        assertGt(successes, 0, "collectFees never succeeded in the range");
    }

    /// A treasury that rejects BNB must not stop launches; the fee is kept and can be swept later.
    function test_treasuryRejectingBnbDoesNotBlockLaunches() public {
        lp.setTreasury(address(new RejectBNB()));
        doLaunch(BABAB, -169200, 0, keccak256("r"));
        assertEq(lp.unsentFees(), FEE);
        lp.setTreasury(treasury);
        lp.sweepFees();
        assertEq(treasury.balance, FEE);
        assertEq(lp.unsentFees(), 0);
    }

    function test_pqSignatureRecordedExactly() public {
        PearityLaunchpad.LaunchParams memory p = params(BABAB, -169200, 0, keccak256("pq"), creator);
        for (uint256 i; i < 1312; ++i) p.pqPublicKey[i] = bytes1(uint8(i));
        for (uint256 i; i < 2420; ++i) p.pqSignature[i] = bytes1(uint8(i * 7));
        bytes32 expected = lp.launchHash(creator, p);
        vm.expectEmit(true, false, false, true, address(lp));
        emit PearityLaunchpad.PqSignature(0, p.pqPublicKey, p.pqSignature);
        vm.prank(creator);
        (uint256 id,) = lp.launch{value: FEE}(p);
        PearityLaunchpad.Launch memory l = lp.getLaunch(id);
        assertEq(l.launchHash, expected, "stored hash is the one that was signed");
        assertEq(l.pqKeyHash, keccak256(p.pqPublicKey));
        assertEq(l.blockNumber, block.number);
    }

    /// The launch hash binds every parameter: changing any of them changes the hash.
    function test_launchHashBindsParameters() public {
        PearityLaunchpad.LaunchParams memory p = params(BABAB, -169200, 1 ether, keccak256("x"), creator);
        bytes32 h = lp.launchHash(creator, p);
        assertTrue(h != lp.launchHash(trader, p), "creator");
        p.initialBuy = 2 ether; assertTrue(h != lp.launchHash(creator, p), "initialBuy"); p.initialBuy = 1 ether;
        p.quote = JDON; assertTrue(h != lp.launchHash(creator, p), "quote"); p.quote = BABAB;
        p.launchTick = -169000; assertTrue(h != lp.launchHash(creator, p), "tick"); p.launchTick = -169200;
        p.symbol = "OTHER"; assertTrue(h != lp.launchHash(creator, p), "symbol");
    }

    /// No function can take the liquidity NFT out: the position manager only lets its owner act on it.
    function test_positionIsHeldByLaunchpad() public {
        (uint256 id,) = doLaunch(BABAB, -169200, 0, keccak256("n"));
        uint256 pos = lp.getLaunch(id).positionId;
        (bool ok, bytes memory r) = NPM.staticcall(abi.encodeWithSignature("ownerOf(uint256)", pos));
        assertTrue(ok);
        assertEq(abi.decode(r, (address)), address(lp));
    }
}
