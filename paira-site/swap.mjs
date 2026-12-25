/* In-site swap for stock tokens, routed through PancakeSwap V3 (Smart Router + QuoterV2).
   Every transaction is built here and signed in the user's own wallet; Pearity never holds funds. */
import { pub, erc20Abi, connect, getAccount, getWallet, onAccount } from "./chain.mjs";
import { bsc, parseAbi, parseUnits, formatUnits } from "./vendor/chain-libs.js";

const ROUTER = "0x13f4EA83D0bd40E75C8222255bc855a974568Dd4"; // PancakeSwap Smart Router
const QUOTER = "0xB048Bbc1Ee6b733FFfCFb9e9CeF7375518e25997"; // PancakeSwap V3 QuoterV2
const WBNB = "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c";
const USDT = "0x55d398326f99059fF775485246999027B3197955";
const FEES = [100, 500, 2500, 10000];
const quoterAbi = parseAbi(["function quoteExactInput(bytes path, uint256 amountIn) view returns (uint256 amountOut, uint160[] a, uint32[] b, uint256 gas)"]);
const routerAbi = parseAbi(["struct P { bytes path; address recipient; uint256 amountIn; uint256 amountOutMinimum; }", "function exactInput(P params) payable returns (uint256)"]);
const xferAbi = parseAbi(["function transfer(address to, uint256 v) returns (bool)"]);

const path = (hops) => "0x" + hops.map((h) => (typeof h === "number" ? h.toString(16).padStart(6, "0") : h.slice(2).toLowerCase())).join("");
const num = (v, d = 6) => Number(formatUnits(v, 18)).toLocaleString("en-US", { maximumFractionDigits: d });
const say = (m) => (window.Pearity?.toast ? window.Pearity.toast(m) : alert(m));
const ERRORS = {
  "0x349e7009": "The token's issuer blocks this wallet (UserSanctioned). Nothing was sent.",
  "Too little received": "The price moved more than your slippage allows. Try again or raise the slippage.",
};
const explain = (e) => {
  const raw = e?.shortMessage || e?.message || String(e);
  const k = Object.keys(ERRORS).find((x) => raw.includes(x) || JSON.stringify(e?.cause?.data ?? "").includes(x));
  return k ? ERRORS[k] : /rejected|denied/i.test(raw) ? "You rejected it in your wallet." : raw.split("\n")[0];
};

/** Routes a stock token can use: returns candidate paths for the current direction. */
function routes(side, pay, token) {
  if (side === "sell") return FEES.map((f) => path([token, f, USDT]));
  if (pay === "USDT") return FEES.map((f) => path([USDT, f, token]));
  return [100, 500].flatMap((g) => FEES.map((f) => path([WBNB, g, USDT, f, token])));
}
async function bestQuote(side, pay, token, amountIn) {
  const ps = routes(side, pay, token);
  const rs = await Promise.allSettled(ps.map((p) => pub.readContract({ address: QUOTER, abi: quoterAbi, functionName: "quoteExactInput", args: [p, amountIn] })));
  let best = null;
  rs.forEach((r, i) => { if (r.status === "fulfilled" && (!best || r.value[0] > best.out)) best = { path: ps[i], out: r.value[0] }; });
  return best;
}

