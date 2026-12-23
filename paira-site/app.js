/* PAIRA — shared data and behaviour for index.html and launch.html.
   Prices are demo figures with a small random drift; there is no market feed. */

const STOCKS = [
  { n: "Alibaba", code: "9988.HK", onchain: "BABAB", src: "bStocks", ccy: "HK$", px: 83.85, ch: 2.88, c: "#ff6a00", m: "Ali" },
  { n: "JD.com", code: "9618.HK", onchain: "JDon", src: "Ondo", ccy: "HK$", px: 107.0, ch: 2.98, c: "#e1251b", m: "JD" },
  { n: "Baidu", code: "9888.HK", onchain: "BIDUon", src: "Ondo", ccy: "HK$", px: 62.55, ch: 1.87, c: "#2932e1", m: "Bd" },
  { n: "Li Auto", code: "2015.HK", onchain: "LIon", src: "Ondo", ccy: "HK$", px: 48.28, ch: 1.56, c: "#111827", m: "Li" },
  { n: "Bilibili", code: "9626.HK", onchain: "BILIon", src: "Ondo", ccy: "HK$", px: 102.7, ch: 1.88, c: "#00a1d6", m: "Bi" },
  { n: "Tencent", code: "0700.HK", onchain: "TENCENTB", src: "bStocks", ccy: "HK$", px: 360.6, ch: 4.64, c: "#1d6fe0", m: "Tc" },
  { n: "MiniMax", code: "0100.HK", onchain: "MINIMAXB", src: "bStocks", ccy: "HK$", px: 241.0, ch: 6.35, c: "#e8457c", m: "MM" },
  { n: "Zhipu AI (Z.ai)", code: "2513.HK", onchain: "ZHIPUB", src: "bStocks", ccy: "HK$", px: 452.6, ch: -6.95, c: "#0f172a", m: "Z" },
  { n: "PDD Holdings", code: "PDD", onchain: "PDDB", src: "bStocks", ccy: "$", px: 89.88, ch: 0.62, c: "#e02e24", m: "PD" },
  { n: "NetEase", code: "9999.HK", onchain: "NTESon", src: "Ondo", ccy: "HK$", px: 176.0, ch: 5.14, c: "#d7000f", m: "Ne" },
  { n: "NIO", code: "9866.HK", onchain: "NIOon", src: "Ondo", ccy: "HK$", px: 21.42, ch: 0.75, c: "#0b0b0b", m: "N" },
  { n: "Trip.com", code: "TCOM", onchain: "TCOMon", src: "Ondo", ccy: "$", px: 42.96, ch: -0.05, c: "#287dfa", m: "Tr" },
  { n: "Futu", code: "FUTU", onchain: "FUTUon", src: "Ondo", ccy: "$", px: 91.63, ch: 0.67, c: "#0066ff", m: "F" },
];

const MORE = [
  ["Hang Seng ETF", "2800.HK", "#0b5d3b"], ["Meituan", "3690.HK", "#ffc300"], ["Xiaomi", "1810.HK", "#ff6900"],
  ["BYD", "1211.HK", "#c8102e"], ["China Mobile", "0941.HK", "#0085d0"], ["CATL", "300750", "#1f3dff"],
  ["Kweichow Moutai", "600519", "#b8282e"], ["Ping An", "2318.HK", "#f05a22"], ["Lenovo", "0992.HK", "#e2231a"],
  ["SMIC", "0981.HK", "#0b5d3b"], ["Kuaishou", "1024.HK", "#ff4906"], ["Geely", "0175.HK", "#1a3a8c"],
  ["XPeng", "9868.HK", "#0f172a"], ["Anta Sports", "2020.HK", "#d71920"], ["HSBC", "0005.HK", "#db0011"],
  ["CNOOC", "0883.HK", "#1f3dff"], ["ICBC", "1398.HK", "#c7000b"], ["KraneShares CWEB", "KWEB", "#127a4f"],
  ["iShares China LC", "FXI", "#0a1030"], ["Midea", "0300.HK", "#0094d8"], ["Pop Mart", "9992.HK", "#e91e63"],
  ["Sunny Optical", "2382.HK", "#1f9a64"], ["Haier Smart Home", "6690.HK", "#005aab"], ["Li Ning", "2331.HK", "#c8102e"],
];

