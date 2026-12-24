/* Deploys PearityLaunchpad from the connected wallet (MetaMask), same arguments as contracts/script/Deploy.s.sol. */
import { pub, wireConnectButtons, onAccount, getWallet, getAccount, short, LAUNCHPAD } from "./chain.mjs";
import { constructorAbi, bytecode } from "./deploy-artifact.mjs";
import { bsc, getAddress } from "./vendor/chain-libs.js";

const FACTORY = "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865"; // PancakeSwap V3
const NPM = "0x46A15B0b27311cedF172AB29E4f4766fbE7F4364"; // PancakeSwap V3 positions
const LAUNCH_FEE = 5000000000000000n; // 0.005 BNB
const QUOTES = [
  ["BABAB", "Alibaba", "0x4eF9d3062c7F6ebA4AAE4990c5036598C6eff4ec"],
  ["JDon", "JD.com", "0xE92bE960aE64F6a914Ca77014CaC9E56DE7f36C1"],
  ["BIDUon", "Baidu", "0x467e59ce5D5fe01686D4A80dd1E1DAE13549AA6c"],
  ["LIon", "Li Auto", "0x9810beac9af3C30d14cFB61cDd557E160f60FD50"],
  ["BILIon", "Bilibili", "0x91fc7371d6dE682A1e8CFcB4EB7dA693312A03a4"],
  ["TCENTx", "Tencent", "0xfa15e42C18CF57aEEf4b1baC1CEE7754af7CFe42"],
  ["MINIMAXx", "MiniMax", "0x561a48C0019219a620F60387D483A1F30EbF7ce9"],
  ["PDDon", "PDD", "0xF3e82EA164CB344B2b11Bad4c24b0Ea4F7BA4714"],
  ["NTESon", "NetEase", "0x282973969118F9fe39bf2FF3D8DD1EFEE82CCb11"],
  ["NIOon", "NIO", "0xC6f9eDbeE6042a237D72493bBdA3eE2c3c62F708"],
  ["TCOMon", "Trip.com", "0x6459303F58244Ff1E7A42b90aA3782Dfb6Ca6969"],
  ["FUTUon", "Futu", "0x5acf40056ED51C8bBCD1b125Ef803581Ac89A627"],
];

const $ = (id) => document.getElementById(id);
const toastMsg = (m) => (typeof toast === "function" ? toast(m) : alert(m));
const status = (m, err = false) => { $("status").textContent = m; $("status").className = "dp-status" + (err ? " err" : ""); };

$("kvFactory").textContent = FACTORY;
$("kvNpm").textContent = NPM;
$("quotes").innerHTML = QUOTES.map(([t, n, a]) => `<div><b>${t}</b> <span>${n} · ${short(a)}</span></div>`).join("");

const treasuryInput = $("treasury");
const validTreasury = () => { try { return getAddress(treasuryInput.value.trim()); } catch { return null; } };
const refresh = () => { $("deployBtn").disabled = !(getAccount() && validTreasury()); };
treasuryInput.addEventListener("input", refresh);

wireConnectButtons(toastMsg);
onAccount((a) => {
  if (a && !treasuryInput.value) treasuryInput.value = a;
  if (a) $("acctHint").textContent = `Connected: ${a}. This wallet will own the launchpad.`;
  refresh();
});

if (LAUNCHPAD) status(`The site already points to a launchpad at ${LAUNCHPAD}. Deploying again creates a second, separate contract.`);

const showDone = (addr) => {
  $("done").hidden = false;
  $("doneAddr").textContent = addr;
  $("doneScan").href = `https://bscscan.com/address/${addr}`;
  $("doneCopy").onclick = (e) => { e.preventDefault(); navigator.clipboard?.writeText(addr).then(() => toastMsg("Address copied")); };
  $("done").scrollIntoView({ behavior: "smooth", block: "center" });
};
try { const prev = localStorage.getItem("pearity.deployed"); if (prev) showDone(prev); } catch {}

$("deployBtn").addEventListener("click", async () => {
  const treasury = validTreasury();
  const wallet = getWallet(), account = getAccount();
  if (!wallet || !account || !treasury) return;
  $("deployBtn").disabled = true;
  try {
    status("Confirm the transaction in MetaMask…");
    const hash = await wallet.deployContract({
      abi: constructorAbi, bytecode, account, chain: bsc,
      args: [FACTORY, NPM, treasury, LAUNCH_FEE, QUOTES.map((q) => q[2])],
    });
    status(`Sent: ${hash}. Waiting for BNB Chain to include it…`);
    const r = await pub.waitForTransactionReceipt({ hash });
    if (r.status !== "success" || !r.contractAddress) throw new Error("The deployment transaction failed on-chain.");
    const addr = getAddress(r.contractAddress);
    try { localStorage.setItem("pearity.deployed", addr); } catch {}
    status(`Done in block ${r.blockNumber}.`);
    showDone(addr);
  } catch (e) {
    status(e.shortMessage || e.message, true);
    refresh();
  }
});
