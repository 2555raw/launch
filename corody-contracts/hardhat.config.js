require("@nomicfoundation/hardhat-ethers");
require("@nomicfoundation/hardhat-chai-matchers");

/** Corody contracts. Deploy targets read their keys from the environment, never from this file. */
const accounts = process.env.DEPLOYER_KEY ? [process.env.DEPLOYER_KEY] : [];
module.exports = {
  solidity: { version: "0.8.24", settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: "cancun" } },
  networks: {
    // FORK=1 npx hardhat node: a local copy of Elysium mainnet (chain 99901) for trying the launch page and the app
    ...(process.env.FORK ? { hardhat: { chainId: 99901, forking: { url: process.env.ELYSIUM_RPC || "https://rpc.elysium.kinetiq.xyz" } } } : {}),
    elysium: { url: process.env.ELYSIUM_RPC || "https://rpc.elysium.kinetiq.xyz", chainId: 99901, accounts },
  },
};
