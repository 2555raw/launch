require("@nomicfoundation/hardhat-ethers");
require("@nomicfoundation/hardhat-chai-matchers");

/** Corody contracts. Deploy targets read their keys from the environment, never from this file. */
const accounts = process.env.DEPLOYER_KEY ? [process.env.DEPLOYER_KEY] : [];
module.exports = {
  solidity: { version: "0.8.24", settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: "cancun" } },
  networks: {
    elysium: { url: process.env.ELYSIUM_RPC || "https://rpc.elysium.kinetiq.xyz", chainId: 99901, accounts },
  },
};
