/* Hands PearityLaunchpad's ownership to an OpenZeppelin TimelockController run by a Safe. */
import { pub, wireConnectButtons, onAccount, getWallet, getAccount, LAUNCHPAD } from "./chain.mjs";
import { constructorAbi, timelockAbi, bytecode } from "./timelock-artifact.mjs";
import { bsc, getAddress, parseAbi } from "./vendor/chain-libs.js";

const ZERO32 = "0x" + "0".repeat(64);
const ACCEPT = "0x79ba5097"; // acceptOwnership()
const lpAbi = parseAbi([
  "function owner() view returns (address)",
  "function pendingOwner() view returns (address)",
  "function transferOwnership(address to)",
]);
const KEY = "pearity.timelock";
const $ = (id) => document.getElementById(id);
const toastMsg = (m) => (typeof toast === "function" ? toast(m) : alert(m));
const status = (el, m, err = false) => { $(el).textContent = m; $(el).className = "dp-status" + (err ? " err" : ""); };
const addr = (v) => { try { return getAddress(String(v).trim()); } catch { return null; } };
const copyBtn = (v) => `<button class="cp" type="button" data-copy="${v}">Copy</button>`;

let timelock = null;
let delaySec = null;
try { timelock = addr(localStorage.getItem(KEY)); } catch {}

const hours = () => { const h = Math.floor(Number($("hours").value)); return Number.isFinite(h) && h >= 24 ? h : null; };

function renderSchedule() {
  const d = delaySec ?? (hours() ? hours() * 3600 : null);
  const rows = [
    ["Contract (To)", timelock || "deploy or paste the timelock first"],
    ["ABI", JSON.stringify(timelockAbi.filter((f) => f.name === "schedule" || f.name === "execute"))],
    ["target", LAUNCHPAD],
    ["value", "0"],
    ["data", ACCEPT],
    ["predecessor", ZERO32],
    ["salt", ZERO32],
    ["delay", d ? String(d) : "—"],
  ];
  $("schedKv").innerHTML = rows.map(([k, v]) => {
    const ready = k !== "Contract (To)" || timelock;
    const shown = k === "ABI" ? "schedule + execute (JSON)" : v;
    return `<span>${k}</span><span class="mono">${shown}${ready && v !== "—" ? copyBtn(k === "ABI" ? "abi" : v) : ""}</span>`;
  }).join("");
}

async function refresh() {
  $("sLp").textContent = LAUNCHPAD;
  try {
    const [o, p] = await Promise.all([
      pub.readContract({ address: LAUNCHPAD, abi: lpAbi, functionName: "owner" }),
      pub.readContract({ address: LAUNCHPAD, abi: lpAbi, functionName: "pendingOwner" }),
    ]);
    $("sOwner").innerHTML = o.toLowerCase() === timelock?.toLowerCase() ? `<span class="ok">${o} ✓ timelock</span>` : o;
    $("sPending").textContent = /^0x0+$/.test(p) ? "none" : p;
    if (timelock) {
      $("sTl").textContent = timelock;
      delaySec = Number(await pub.readContract({ address: timelock, abi: timelockAbi, functionName: "getMinDelay" }));
      $("sDelay").textContent = `${delaySec / 3600} hours`;
      const id = await pub.readContract({ address: timelock, abi: timelockAbi, functionName: "hashOperation", args: [LAUNCHPAD, 0n, ACCEPT, ZERO32, ZERO32] });
      const ts = Number(await pub.readContract({ address: timelock, abi: timelockAbi, functionName: "getTimestamp", args: [id] }));
      const now = Date.now() / 1000;
      $("opState").innerHTML = ts === 0 ? "not scheduled yet"
        : ts === 1 ? `<span class="ok">executed ✓</span>`
        : ts > now ? `<span class="wait">scheduled · ready ${new Date(ts * 1000).toLocaleString()}</span>`
        : `<span class="ok">ready to execute</span>`;
    }
  } catch (e) { console.warn(e); }
  renderSchedule();
  const a = getAccount();
  $("deployBtn").disabled = !(a && addr($("safe").value) && hours());
  $("offerBtn").disabled = !(a && timelock);
}

function setTimelock(t) {
  timelock = t;
  try { localStorage.setItem(KEY, t); } catch {}
  $("tlIn").value = t;
  refresh();
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-copy]");
  if (!b) return;
  const text = b.dataset.copy === "abi" ? JSON.stringify(timelockAbi.filter((f) => f.name === "schedule" || f.name === "execute")) : b.dataset.copy;
  navigator.clipboard?.writeText(text).then(() => toastMsg("Copied"));
});
["safe", "hours"].forEach((id) => $(id).addEventListener("input", refresh));
$("tlIn").addEventListener("change", () => { const t = addr($("tlIn").value); if (t) setTimelock(t); else status("deployStatus", "That is not a valid address.", true); });
if (timelock) $("tlIn").value = timelock;

wireConnectButtons(toastMsg);
onAccount(() => refresh());

$("deployBtn").addEventListener("click", async () => {
  const safe = addr($("safe").value), h = hours(), wallet = getWallet(), account = getAccount();
  if (!safe || !h || !wallet || !account) return;
  $("deployBtn").disabled = true;
  try {
    status("deployStatus", "Confirm the transaction in MetaMask…");
    const hash = await wallet.deployContract({ abi: constructorAbi, bytecode, account, chain: bsc, args: [BigInt(h * 3600), [safe], [safe], "0x0000000000000000000000000000000000000000"] });
    status("deployStatus", `Sent: ${hash}. Waiting for BNB Chain…`);
    const r = await pub.waitForTransactionReceipt({ hash });
    if (r.status !== "success" || !r.contractAddress) throw new Error("The deployment failed on-chain.");
    setTimelock(getAddress(r.contractAddress));
    status("deployStatus", `Timelock deployed: ${timelock}. Send this address so it can be verified and shown on the site.`);
  } catch (e) { status("deployStatus", e.shortMessage || e.message, true); refresh(); }
});

$("offerBtn").addEventListener("click", async () => {
  const wallet = getWallet(), account = getAccount();
  if (!wallet || !account || !timelock) return;
  $("offerBtn").disabled = true;
  try {
    status("offerStatus", "Confirm in MetaMask (you must be the current owner)…");
    const hash = await wallet.writeContract({ address: LAUNCHPAD, abi: lpAbi, functionName: "transferOwnership", args: [timelock], account, chain: bsc });
    status("offerStatus", `Sent: ${hash}. Waiting…`);
    const r = await pub.waitForTransactionReceipt({ hash });
    if (r.status !== "success") throw new Error("The transaction failed. Is this wallet the current owner?");
    status("offerStatus", "Done: the timelock is now the pending owner. Continue in your Safe (step 4).");
    refresh();
  } catch (e) { status("offerStatus", e.shortMessage || e.message, true); refresh(); }
});

renderSchedule();
refresh();
setInterval(refresh, 30000);
