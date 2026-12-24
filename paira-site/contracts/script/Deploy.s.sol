// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {PearityLaunchpad} from "../src/PearityLaunchpad.sol";

/// forge script script/Deploy.s.sol --rpc-url bsc --broadcast --ledger   (or --interactive)
/// Env: TREASURY = address that receives launch fees and the treasury half of pool fees.
contract Deploy is Script {
    address constant FACTORY = 0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865; // PancakeSwap V3
    address constant NPM = 0x46A15B0b27311cedF172AB29E4f4766fbE7F4364; // PancakeSwap V3 positions

    function run() external returns (PearityLaunchpad lp) {
        address treasury = vm.envAddress("TREASURY");
        address[] memory q = new address[](12);
        q[0] = 0x4eF9d3062c7F6ebA4AAE4990c5036598C6eff4ec; // BABAB  Alibaba (bStocks)
        q[1] = 0xE92bE960aE64F6a914Ca77014CaC9E56DE7f36C1; // JDon   JD.com (Ondo)
        q[2] = 0x467e59ce5D5fe01686D4A80dd1E1DAE13549AA6c; // BIDUon Baidu (Ondo)
        q[3] = 0x9810beac9af3C30d14cFB61cDd557E160f60FD50; // LIon   Li Auto (Ondo)
        q[4] = 0x91fc7371d6dE682A1e8CFcB4EB7dA693312A03a4; // BILIon Bilibili (Ondo)
        q[5] = 0xfa15e42C18CF57aEEf4b1baC1CEE7754af7CFe42; // TCENTx Tencent (xStocks)
        q[6] = 0x561a48C0019219a620F60387D483A1F30EbF7ce9; // MINIMAXx MiniMax (xStocks)
        q[7] = 0xF3e82EA164CB344B2b11Bad4c24b0Ea4F7BA4714; // PDDon  PDD (Ondo)
        q[8] = 0x282973969118F9fe39bf2FF3D8DD1EFEE82CCb11; // NTESon NetEase (Ondo)
        q[9] = 0xC6f9eDbeE6042a237D72493bBdA3eE2c3c62F708; // NIOon  NIO (Ondo)
        q[10] = 0x6459303F58244Ff1E7A42b90aA3782Dfb6Ca6969; // TCOMon Trip.com (Ondo)
        q[11] = 0x5acf40056ED51C8bBCD1b125Ef803581Ac89A627; // FUTUon Futu (Ondo)
        vm.startBroadcast();
        lp = new PearityLaunchpad(FACTORY, NPM, treasury, 0.005 ether, q);
        vm.stopBroadcast();
        console2.log("PearityLaunchpad", address(lp));
    }
}
