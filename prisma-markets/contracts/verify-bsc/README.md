# Verifying Rodra's BNB Chain contracts on BscScan

All three are already verified on Sourcify (exact match, creation and runtime):
https://repo.sourcify.dev/56/0x180053ca604ef797141A1A8801fBF86825dbdE47
https://repo.sourcify.dev/56/0x1B40711bee182dB336599B256875Bb781971A179
https://repo.sourcify.dev/56/0x0eEcaA31310E412A61271C18091c536Cc48FA813

For BscScan, open `https://bscscan.com/verifyContract?a=<address>`, then:

- Compiler type: **Solidity (Standard-Json-Input)**
- Compiler version: **v0.8.28+commit.7893614a**
- License: MIT
- Upload the matching `*.standard-input.json` from this folder.
- Contract name, when asked: the value in the table below.
- Constructor arguments: only the router has them, in `index-router.constructor-args.txt`.

| Contract | Address | Name | Constructor arguments |
| --- | --- | --- | --- |
| Index factory | 0x180053ca604ef797141A1A8801fBF86825dbdE47 | src/VerdexIndex.sol:VerdexIndexFactory | none |
| Index router | 0x1B40711bee182dB336599B256875Bb781971A179 | src/VerdexIndexRouterPCS.sol:VerdexIndexRouterPCS | index-router.constructor-args.txt |
| Quantum Vault | 0x0eEcaA31310E412A61271C18091c536Cc48FA813 | src/RodraQuantumVault.sol:RodraQuantumVault | none |

Router constructor: PancakeSwap v3 factory 0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865, USDT
0x55d398326f99059fF775485246999027B3197955, no fee-exempt token, treasury
0x2385192bD41fC7C907efCf80C4Db0B3D81ee05AD, fee 25 bps. Sourcify's creation match confirms these.
