// Page script for index.html
import { LAUNCHPAD, pub, launchpadAbi, erc20Abi, wireConnectButtons, short, verifyLaunch } from "./chain.mjs";
await new Promise((r) => (window.PAIRA ? r() : document.addEventListener("DOMContentLoaded", () => setTimeout(r))));
const { STOCKS, toast } = window.PAIRA;
wireConnectButtons(toast);
if (LAUNCHPAD) {
  document.getElementById("lpNote").innerHTML = `Launchpad contract: <a href="https://bscscan.com/address/${LAUNCHPAD}#code" target="_blank" rel="noopener">${short(LAUNCHPAD)} ↗</a>. Each launch records its ML-DSA-44 public key and signature on-chain so anyone can verify them; the lattice signature itself is not checked by the contract. None of these contracts has had a third-party audit.`;
  (async () => {
    const ls = await pub.readContract({ address: LAUNCHPAD, abi: launchpadAbi, functionName: "getLaunches", args: [0n, 6n] });
    if (!ls.length) return;
    const total = await pub.readContract({ address: LAUNCHPAD, abi: launchpadAbi, functionName: "launchCount" });
    const cards = await Promise.all(ls.map(async (l, i) => {
      const id = total - 1n - BigInt(i);
      const [name, symbol] = await Promise.all(["name", "symbol"].map((f) => pub.readContract({ address: l.token, abi: erc20Abi, functionName: f })));
      const q = STOCKS.find((s) => s.addr.toLowerCase() === l.quote.toLowerCase());
      const esc = (t) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
      return `<a class="skel live" href="https://pancakeswap.finance/swap?chain=bsc&inputCurrency=${l.quote}&outputCurrency=${l.token}" target="_blank" rel="noopener">
        <b>${esc(name)} <small>$${esc(symbol)}</small></b><span>${q ? q.onchain : short(l.quote)} pair · by ${short(l.creator)}</span>
        <span>${new Date(Number(l.createdAt) * 1000).toLocaleString()} · <span data-verify="${id}">ML-DSA-44: checking…</span></span></a>`;
    }));
    document.getElementById("liveGrid").innerHTML = cards.join("");
    ls.forEach(async (l, i) => {
      const id = total - 1n - BigInt(i);
      const el = document.querySelector(`[data-verify="${id}"]`);
      try { el.textContent = (await verifyLaunch(id, l)) ? "ML-DSA-44 ✓ verified in your browser" : "ML-DSA-44 ✕ invalid"; }
      catch { el.textContent = "ML-DSA-44: could not check"; }
    });
  })().catch(() => {});
}
