// Bundled into ../vendor/chain-libs.js so the site never loads wallet or signing code from a CDN.
export { createPublicClient, createWalletClient, custom, http, parseAbi, getAddress, formatUnits, parseUnits, decodeEventLog, toHex, hexToBytes, keccak256 } from "viem";
export { bsc } from "viem/chains";
export { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";
