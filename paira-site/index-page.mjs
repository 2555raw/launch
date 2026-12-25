// Page script for index.html
import { LAUNCHPAD, pub, launchpadAbi, erc20Abi, wireConnectButtons, short, verifyLaunch } from "./chain.mjs";
await new Promise((r) => (window.Pearity ? r() : document.addEventListener("DOMContentLoaded", () => setTimeout(r))));
const { STOCKS, toast } = window.Pearity;
wireConnectButtons(toast);
window.PEARITY_LAUNCHPAD = LAUNCHPAD; // app.js adds it as the first card in Verified contracts
if (LAUNCHPAD && document.readyState !== "loading") renderContracts();
if (LAUNCHPAD) {
  document.getElementById("lpNote").innerHTML = `Launchpad contract: <a href="https://bscscan.com/address/${LAUNCHPAD}#code" target="_blank" rel="noopener">${short(LAUNCHPAD)} ↗</a>. Each launch records its ML-DSA-44 public key and signature on-chain so anyone can verify them; the lattice signature itself is not checked by the contract. None of these contracts has had a third-party audit.`;
  (async () => {
    // Launches can't be removed on-chain; these are only left off the home page (duplicates, tests).
    const HIDDEN = new Set(["0x5e2ea229bc6f66e886230e2853f1f065d01ffb91", "0x15929ce961fd4d88c6f5858cb2c928d55c19e4cc"]);
    const all = await pub.readContract({ address: LAUNCHPAD, abi: launchpadAbi, functionName: "getLaunches", args: [0n, 12n] });
    const ls = all.map((l, i) => [l, i]).filter(([l]) => !HIDDEN.has(l.token.toLowerCase())).slice(0, 6);
    if (!ls.length) return;
    const total = await pub.readContract({ address: LAUNCHPAD, abi: launchpadAbi, functionName: "launchCount" });
    const cards = await Promise.all(ls.map(async ([l, i]) => {
      const id = total - 1n - BigInt(i);
      const [name, symbol] = await Promise.all(["name", "symbol"].map((f) => pub.readContract({ address: l.token, abi: erc20Abi, functionName: f })));
      const q = STOCKS.find((s) => s.addr.toLowerCase() === l.quote.toLowerCase());
      const esc = (t) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
      const img = q ? `<img class="logo xl" src="assets/logos/${q.n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.png" alt="">` : "";
      return `<a class="lcard" href="https://pancakeswap.finance/swap?chain=bsc&inputCurrency=${l.quote}&outputCurrency=${l.token}" target="_blank" rel="noopener">
        <div class="lc-top">${img}<div class="lc-t"><b>${esc(name)}</b><small>$${esc(symbol)} · ${q ? `Paired with ${q.n} · ${q.onchain}` : short(l.quote)}</small><span>by ${short(l.creator)}</span></div></div>
        <div class="lc-stats"><div><small>Created</small><b>${new Date(Number(l.createdAt) * 1000).toLocaleDateString()}</b></div><div><small>Launch tick</small><b>${l.launchTick}</b></div><div><small>Signature</small><b data-verify="${id}">checking…</b></div></div>
        <div class="lc-foot"><span class="mono">${short(l.token)}</span><span class="pill-ok">Liquidity locked</span></div></a>`;
    }));
    const grid = document.getElementById("liveGrid");
    grid.dataset.real = "1";
    grid.innerHTML = cards.join("");
    document.getElementById("liveBox").hidden = false;
    document.getElementById("howHead").querySelector(".aside").remove();
    ls.forEach(async ([l, i]) => {
      const id = total - 1n - BigInt(i);
      const el = document.querySelector(`[data-verify="${id}"]`);
      try { el.textContent = (await verifyLaunch(id, l)) ? "✓ valid" : "✕ invalid"; }
      catch { el.textContent = "not checked"; }
    });
  })().catch(() => {});
}