/* Own contracts on BNB Chain (from prisma-markets/contracts/verify-bsc and scripts/rodra-token.mjs). */
const CONTRACTS = [
  { name: "$BAOQI token", addr: "0xaa85d44e4c4b047daa500371ae1936377fbc7777", role: "The project token, launched on Flap.", kind: "Token", sourcify: false },
  { name: "Quantum Vault", addr: "0x0eEcaA31310E412A61271C18091c536Cc48FA813", role: "Post-quantum accounts: funds move only with a Lamport (keccak256) one-time signature. No owner, no admin, no upgrade.", kind: "Post-quantum", sourcify: true },
  { name: "Index factory", addr: "0x180053ca604ef797141A1A8801fBF86825dbdE47", role: "Creates every index token. No owner, no admin, no upgrade.", kind: "Factory", sourcify: true },
  { name: "Index router", addr: "0x1B40711bee182dB336599B256875Bb781971A179", role: "Buys and sells index shares with USDT through PancakeSwap v3 in one transaction; holds nothing between transactions. Its owner can change the treasury and the fee, up to 1%.", kind: "Router", sourcify: true },
];

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const fmtPct = (v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;
const cls = (v) => (v >= 0 ? "up" : "down");
const fmtPx = (s) => `${s.ccy}${s.px.toFixed(2)}`;
const logo = (bg, m, extra = "") =>
  `<span class="logo ${extra}" style="background:${bg}">${m}</span>`;
const initials = (name) => name.replace(/[^A-Za-z ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("");

function toast(msg) {
  let t = $(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove("show"), 2400);
}

/* ---------- shared chrome ---------- */
function header(active) {
  const links = ["Launch", "Trade", "Markets", "Indexes", "Calls", "Revenue", "Rewards"];
  return `
  <div class="announce">Our X account: <b>@paira_xyz</b> — please follow this account only.</div>
  <nav class="nav"><div class="nav-in">
    <a class="brand" href="index.html"><span class="brand-mark">2</span> PAIRA</a>
    <div class="nav-links">
      ${links.map((l) => `<a href="${l === "Launch" ? "launch.html" : "#"}" class="${l === active ? "active" : ""}">${l}</a>`).join("")}
    </div>
    <div class="nav-right">
      <label class="search">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input placeholder="Search stocks, indexes" aria-label="Search stocks and indexes"><span class="kbd">⌘K</span>
      </label>
      <a class="chip-btn" href="#"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M18.9 2H22l-6.8 7.8L23 22h-6.2l-4.8-6.3L6.4 22H3.3l7.3-8.3L1 2h6.3l4.4 5.8L18.9 2Zm-1.1 18h1.7L6.3 3.9H4.5L17.8 20Z"/></svg>@paira_xyz</a>
      <div class="lang"><button aria-label="Chinese">中</button><button class="on">EN</button></div>
      <a class="btn btn-white" href="launch.html">Launch a token</a>
      <button class="btn btn-dark" data-connect>Connect wallet</button>
    </div>
  </div></nav>`;
}

function footer() {
  const col = (h, items) => `<div><h5>${h}</h5><ul>${items.map((i) => `<li><a href="#">${i}</a></li>`).join("")}</ul></div>`;
  return `
  <footer class="foot"><div class="wrap">
    <div class="foot-in">
      <div><a class="brand" href="index.html"><span class="brand-mark">2</span> PAIRA</a>
        <p>Build the market you believe in.<br>SH · SZ · HK · US-listed, one entry point.<br>抗量子签名发射平台</p></div>
      ${col("Product", ["Markets", "Index explorer", "Calls", "Launchpad", "Create index"])}
      ${col("Account", ["My holdings", "Watchlist", "My calls"])}
      ${col("Docs", ["Rules & risks", "Fees", "ML-DSA-44 signing", "Contracts", "Launchpad rules", "Developers"])}
      ${col("Community", ["X · @paira_xyz ↗"])}
    </div>
    <p class="foot-legal">PAIRA provides tools for building indexes, tracking markets and trading on-chain; nothing here is investment advice. Prices on this page are demo figures and not a live market feed. Tracking-only indexes cannot be bought; their performance is computed from public market data. Tokenized securities are not offered to US persons or restricted regions.</p>
    <div class="foot-meta">BNB Smart Chain · Chain ID 56 · ML-DSA-44 (FIPS 204) · Red ↑ up · Green ↓ down</div>
  </div></footer>`;
}

/* ---------- pixel butterflies ---------- */
const BFLY = [
  "1100000000011",
  "1110000000111",
  "1111100011111",
  "0111110111110",
  "0011111111100",
  "0001111111000",
  "0011111111100",
  "0111110111110",
  "0111100011110",
  "0011000001100",
];
function butterfly(size, palette) {
  const px = size / BFLY[0].length;
  let r = "";
  BFLY.forEach((row, y) => [...row].forEach((v, x) => {
    if (v !== "1") return;
    const c = palette[(x * 3 + y * 5 + (x ^ y)) % palette.length];
    r += `<rect x="${(x * px).toFixed(1)}" y="${(y * px).toFixed(1)}" width="${(px + .3).toFixed(1)}" height="${(px + .3).toFixed(1)}" fill="${c}"/>`;
  }));
  return `<svg width="${size}" height="${size * BFLY.length / BFLY[0].length}" viewBox="0 0 ${size} ${size * BFLY.length / BFLY[0].length}" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`;
}
const PAL_YELLOW = ["#ffd23f", "#f5b800", "#ffe27a", "#fff3c4", "#ffc61a", "#fffdf6"];
const PAL_TERRA = ["#e07a5f", "#f2a88e", "#fbe1d5", "#ffd23f", "#fffdf6", "#e8906f"];
const PAL_WHITE = ["#fffdf6", "#fff3c4", "#ffe9a0", "#ffffff", "#ffd23f", "#f8ecc0"];

function placeButterflies() {
  document.querySelectorAll("[data-bfly]").forEach((el) => {
    const [size, pal] = el.dataset.bfly.split(",");
    const p = pal === "w" ? PAL_WHITE : pal === "t" ? PAL_TERRA : PAL_YELLOW;
    el.innerHTML = butterfly(+size, p);
  });
}

/* ---------- landing page ---------- */
function renderLanding() {
  const pick = $("#pickList");
  if (!pick) return;

  pick.innerHTML = STOCKS.map((s) => `
    <a class="stock-row" href="launch.html?s=${encodeURIComponent(s.onchain)}">
      ${logo(s.c, s.m)}
      <div><div class="nm">${s.n}</div><div class="sub">${s.code} · ${s.onchain}</div></div>
      <span class="chg ${cls(s.ch)}" data-chg="${s.onchain}">${fmtPct(s.ch)}</span>
    </a>`).join("");

  const tick = STOCKS.slice(0, 7).map((s) => `<span><b>${s.n}</b>${s.onchain} · ${fmtPx(s)} <span class="${cls(s.ch)}">${fmtPct(s.ch)}</span></span>`).join("");
  $("#heroTicker").innerHTML = `<span><b>HK 50</b>live</span>` + tick;

  const all = [
    ...STOCKS.map((s) => ({ n: s.n, code: s.code, c: s.c, m: s.m, ch: s.ch })),
    ...MORE.map(([n, code, c]) => ({ n, code, c, m: initials(n), ch: +(Math.random() * 8 - 3).toFixed(2) })),
  ];
  const item = (s) => `<div class="mq-item">${logo(s.c, s.m)}<div class="t">${s.n}<small>${s.code}</small></div><span class="c ${cls(s.ch)}">${fmtPct(s.ch)}</span></div>`;
  const rows = [all.slice(0, 19), all.slice(19), [...all].reverse().slice(0, 18)];
  document.querySelectorAll(".marquee").forEach((m, i) => {
    const html = rows[i % rows.length].map(item).join("");
    m.innerHTML = `<div class="marquee-track">${html}</div><div class="marquee-track" aria-hidden="true">${html}</div>`;
  });

  // demo drift on the hero list
  setInterval(() => {
    const s = STOCKS[Math.floor(Math.random() * STOCKS.length)];
    s.ch = +(s.ch + (Math.random() - .5) * .3).toFixed(2);
    const el = document.querySelector(`[data-chg="${s.onchain}"]`);
    if (el) { el.textContent = fmtPct(s.ch); el.className = `chg ${cls(s.ch)}`; }
  }, 1800);
}

function renderContracts() {
  const el = $("#contractList");
  if (!el) return;
  const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
  el.innerHTML = CONTRACTS.map((c) => `
    <div class="ct">
      <div class="ct-h"><span class="ct-kind">${c.kind}</span>${c.sourcify ? '<span class="ct-ok">✓ Sourcify exact match</span>' : '<span class="ct-ok">BNB Chain</span>'}</div>
      <h3>${c.name}</h3>
      <button class="ct-addr mono" data-copy="${c.addr}" title="Copy address">${short(c.addr)} <span>Copy</span></button>
      <p>${c.role}</p>
      <div class="ct-links">
        <a href="https://bscscan.com/address/${c.addr}${c.sourcify ? "#code" : ""}" target="_blank" rel="noopener">BscScan ↗</a>
        ${c.sourcify ? `<a href="https://repo.sourcify.dev/56/${c.addr}" target="_blank" rel="noopener">Sourcify ↗</a>` : `<a href="https://flap.sh/bnb/${c.addr}" target="_blank" rel="noopener">Flap ↗</a>`}
      </div>
    </div>`).join("");
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-copy]");
    if (!b) return;
    navigator.clipboard?.writeText(b.dataset.copy).then(() => toast("Address copied"), () => toast(b.dataset.copy));
  });
}

/* ---------- launch page ---------- */
function renderLaunch() {
  const list = $("#stockPick");
  if (!list) return;
  const params = new URLSearchParams(location.search);
  let sel = Math.max(0, STOCKS.findIndex((s) => s.onchain === params.get("s")));
  let imgURL = null;

  list.innerHTML = STOCKS.map((s, i) => `
    <button class="pick" data-i="${i}" type="button">
      ${logo(s.c, s.m, "lg")}
      <div><div class="nm">${s.n}</div><div class="sub">${s.code} · on-chain ${s.onchain} (${s.src})</div></div>
      <div class="px">${fmtPx(s)}<small class="${cls(s.ch)}">${fmtPct(s.ch)}</small></div>
    </button>`).join("");

  const name = $("#tName"), tick = $("#tTicker"), desc = $("#tDesc");

  function update() {
    const s = STOCKS[sel];
    list.querySelectorAll(".pick").forEach((b, i) => b.classList.toggle("on", i === sel));
    const nm = name.value.trim() || "Untitled";
    const tk = tick.value.trim().toUpperCase() || "SYMBOL";
    $("#pvName").textContent = nm;
    $("#pvPair").textContent = `$${tk} / ${s.onchain}`;
    $("#pvIcon").innerHTML = imgURL ? `<img src="${imgURL}" alt="">` : (name.value.trim() ? nm[0].toUpperCase() : "?");
    $("#pvPool").textContent = s.onchain;
    $("#nameCount").textContent = `${name.value.length}/64`;
    $("#descCount").textContent = `${desc.value.length}/280`;
    $("#payLbl").textContent = `Pay ${s.onchain}`;
    const usd = s.ccy === "$" ? s.px : s.px / 7.8;
    $("#balLbl").textContent = `Balance — · 1 ${s.onchain} ≈ $${usd.toFixed(2)}`;
    $("#getLink").innerHTML = `Don't have ${s.onchain}? Get it with USDT on the <a href="#">${s.n} trading page</a>.`;
  }

  list.addEventListener("click", (e) => {
    const b = e.target.closest(".pick");
    if (!b) return;
    sel = +b.dataset.i;
    update();
  });
  [name, tick, desc].forEach((el) => el.addEventListener("input", update));
  tick.addEventListener("input", () => { tick.value = tick.value.replace(/[^a-z0-9]/gi, "").toUpperCase(); update(); });

  $("#upload").addEventListener("click", () => $("#file").click());
  $("#file").addEventListener("change", (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (imgURL) URL.revokeObjectURL(imgURL);
    imgURL = URL.createObjectURL(f);
    $("#upload").innerHTML = `<img src="${imgURL}" alt="Token image">`;
    update();
  });
  update();
}

/* ---------- boot ---------- */
document.addEventListener("DOMContentLoaded", () => {
  const h = $("#site-header"), f = $("#site-footer");
  if (h) h.outerHTML = header(document.body.dataset.page || "");
  if (f) f.outerHTML = footer();
  placeButterflies();
  renderLanding();
  renderLaunch();
  renderContracts();
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-connect]")) toast("Wallet connection is not wired up in this demo.");
  });
});
