// Page script for launch.html
import { LAUNCHPAD, pub, launchpadAbi, erc20Abi, connect, getAccount, getWallet, onAccount, wireConnectButtons, short, fmt } from "./chain.mjs";
import { launchTickFor, sqrtPriceX96For, priceAtTick, SUPPLY } from "./launch-math.mjs";
import { parseUnits, decodeEventLog, toHex, ml_dsa44 } from "./vendor/chain-libs.js";

await new Promise((r) => (window.Pearity ? r() : document.addEventListener("DOMContentLoaded", () => setTimeout(r))));
const { STOCKS, toast } = window.Pearity;
const $ = (s) => document.querySelector(s);
const btn = $("#launchBtn"), box = $("#sigBox");
const TARGET_CAP_USD = 5000;
let mldsa, keys, busy = false, fee = 5000000000000000n;

wireConnectButtons(toast);
if (!LAUNCHPAD) {
  $("#deployNote").hidden = false;
  $("#deployNote").textContent = "The launchpad contract is not deployed yet, so the last step (sending the launch) is switched off. Everything up to it, including the ML-DSA-44 signature, works.";
} else {
  pub.readContract({ address: LAUNCHPAD, abi: launchpadAbi, functionName: "launchFee" }).then((f) => { fee = f; $("#pvFee").textContent = `${fmt(f)} BNB`; }).catch(() => {});
}

const stock = () => STOCKS[window.PEARITY_LAUNCH.sel];
const val = (id) => document.getElementById(id).value.trim();
const tickNow = () => launchTickFor(TARGET_CAP_USD, stock().usd);

function refresh() {
  const s = stock();
  const cap = priceAtTick(tickNow()) * SUPPLY * s.usd;
  $("#pvCap").textContent = `≈ $${Math.round(cap).toLocaleString("en-US")}`;
  const a = getAccount();
  btn.textContent = busy ? btn.textContent : !a ? "Connect wallet to launch" : LAUNCHPAD ? "Sign & launch" : "Sign with ML-DSA-44 (contract not deployed)";
  if (a) {
    pub.readContract({ address: s.addr, abi: erc20Abi, functionName: "balanceOf", args: [a] })
      .then((b) => { $("#rateLbl").textContent = `Balance ${fmt(b)} ${s.onchain} · 1 ${s.onchain} ≈ $${s.usd.toFixed(2)}`; }).catch(() => {});
  }
}
document.addEventListener("pearity:change", refresh);
onAccount(refresh);

function params(creator, salt, pk, sig) {
  const s = stock();
  const buy = val("buy") ? parseUnits(val("buy"), 18) : 0n;
  const meta = JSON.stringify({ description: val("tDesc"), x: val("lX"), telegram: val("lTg"), website: val("lWeb") });
  return { name: val("tName"), symbol: val("tTicker").toUpperCase(), quote: s.addr, launchTick: tickNow(), sqrtPriceX96: 0n,
           initialBuy: buy, salt, meta, pqPublicKey: toHex(pk), pqSignature: toHex(sig) };
}

function show(lines) { box.hidden = false; box.innerHTML = lines.join(""); }

