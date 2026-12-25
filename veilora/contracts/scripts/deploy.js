// Deploys AgentVaultFactory. Usage:
//   VEILORA_DEPLOYER_KEY=0x… npx hardhat run scripts/deploy.js --network bscTestnet
// Mainnet deployment is refused unless VEILORA_ALLOW_MAINNET=yes, because the contracts have had an
// internal review only. See ../docs/SECURITY.md.
const fs = require("fs");
const path = require("path");
const { ethers, network } = require("hardhat");
const ADDRESSES = require("./addresses");

async function main() {
  const { chainId } = await ethers.provider.getNetwork();
  const cfg = ADDRESSES[Number(chainId)];
  if (!cfg) throw new Error(`No router configured for chain ${chainId}`);
  if (Number(chainId) === 56 && process.env.VEILORA_ALLOW_MAINNET !== "yes") {
    throw new Error("Mainnet deployment is blocked until an independent audit. Set VEILORA_ALLOW_MAINNET=yes to override.");
  }
  const [deployer] = await ethers.getSigners();
  if (!deployer) throw new Error("Set VEILORA_DEPLOYER_KEY to a funded deployer key.");

  const router = await ethers.getContractAt("IPancakeRouter02", cfg.router);
  const wbnb = await router.WETH();
  if (wbnb.toLowerCase() !== cfg.wbnb.toLowerCase()) throw new Error(`Router WETH() is ${wbnb}, expected ${cfg.wbnb}`);

  const feeRecipient = process.env.VEILORA_FEE_RECIPIENT || ethers.ZeroAddress;
  const feeBps = Number(process.env.VEILORA_FEE_BPS || 0);
  const admin = process.env.VEILORA_ADMIN || deployer.address;

  console.log(`Deploying on ${cfg.name} (${chainId}) from ${deployer.address}`);
  const factory = await ethers.deployContract("AgentVaultFactory", [admin, cfg.router, feeRecipient, feeBps]);
  await factory.waitForDeployment();
  const receipt = await factory.deploymentTransaction().wait();
  const address = await factory.getAddress();
  console.log(`AgentVaultFactory: ${address}`);
  console.log(`${cfg.explorer}/address/${address}`);

  const out = {
    chainId: Number(chainId),
    network: network.name,
    factory: address,
    router: cfg.router,
    wbnb: cfg.wbnb,
    admin,
    feeRecipient,
    feeBps,
    txHash: receipt.hash,
    block: receipt.blockNumber,
    deployedAt: new Date().toISOString(),
  };
  const file = path.join(__dirname, "..", "deployments", `${chainId}.json`);
  fs.writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
  console.log(`Wrote ${file}. Verify with:`);
  console.log(`npx hardhat verify --network ${network.name} ${address} ${admin} ${cfg.router} ${feeRecipient} ${feeBps}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
