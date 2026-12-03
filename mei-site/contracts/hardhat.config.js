require('@nomicfoundation/hardhat-toolbox');
const accounts = process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [];
module.exports = {
  solidity: { version: '0.8.24', settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: 'paris' } },
  paths: { sources: './src' },
  networks: {
    bsc: { url: process.env.BSC_RPC || 'https://bsc-dataseed.bnbchain.org', chainId: 56, accounts },
    bscTestnet: { url: process.env.BSC_TESTNET_RPC || 'https://data-seed-prebsc-1-s1.bnbchain.org:8545', chainId: 97, accounts },
  },
  etherscan: { apiKey: process.env.BSCSCAN_KEY || '' },
};
