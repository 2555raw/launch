// Verifies the ML-DSA-44 signature of a Pearity launch from its on-chain events.
// usage: node verify-launch.mjs <launchpad address> <launch id> [rpc url]
import { createPublicClient, http, parseAbiItem, hexToBytes } from "viem";
import { bsc } from "viem/chains";
import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";

const [lp, idArg, rpc = "https://bsc-rpc.publicnode.com"] = process.argv.slice(2);
if (!lp || idArg === undefined) { console.error("usage: node verify-launch.mjs <launchpad> <id> [rpc]"); process.exit(2); }
const id = BigInt(idArg);
const client = createPublicClient({ chain: bsc, transport: http(rpc) });
const launched = parseAbiItem("event Launched(uint256 indexed id, address indexed token, address indexed quote, address pool, address creator, int24 launchTick, uint256 positionId, bytes32 launchHash, bytes32 pqKeyHash)");
const pq = parseAbiItem("event PqSignature(uint256 indexed id, bytes publicKey, bytes signature)");

const launch = await client.readContract({ address: lp, abi: [parseAbiItem("function getLaunch(uint256) view returns ((address token, address quote, address pool, address creator, uint256 positionId, int24 launchTick, uint64 createdAt, uint64 blockNumber, bytes32 launchHash, bytes32 pqKeyHash))")], functionName: "getLaunch", args: [id] });
const logs = await client.getLogs({ address: lp, event: pq, args: { id }, fromBlock: launch.blockNumber, toBlock: launch.blockNumber });
if (!logs.length) { console.error("PqSignature event not found"); process.exit(1); }
const { publicKey, signature } = logs[0].args;
const pk = hexToBytes(publicKey), sig = hexToBytes(signature), msg = hexToBytes(launch.launchHash);
const ok = ml_dsa44.verify(sig, msg, pk);
const { keccak256 } = await import("viem");
const keyMatches = keccak256(publicKey) === launch.pqKeyHash;
console.log(JSON.stringify({ id: String(id), token: launch.token, creator: launch.creator, launchHash: launch.launchHash,
  publicKeyBytes: pk.length, signatureBytes: sig.length, keyHashMatches: keyMatches, signatureValid: ok }, null, 2));
process.exit(ok && keyMatches ? 0 : 1);