btn.addEventListener("click", async () => {
  if (busy) return;
  try {
    if (!getAccount()) { await connect(); return; }
    const name = val("tName"), sym = val("tTicker");
    if (!name || !sym) return show([`<span class="bad">Add a name and a ticker first.</span>`]);
    if (name.length > 64 || sym.length > 10) return show([`<span class="bad">Name up to 64 characters, ticker up to 10.</span>`]);
    if (stock().noPrice) toast(`No live price for ${stock().onchain}: the starting market cap is an estimate.`);
    busy = true;
    const creator = getAccount();
    const salt = toHex(crypto.getRandomValues(new Uint8Array(32)));

    // 1. ML-DSA-44 key and signature over the contract's own launch hash
    btn.textContent = "Signing with ML-DSA-44…";
    mldsa ||= ml_dsa44;
    keys ||= mldsa.keygen(crypto.getRandomValues(new Uint8Array(32)));
    let p = params(creator, salt, keys.publicKey, new Uint8Array(2420));
    let hash;
    if (LAUNCHPAD) {
      const token = await pub.readContract({ address: LAUNCHPAD, abi: launchpadAbi, functionName: "predictToken", args: [creator, p.name, p.symbol, salt] });
      p.sqrtPriceX96 = sqrtPriceX96For(p.launchTick, token.toLowerCase() < p.quote.toLowerCase());
      hash = await pub.readContract({ address: LAUNCHPAD, abi: launchpadAbi, functionName: "launchHash", args: [creator, p] });
    } else {
      hash = toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify({ ...p, initialBuy: String(p.initialBuy), creator })))));
    }
    const msg = Uint8Array.from(hash.slice(2).match(/../g), (h) => parseInt(h, 16));
    const sig = mldsa.sign(msg, keys.secretKey);
    const ok = mldsa.verify(sig, msg, keys.publicKey);
    p.pqSignature = toHex(sig);
    const lines = [
      `<div><b>public key</b> ${keys.publicKey.length.toLocaleString()} B</div>`,
      `<div><b>launch hash</b> ${hash.slice(0, 10)}…${hash.slice(-6)}</div>`,
      `<div><b>signature</b> ${sig.length.toLocaleString()} B · <span class="${ok ? "ok" : "bad"}">${ok ? "✓ valid" : "✕ invalid"}</span></div>`,
    ];
    show(lines);
    if (!ok) throw new Error("ML-DSA-44 signature did not verify");
    if (!LAUNCHPAD) { lines.push(`<div>Contract not deployed yet: nothing was sent.</div>`); show(lines); return; }

    const wallet = getWallet();
    // 2. allowance for the initial buy
    if (p.initialBuy > 0n) {
      const have = await pub.readContract({ address: p.quote, abi: erc20Abi, functionName: "balanceOf", args: [creator] });
      if (have < p.initialBuy) {
        const s = stock();
        throw new Error(`Not enough ${s.onchain} for the initial buy: you have ${fmt(have)}, you need ${fmt(p.initialBuy)}. Buy ${s.onchain} on PancakeSwap first (link above), or set the initial buy to 0. Nothing was sent.`);
      }
      const allowance = await pub.readContract({ address: p.quote, abi: erc20Abi, functionName: "allowance", args: [creator, LAUNCHPAD] });
      if (allowance < p.initialBuy) {
        btn.textContent = `Approve ${stock().onchain} in your wallet…`;
        const h = await wallet.writeContract({ account: creator, address: p.quote, abi: erc20Abi, functionName: "approve", args: [LAUNCHPAD, p.initialBuy] });
        await pub.waitForTransactionReceipt({ hash: h });
      }
    }
    // 3. the launch itself (simulated first, so a revert shows before you pay gas)
    btn.textContent = "Confirm the launch in your wallet…";
    const { request } = await pub.simulateContract({ account: creator, address: LAUNCHPAD, abi: launchpadAbi, functionName: "launch", args: [p], value: fee });
    const tx = await wallet.writeContract(request);
    btn.textContent = "Launching…";
    const rc = await pub.waitForTransactionReceipt({ hash: tx });
    if (rc.status !== "success") throw new Error("The launch transaction reverted");
    let token;
    for (const log of rc.logs) {
      try { const ev = decodeEventLog({ abi: launchpadAbi, ...log }); if (ev.eventName === "Launched") token = ev.args.token; } catch {}
    }
    lines.push(`<div class="ok">✓ Launched: ${token ? short(token) : ""}</div>`,
      `<div><a href="https://bscscan.com/tx/${tx}" target="_blank" rel="noopener">Transaction ↗</a> · ${token ? `<a href="https://bscscan.com/token/${token}" target="_blank" rel="noopener">Token ↗</a> · <a href="https://pancakeswap.finance/swap?chain=bsc&inputCurrency=${p.quote}&outputCurrency=${token}" target="_blank" rel="noopener">Trade ↗</a>` : ""}</div>`);
    // the creator keeps the key: it is what lets them prove authorship of this launch later
    const file = new Blob([JSON.stringify({ scheme: "ML-DSA-44", launchpad: LAUNCHPAD, token, launchHash: hash,
      publicKey: toHex(keys.publicKey), secretKey: toHex(keys.secretKey) }, null, 2)], { type: "application/json" });
    lines.push(`<div><a download="pearity-mldsa44-${(token || "launch").slice(0, 10)}.json" href="${URL.createObjectURL(file)}">Download your ML-DSA-44 key ↓</a> — keep it private; it proves you made this launch.</div>`);
    show(lines);
    keys = null; // a fresh key for the next launch
  } catch (e) {
    const raw = e.shortMessage || e.message || String(e);
    const known = { "0x90b8ec18": "The stock token could not be taken from your wallet (not enough balance or approval) for the initial buy.", "0x34c45899": "The pool price did not match. Try again: a new salt is used each time.", "0x9a0833b6": "The launch fee changed. Reload the page and try again.", "0xd500448a": "This stock token is not allowed on the launchpad." };
    const hit = Object.keys(known).find((k) => raw.includes(k));
    show([`<span class="bad">${(hit ? known[hit] : raw).replace(/</g, "&lt;")}</span>`]);
  } finally {
    busy = false;
    refresh();
  }
});
