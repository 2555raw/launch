// Wallet and launchpad contract access for the Pearity pages.
// viem and ML-DSA come from a local bundle (tools/package.json: npm run vendor), never from a CDN.
import {
  createPublicClient, createWalletClient, custom, http, parseAbi, getAddress, formatUnits, bsc,
} from "./vendor/chain-libs.js";

/** The deployed PearityLaunchpad on BNB Chain (source verified on Sourcify, exact match). */
export const LAUNCHPAD = "0x475c98c8842D10d78012F87D20Ef342BEFDE0a6c";

export const RPC = "https://bsc-rpc.publicnode.com";
export const pub = createPublicClient({ chain: bsc, transport: http(RPC) });

const LAUNCH_TUPLE =
  "(string name, string symbol, address quote, int24 launchTick, uint160 sqrtPriceX96, uint256 initialBuy, bytes32 salt, string meta, bytes pqPublicKey, bytes pqSignature)";
const LAUNCH_STRUCT =
  "(address token, address quote, address pool, address creator, uint256 positionId, int24 launchTick, uint64 createdAt, uint64 blockNumber, bytes32 launchHash, bytes32 pqKeyHash)";

export const launchpadAbi = parseAbi([
  `function launch(${LAUNCH_TUPLE} p) payable returns (uint256 id, address token)`,
  `function launchHash(address creator, ${LAUNCH_TUPLE} p) view returns (bytes32)`,
  "function predictToken(address creator, string name, string symbol, bytes32 salt) view returns (address)",
  "function launchFee() view returns (uint256)",
  "function launchCount() view returns (uint256)",
  `function getLaunches(uint256 offset, uint256 count) view returns (${LAUNCH_STRUCT}[])`,
  "function collectFees(uint256 id) returns (uint256 tokenAmount, uint256 quoteAmount)",
  "event Launched(uint256 indexed id, address indexed token, address indexed quote, address pool, address creator, int24 launchTick, uint256 positionId, bytes32 launchHash, bytes32 pqKeyHash)",
  "event PqSignature(uint256 indexed id, bytes publicKey, bytes signature)",
  "event InitialBuy(uint256 indexed id, address indexed buyer, uint256 quoteIn, uint256 tokensOut)",
]);

export const erc20Abi = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address, address) view returns (uint256)",
  "function approve(address, uint256) returns (bool)",
  "function name() view returns (string)",
  "function symbol() view returns (string)",
]);

let wallet = null;
let account = null;
const listeners = new Set();
export const onAccount = (fn) => { listeners.add(fn); fn(account); };
const emit = () => listeners.forEach((fn) => fn(account));
export const getAccount = () => account;
export const getWallet = () => wallet;

export const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
export const fmt = (v, d = 4) => Number(formatUnits(v, 18)).toLocaleString("en-US", { maximumFractionDigits: d });

// EIP-6963: wallets announce themselves; we keep them to pick MetaMask first.
const announced = [];
window.addEventListener("eip6963:announceProvider", (e) => announced.push(e.detail));
window.dispatchEvent(new Event("eip6963:requestProvider"));
let provider = null;

/** MetaMask if it is installed, otherwise any injected wallet, otherwise null. */
function pickProvider() {
  const mm = announced.find((d) => d.info?.rdns === "io.metamask");
  if (mm) return mm.provider;
  const inj = window.ethereum;
  if (!inj) return announced[0]?.provider || null;
  return inj.providers?.find((p) => p.isMetaMask) || inj;
}

const METAMASK_DOWNLOAD = "https://metamask.io/download/";
const isMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

/** Connects MetaMask (or another wallet) and makes sure it is on BNB Chain. */
export async function connect() {
  const eth = pickProvider();
  if (!eth) {
    if (isMobile()) {
      // opens this page inside the MetaMask app (or the store to install it)
      location.href = `https://metamask.app.link/dapp/${location.host}${location.pathname}${location.search}`;
    } else {
      window.open(METAMASK_DOWNLOAD, "_blank", "noopener");
    }
    throw new Error("MetaMask not found. Install it, then click Connect wallet again.");
  }
  provider = eth;
  const [a] = await eth.request({ method: "eth_requestAccounts" });
  try {
    await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x38" }] });
  } catch (e) {
    if (e?.code !== 4902) throw e;
    await eth.request({
      method: "wallet_addEthereumChain",
      params: [{ chainId: "0x38", chainName: "BNB Smart Chain", nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 }, rpcUrls: [RPC], blockExplorerUrls: ["https://bscscan.com"] }],
    });
  }
  wallet = createWalletClient({ chain: bsc, transport: custom(eth) });
  account = getAddress(a);
  if (!eth._pearityHooked) {
    eth._pearityHooked = true;
    eth.on?.("accountsChanged", (x) => { account = x?.[0] ? getAddress(x[0]) : null; emit(); });
    eth.on?.("chainChanged", () => location.reload());
  }
  emit();
  return account;
}

/** Wires every [data-connect] button on the page. */
export function wireConnectButtons(toast) {
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-connect]");
    if (!b) return;
    if (account) return;
    try { await connect(); } catch (err) { toast(err.shortMessage || err.message); }
  });
  onAccount((a) => document.querySelectorAll("[data-connect]").forEach((b) => {
    b.textContent = a ? short(a) : b.dataset.label || "Connect wallet";
  }));
}

export async function chainId() {
  return Number(await (provider || pickProvider()).request({ method: "eth_chainId" }));
}

/** Checks a launch's ML-DSA-44 signature from its on-chain event, in the browser. */
export async function verifyLaunch(id, l) {
  const { ml_dsa44, hexToBytes, keccak256 } = await import("./vendor/chain-libs.js");
  const logs = await pub.getContractEvents({ address: LAUNCHPAD, abi: launchpadAbi, eventName: "PqSignature", args: { id }, fromBlock: l.blockNumber, toBlock: l.blockNumber });
  if (!logs.length) return false;
  const { publicKey, signature } = logs[0].args;
  if (keccak256(publicKey) !== l.pqKeyHash) return false;
  return ml_dsa44.verify(hexToBytes(signature), hexToBytes(l.launchHash), hexToBytes(publicKey));
}
