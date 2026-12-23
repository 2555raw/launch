// Creates this launchpad's own platform on Raydium LaunchLab, so its 1% fee goes to your wallet.
//
//   ADMIN_KEYPAIR=./admin-keypair.json RPC_URL=https://... node scripts/create-platform.mjs          (builds and simulates)
//   ADMIN_KEYPAIR=./admin-keypair.json RPC_URL=https://... node scripts/create-platform.mjs --send   (sends it)
//
// ADMIN_KEYPAIR is a Solana CLI keypair file (a JSON array of 64 numbers). That wallet becomes the
// platform admin and receives the fees; it pays about 0.01 SOL of rent. Keep the file out of git.
// Print the platform ID it gives you into NEXT_PUBLIC_PLATFORM_ID.
import fs from "node:fs";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { Raydium, TxVersion, LAUNCHPAD_PROGRAM, getPdaPlatformId } from "@raydium-io/raydium-sdk-v2";
import BN from "bn.js";

const NAME = process.env.PLATFORM_NAME || "Sombra";
const WEB = process.env.PLATFORM_WEB || "https://sombra.fun";
const IMG = process.env.PLATFORM_IMG || "https://sombra.fun/icon.svg";
// Raydium's CPMM config that graduated pools use (the one in use by LaunchLab platforms today).
const CPMM_CONFIG = new PublicKey("D4FPEruKEHrG5TenZ2mpDGEfu1iUvTiqBxvpU8HLBvC2");

const send = process.argv.includes("--send");
const file = process.env.ADMIN_KEYPAIR;
if (!file) {
  console.error("Set ADMIN_KEYPAIR to a keypair file.");
  process.exit(1);
}
const admin = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(file, "utf8"))));
const connection = new Connection(process.env.RPC_URL || "https://api.mainnet-beta.solana.com", "confirmed");
const raydium = await Raydium.load({ connection, owner: admin, cluster: "mainnet", disableLoadToken: true, disableFeatureCheck: true });

const { transaction, execute } = await raydium.launchpad.createPlatformConfig({
  programId: LAUNCHPAD_PROGRAM,
  platformAdmin: admin.publicKey,
  platformClaimFeeWallet: admin.publicKey,
  platformLockNftWallet: admin.publicKey,
  platformVestingWallet: admin.publicKey,
  cpConfigId: CPMM_CONFIG,
  // Who holds the locked LP once a coin graduates: all of it to the platform here, as in most LaunchLab platforms.
  migrateCpLockNftScale: { platformScale: new BN(1_000_000), creatorScale: new BN(0), burnScale: new BN(0) },
  transferFeeExtensionAuth: admin.publicKey,
  feeRate: new BN(10_000), // 1% to the platform
  creatorFeeRate: new BN(5_000), // 0.5% to the launcher
  name: NAME,
  web: WEB,
  img: IMG,
  txVersion: TxVersion.V0,
});

const platformId = getPdaPlatformId(LAUNCHPAD_PROGRAM, admin.publicKey).publicKey.toBase58();
console.log("Admin:      ", admin.publicKey.toBase58());
console.log("Platform ID:", platformId);

if (!send) {
  const sim = await connection.simulateTransaction(transaction, { sigVerify: false });
  console.log("Simulation:", sim.value.err ? JSON.stringify(sim.value.err) : "ok");
  for (const l of sim.value.logs ?? []) console.log("  ", l);
  console.log("\nNothing sent. Run again with --send to create the platform.");
} else {
  const { txId } = await execute({ sendAndConfirm: true });
  console.log("Created:", `https://solscan.io/tx/${txId}`);
  console.log(`\nSet NEXT_PUBLIC_PLATFORM_ID=${platformId} and redeploy.`);
}