/** Mounts the swap box for stock `s` ({ n, onchain, addr, usd }) into `el`. */
function mount(el, s) {
  let side = "buy", pay = "BNB", slip = 1, quote = null, seq = 0, busy = false;
  el.innerHTML = `
    <div class="sw">
      <div class="sw-tabs"><button type="button" data-side="buy" class="on">Buy</button><button type="button" data-side="sell">Sell</button><span class="sw-slip">Slippage <select aria-label="Slippage"><option>0.5</option><option selected>1</option><option>3</option><option>5</option></select>%</span></div>
      <div class="sw-row"><label>You pay</label><div class="sw-in"><input inputmode="decimal" placeholder="0.0" autocomplete="off"><span class="sw-tok" data-from></span></div><small data-bal-from></small></div>
      <div class="sw-row"><label>You receive (estimated)</label><div class="sw-in"><output>—</output><span class="sw-tok" data-to></span></div><small data-info></small></div>
      <button type="button" class="btn btn-white sw-go">Connect wallet</button>
      <div class="sw-msg" role="status"></div>
      <p class="sw-fine">Routed through PancakeSwap V3 and signed in your wallet. Pearity takes no fee and never holds your funds.</p>
    </div>`;
  const q = (x) => el.querySelector(x);
  const input = q("input"), out = q("output"), go = q(".sw-go"), msg = q(".sw-msg");
  const tokIn = () => (side === "sell" ? s.addr : pay === "BNB" ? null : USDT);
  const symIn = () => (side === "sell" ? s.onchain : pay);
  const symOut = () => (side === "sell" ? "USDT" : s.onchain);

  async function balances() {
    const a = getAccount();
    if (!a) { q("[data-bal-from]").textContent = ""; return; }
    try {
      const b = tokIn() ? await pub.readContract({ address: tokIn(), abi: erc20Abi, functionName: "balanceOf", args: [a] }) : await pub.getBalance({ address: a });
      q("[data-bal-from]").innerHTML = `Balance: <a href="#" data-max>${num(b)} ${symIn()}</a>`;
      q("[data-max]").onclick = (e) => { e.preventDefault(); const keep = tokIn() ? 0n : parseUnits("0.002", 18); const v = b > keep ? b - keep : 0n; input.value = formatUnits(v, 18); requote(); };
    } catch { /* ignore */ }
  }
  function paint() {
    el.querySelectorAll("[data-side]").forEach((b) => b.classList.toggle("on", b.dataset.side === side));
    q("[data-from]").innerHTML = side === "sell" ? s.onchain : `<select aria-label="Pay with"><option${pay === "BNB" ? " selected" : ""}>BNB</option><option${pay === "USDT" ? " selected" : ""}>USDT</option></select>`;
    q("[data-to]").textContent = symOut();
    const sel = q("[data-from] select");
    if (sel) sel.onchange = () => { pay = sel.value; paint(); balances(); requote(); };
    go.textContent = busy ? go.textContent : !getAccount() ? "Connect wallet" : `${side === "buy" ? "Buy" : "Sell"} ${s.onchain}`;
  }
  async function requote() {
    const my = ++seq;
    quote = null; out.textContent = "…"; q("[data-info]").textContent = "";
    let amt;
    try { amt = parseUnits((input.value || "0").replace(",", "."), 18); } catch { amt = 0n; }
    if (amt <= 0n) { out.textContent = "—"; return; }
    const best = await bestQuote(side, pay, s.addr, amt).catch(() => null);
    if (my !== seq) return;
    if (!best || best.out === 0n) { out.textContent = "—"; q("[data-info]").textContent = "No PancakeSwap V3 route for this amount."; return; }
    quote = { amt, ...best };
    out.textContent = num(best.out);
    const min = (best.out * BigInt(Math.round((100 - slip) * 100))) / 10000n;
    q("[data-info]").textContent = `Minimum after ${slip}% slippage: ${num(min)} ${symOut()}`;
  }
  let t;
  input.addEventListener("input", () => { clearTimeout(t); t = setTimeout(requote, 350); });
  q(".sw-slip select").onchange = (e) => { slip = Number(e.target.value); requote(); };
  el.querySelectorAll("[data-side]").forEach((b) => (b.onclick = () => { side = b.dataset.side; input.value = ""; paint(); balances(); requote(); }));

  go.onclick = async () => {
    if (busy) return;
    msg.className = "sw-msg"; msg.textContent = "";
    try {
      if (!getAccount()) { await connect(); return; }
      if (!quote) throw new Error("Enter an amount first.");
      busy = true; go.disabled = true;
      const account = getAccount(), wallet = getWallet();
      // 1. a blocked wallet fails here, before anything is signed
      const recvToken = side === "sell" ? USDT : s.addr;
      await pub.simulateContract({ account: ROUTER, address: recvToken, abi: xferAbi, functionName: "transfer", args: [account, 0n] });
      // 2. approval for token inputs
      if (tokIn()) {
        const have = await pub.readContract({ address: tokIn(), abi: erc20Abi, functionName: "balanceOf", args: [account] });
        if (have < quote.amt) throw new Error(`Not enough ${symIn()}.`);
        const allow = await pub.readContract({ address: tokIn(), abi: erc20Abi, functionName: "allowance", args: [account, ROUTER] });
        if (allow < quote.amt) {
          go.textContent = `Approve ${symIn()} in your wallet…`;
          const h = await wallet.writeContract({ account, chain: bsc, address: tokIn(), abi: erc20Abi, functionName: "approve", args: [ROUTER, quote.amt] });
          await pub.waitForTransactionReceipt({ hash: h });
        }
      }
      // 3. fresh quote, then simulate and send the swap
      const best = await bestQuote(side, pay, s.addr, quote.amt);
      if (!best) throw new Error("No route right now. Try again.");
      const min = (best.out * BigInt(Math.round((100 - slip) * 100))) / 10000n;
      const value = tokIn() ? 0n : quote.amt;
      const args = [{ path: best.path, recipient: account, amountIn: quote.amt, amountOutMinimum: min }];
      await pub.simulateContract({ account, address: ROUTER, abi: routerAbi, functionName: "exactInput", args, value });
      go.textContent = "Confirm the swap in your wallet…";
      const hash = await wallet.writeContract({ account, chain: bsc, address: ROUTER, abi: routerAbi, functionName: "exactInput", args, value });
      go.textContent = "Waiting for BNB Chain…";
      const r = await pub.waitForTransactionReceipt({ hash });
      if (r.status !== "success") throw new Error("The swap failed on-chain.");
      msg.className = "sw-msg ok";
      msg.innerHTML = `Swapped. <a href="https://bscscan.com/tx/${hash}" target="_blank" rel="noopener">View on BscScan ↗</a>`;
      say("Swap confirmed");
      input.value = ""; requote();
    } catch (e) {
      console.warn("swap", e); msg.className = "sw-msg bad"; msg.textContent = explain(e);
    } finally {
      busy = false; go.disabled = false; paint(); balances();
    }
  };
  onAccount(() => { paint(); balances(); });
  paint();
}

/** Stocks whose main pool is PancakeSwap V3 against USDT (others get an external link). */
const V3 = new Set(["BABAB", "BILIon", "PDDon"]);
window.PearitySwap = { mount, supports: (sym) => V3.has(sym) };
document.dispatchEvent(new CustomEvent("pearity:swap-ready"));
