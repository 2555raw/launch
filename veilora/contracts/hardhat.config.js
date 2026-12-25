require("@nomicfoundation/hardhat-toolbox");

// Keys never live in this repository. Set them in the shell or in a local .env
// that is git-ignored. A missing key simply disables that network.
const DEPLOYER_KEY = process.env.VEILORA_DEPLOYER_KEY;
const accounts = DEPLOYER_KEY ? [DEPLOYER_KEY] : [];

module.exports = {
  solidity: {
    version: "0.8.24",
    settings: { optimizer: { enabled: true, runs: 500 }, evmVersion: "cancun" },
  },
  networks: {
    bscTestnet: {
      url: process.env.BSC_TESTNET_RPC || "https://bsc-testnet-rpc.publicnode.com",
      chainId: 97,
      accounts,
    },
    bsc: {
      url: process.env.BSC_RPC || "https://bsc-rpc.publicnode.com",
      chainId: 56,
      accounts,
    },
  },
  etherscan: {
    // Etherscan API v2 covers BscScan (chain 56 and 97) with one key.
    apiKey: process.env.ETHERSCAN_API_KEY || "",
  },
  sourcify: { enabled: false },
};
