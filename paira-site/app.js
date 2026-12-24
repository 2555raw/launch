/* Pearity — shared data and behaviour for index.html and launch.html.
   Prices are demo figures with a small random drift; there is no market feed. */

// The stock tokens a launch can pair with, on BNB Chain. Addresses are checked on-chain by the
// contract tests (symbol, decimals, code). `usd` is a fallback price; the page loads live prices
// from DexScreener and uses these only if that fails.
const STOCKS = [
  { n: "Alibaba", code: "BABA · 9988.HK", onchain: "BABAB", src: "bStocks", addr: "0x4eF9d3062c7F6ebA4AAE4990c5036598C6eff4ec", usd: 85.33, ch: 0.77, c: "#ff6a00", m: "Ali" },
  { n: "JD.com", code: "JD · 9618.HK", onchain: "JDon", src: "Ondo", addr: "0xE92bE960aE64F6a914Ca77014CaC9E56DE7f36C1", usd: 27.06, ch: 0, c: "#e1251b", m: "JD" },
  { n: "Baidu", code: "BIDU · 9888.HK", onchain: "BIDUon", src: "Ondo", addr: "0x467e59ce5D5fe01686D4A80dd1E1DAE13549AA6c", usd: 62.33, ch: 0, c: "#2932e1", m: "Bd" },
  { n: "Li Auto", code: "LI · 2015.HK", onchain: "LIon", src: "Ondo", addr: "0x9810beac9af3C30d14cFB61cDd557E160f60FD50", usd: 11.81, ch: 0.64, c: "#111827", m: "Li" },
  { n: "Bilibili", code: "BILI · 9626.HK", onchain: "BILIon", src: "Ondo", addr: "0x91fc7371d6dE682A1e8CFcB4EB7dA693312A03a4", usd: 13.07, ch: 1.16, c: "#00a1d6", m: "Bi" },
  { n: "Tencent", code: "0700.HK", onchain: "TCENTx", src: "xStocks", addr: "0xfa15e42C18CF57aEEf4b1baC1CEE7754af7CFe42", usd: 46.19, ch: 6.06, c: "#1d6fe0", m: "Tc" },
  { n: "MiniMax", code: "0100.HK", onchain: "MINIMAXx", src: "xStocks", addr: "0x561a48C0019219a620F60387D483A1F30EbF7ce9", usd: 31.0, ch: 0, c: "#e8457c", m: "MM", noPrice: true },
  { n: "PDD Holdings", code: "PDD", onchain: "PDDon", src: "Ondo", addr: "0xF3e82EA164CB344B2b11Bad4c24b0Ea4F7BA4714", usd: 89.77, ch: 0.56, c: "#e02e24", m: "PD" },
  { n: "NetEase", code: "NTES · 9999.HK", onchain: "NTESon", src: "Ondo", addr: "0x282973969118F9fe39bf2FF3D8DD1EFEE82CCb11", usd: 107.86, ch: 0, c: "#d7000f", m: "Ne" },
  { n: "NIO", code: "NIO · 9866.HK", onchain: "NIOon", src: "Ondo", addr: "0xC6f9eDbeE6042a237D72493bBdA3eE2c3c62F708", usd: 2.75, ch: -1.32, c: "#0b0b0b", m: "N" },
  { n: "Trip.com", code: "TCOM", onchain: "TCOMon", src: "Ondo", addr: "0x6459303F58244Ff1E7A42b90aA3782Dfb6Ca6969", usd: 40.0, ch: 0, c: "#287dfa", m: "Tr" },
  { n: "Futu", code: "FUTU", onchain: "FUTUon", src: "Ondo", addr: "0x5acf40056ED51C8bBCD1b125Ef803581Ac89A627", usd: 93.11, ch: 1.21, c: "#0066ff", m: "F" },
];

/** Live USD prices and 24h change from DexScreener (deepest pool per token). */
const SAFE_QUOTES = new Set(["USDT", "USDC", "BUSD", "USD1", "FDUSD", "WBNB", "BNB"]);
async function loadLivePrices() {
  try {
    const r = await fetch(`https://api.dexscreener.com/tokens/v1/bsc/${STOCKS.map((s) => s.addr).join(",")}`);
    if (!r.ok) return false;
    const best = {};
    for (const p of await r.json()) {
      const a = p.baseToken?.address?.toLowerCase();
      const liq = p.liquidity?.usd || 0;
      // only trust pairs quoted in a stable or BNB, with some depth (junk pairs report absurd prices)
      if (!SAFE_QUOTES.has(p.quoteToken?.symbol?.toUpperCase()) || liq < 1000) continue;
      if (a && p.priceUsd && (!best[a] || liq > best[a].liq)) best[a] = { liq, usd: +p.priceUsd, ch: p.priceChange?.h24, vol: p.volume?.h24 || 0, url: p.url };
    }
    for (const s of STOCKS) {
      const b = best[s.addr.toLowerCase()];
      // and never more than 3x away from the reference price
      if (b && b.usd > s.usd / 3 && b.usd < s.usd * 3) { s.usd = b.usd; s.ch = typeof b.ch === "number" ? b.ch : 0; s.live = true; s.noPrice = false; s.liq = b.liq; s.vol = b.vol; s.url = b.url; }
    }
    return true;
  } catch { return false; }
}

const MORE = [
  ["Zhipu AI", "2513.HK", "#0f172a"], ["Hang Seng ETF", "2800.HK", "#0b5d3b"], ["Meituan", "3690.HK", "#ffc300"], ["Xiaomi", "1810.HK", "#ff6900"],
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
  { name: "Quantum Vault", addr: "0x0eEcaA31310E412A61271C18091c536Cc48FA813", role: "Post-quantum accounts: funds move only with a Lamport (keccak256) one-time signature. No owner, no admin, no upgrade.", kind: "Post-quantum", sourcify: true },
];

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const fmtPct = (v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;
const cls = (v) => (v >= 0 ? "up" : "down");
const fmtPx = (s) => (s.noPrice ? "≈ " : "") + "$" + (s.usd >= 100 ? s.usd.toFixed(2) : s.usd.toFixed(s.usd < 10 ? 3 : 2));
const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// Real company logos, stored in assets/logos as 96px square tiles.
const logo = (s, extra = "") =>
  `<img class="logo ${extra}" src="assets/logos/${slug(s.n)}.png" alt="${s.n}" width="26" height="26" loading="lazy" decoding="async">`;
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
const X_URL = "https://x.com/Pearitybnb";
const onHome = () => !!document.querySelector(".hero");
const home = (hash) => (onHome() ? hash : `index.html${hash}`);
const doc = (p) => `docs/${p}.html`;
const ext = `target="_blank" rel="noopener"`;

function header(active) {
  const links = [
    ["Launch", "launch.html", ""],
    ["Trade", home("#launches"), "launches"],
    ["Security", home("#security"), "security"],
    ["Prices", home("#prices"), "prices"],
    ["Revenue", doc("fees"), "", true],
    ["Rewards", doc("fees") + "#creator-rewards", "", true],
  ];
  return `
  <nav class="nav"><div class="nav-in">
    <a class="brand" href="index.html"><img class="brand-pear" src="assets/pear.svg" alt="" width="26" height="26"> Pearity</a>
    <button class="menu-btn" aria-label="Menu" aria-expanded="false" aria-controls="navLinks"><span></span><span></span></button>
    <div class="nav-links" id="navLinks">
      ${links.map(([l, href, spy, newTab]) => `<a href="${href}" data-i18n data-spy="${spy}" class="${l === active ? "active" : ""}" ${newTab ? ext : ""}>${l}</a>`).join("")}
    </div>
    <div class="nav-right">
      <div class="search-wrap">
        <label class="search">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input id="navSearch" placeholder="Search stocks" aria-label="Search stocks" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="searchList"><span class="kbd">⌘K</span>
        </label>
        <div class="search-pop" id="searchList" role="listbox" hidden></div>
      </div>
      <a class="chip-btn" href="${X_URL}" ${ext}><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M18.9 2H22l-6.8 7.8L23 22h-6.2l-4.8-6.3L6.4 22H3.3l7.3-8.3L1 2h6.3l4.4 5.8L18.9 2Zm-1.1 18h1.7L6.3 3.9H4.5L17.8 20Z"/></svg>@Pearitybnb</a>
      <div class="lang" role="group" aria-label="Language"><button data-lang="zh" aria-label="中文 (Chinese)">中</button><button data-lang="en" aria-label="English">EN</button></div>
      <a class="btn btn-coral" href="launch.html" data-i18n>Launch a token</a>
      <button class="btn btn-dark" data-connect>Connect wallet</button>
    </div>
  </div></nav>`;
}
function footer() {
  const li = ([t, href, newTab]) => `<li><a href="${href}" data-i18n ${newTab ? ext : ""}>${t}</a></li>`;
  const col = (h, items) => `<div><h5 data-i18n>${h}</h5><ul>${items.map(li).join("")}</ul></div>`;
  return `
  <footer class="foot"><div class="wrap">
    <div class="foot-in">
      <div><a class="brand" href="index.html"><img class="brand-pear" src="assets/pear.svg" alt="" width="26" height="26"> Pearity</a>
        <p>Build the market you believe in.<br>SH · SZ · HK · US-listed, one entry point.<br>抗量子签名发射平台</p></div>
      ${col("Product", [["Launch a token", "launch.html"], ["How it works", home("#launches")], ["Post-quantum security", home("#security")], ["Live prices", home("#prices")], ["Verified contracts", home("#contracts")]])}
      ${col("Docs", [["Overview", doc("index"), 1], ["Fees & creator rewards", doc("fees"), 1], ["Launchpad rules", doc("rules"), 1], ["ML-DSA-44 signing", doc("signing"), 1], ["Developers", doc("developers"), 1]])}
      ${col("Legal", [["Terms of Use", doc("terms"), 1], ["Privacy Policy", doc("privacy"), 1], ["Risk Disclosure", doc("risk"), 1]])}
      ${col("Community", [["X · @Pearitybnb ↗", X_URL, 1]])}
    </div>
    <p class="foot-legal" data-i18n>Pearity provides tools for launching and tracking tokens on-chain; nothing here is investment advice. Prices come from DexScreener and may be delayed. Tokenized securities are not offered to US persons or restricted regions.</p>
    <div class="foot-meta">BNB Smart Chain · Chain ID 56 · ML-DSA-44 (FIPS 204) · Red ↑ up · Green ↓ down · © 2026 Pearity</div>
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
// palettes taken from the photo backgrounds: pink/blue, pale, green, pink-green, olive-orange
const PALS = {
  p: ["#e7838a", "#d4556a", "#f0b3a9", "#5ba6d9", "#e9a0a0", "#c9485e"],
  w: ["#f6e4ee", "#ffffff", "#ecd3e2", "#f3c7d5", "#fbeff5", "#e4c3d6"],
  k: ["#ecd3e2", "#f6e4ee", "#f0d58a", "#e4c3d6", "#ffffff", "#d9b0c9"],
  g: ["#3d6e20", "#5a8a2c", "#e4c3d6", "#f6e4ee", "#7da236", "#ecd3e2"],
  o: ["#5a8a2c", "#7da236", "#c27b2e", "#e2c33a", "#3d6e20", "#a8b84a"],
};

function placeButterflies() {
  // decorative pixel pears (the logo), placed where the markup asks for them
  document.querySelectorAll("[data-bfly]").forEach((el) => {
    const size = +el.dataset.bfly.split(",")[0];
    el.innerHTML = `<img src="assets/pear.svg" alt="" width="${size}" height="${size}">`;
  });
}

/* ---------- landing page ---------- */
/* equal-weight theme baskets of the on-chain stock tokens (24h change computed live) */
const INDEXES = [
  { n: "China Big Tech", t: "$PBIG", d: "Alibaba, Tencent, JD.com, Baidu, NetEase and PDD.", c: ["BABAB", "TCENTx", "JDon", "BIDUon", "NTESon", "PDDon"] },
  { n: "China AI", t: "$PAI", d: "Foundation models and AI platforms: Alibaba, Baidu, Tencent and MiniMax.", c: ["BABAB", "BIDUon", "TCENTx", "MINIMAXx"] },
  { n: "China E-commerce", t: "$PSHOP", d: "Online retail: Alibaba, JD.com and PDD.", c: ["BABAB", "JDon", "PDDon"] },
  { n: "China EV", t: "$PEV", d: "Electric carmakers listed in the US and Hong Kong: Li Auto and NIO.", c: ["LIon", "NIOon"] },
  { n: "China Entertainment", t: "$PFUN", d: "Games, video and social: Tencent, NetEase and Bilibili.", c: ["TCENTx", "NTESon", "BILIon"] },
  { n: "China Consumer & Fintech", t: "$PLIFE", d: "Travel, shopping and brokerage: Trip.com, PDD and Futu.", c: ["TCOMon", "PDDon", "FUTUon"] },
];

function renderLanding() {
  const hc = $("#heroCards");
  if (!hc) return;
  const by = (k) => STOCKS.find((s) => s.onchain === k);
  const slug2 = (s) => encodeURIComponent(s.onchain);

  const paint = () => {
    // hero: three pair cards
    hc.innerHTML = STOCKS.map((s) => `
      <a class="stock-row" href="launch.html?s=${slug2(s)}">
        ${logo(s)}
        <div><div class="nm">${s.n}</div><div class="sub">${s.code} · ${s.onchain}</div></div>
        <span class="chg ${cls(s.ch)}">${fmtPx(s)} ${fmtPct(s.ch)}</span>
      </a>`).join("");
    // live launches: open pairs until real launches replace them (index-page.mjs)
    const lg = $("#liveGrid");
    if (lg && !lg.dataset.real) lg.innerHTML = ["TCOMon", "TCENTx", "JDon", "BILIon", "BABAB", "NTESon"].map(by).map((s) => `
      <a class="lcard" href="launch.html?s=${slug2(s)}">
        <div class="lc-top">${logo(s, "xl")}<div class="lc-t"><b>Your token</b><small>${logo(s, "xs")}Paired with ${s.n} · ${s.onchain}</small><span>Open pair · be the first to launch</span></div><span class="lc-px">${fmtPx(s)}</span></div>
        <div class="lc-stats"><div><small>Start cap</small><b>≈ $5,000</b></div><div><small>Stock 24h</small><b class="${cls(s.ch)}">${fmtPct(s.ch)}</b></div><div><small>Supply</small><b>1B</b></div></div>
        <div class="lc-foot"><span class="mono">${s.addr.slice(0, 6)}…${s.addr.slice(-4)}</span><span class="pill-ok">Liquidity locked</span></div>
      </a>`).join("");
    // theme indexes
    const ig = $("#indexGrid");
    if (ig) ig.innerHTML = INDEXES.map((ix) => {
      const cs = ix.c.map(by);
      const ch = cs.reduce((a, s) => a + (s.ch || 0), 0) / cs.length;
      const mk = [...new Set(cs.map((s) => (s.code.includes(".HK") ? "Hong Kong" : "US-listed")))];
      return `<div class="icard">
        <div class="ic-h"><div><b>${ix.n}</b><small class="mono">${ix.t} · PEARITY INDEX</small></div><div class="ic-ch"><span class="${cls(ch)}">${fmtPct(ch)}</span><small>24h · equal weight</small></div></div>
        <p>${ix.d}</p>
        <div class="ic-logos">${cs.map((s) => logo(s)).join("")}<span class="pill-mute">Tracking only</span></div>
        <div class="ic-foot"><span>${mk.join(" · ")} · ${cs.length} constituents</span><a href="launch.html?s=${slug2(cs[0])}">Launch →</a></div>
      </div>`;
    }).join("");
  };
  paint();

  const tick = STOCKS.slice(0, 7).map((s) => `<span><b>${s.n}</b>${s.onchain} · ${fmtPx(s)} <span class="${cls(s.ch)}">${fmtPct(s.ch)}</span></span>`).join("");
  $("#heroTicker").innerHTML = `<span><b>BNB Chain</b>stock tokens</span>` + tick;

  const all = [
    ...STOCKS.map((s) => ({ n: s.n, code: s.onchain, c: s.c, m: s.m, ch: s.ch })),
    ...MORE.map(([n, code, c]) => ({ n, code, c, m: initials(n), ch: null })),
  ];
  const item = (s) => `<div class="mq-item">${logo(s)}<div class="t">${s.n}<small>${s.code}</small></div>${s.ch === null ? "" : `<span class="c ${cls(s.ch)}">${fmtPct(s.ch)}</span>`}</div>`;
  const rows = [all.slice(0, 19), all.slice(19), [...all].reverse().slice(0, 18)];
  document.querySelectorAll(".marquee").forEach((m, i) => {
    const html = rows[i % rows.length].map(item).join("");
    m.innerHTML = `<div class="marquee-track">${html}</div><div class="marquee-track" aria-hidden="true">${html}</div>`;
  });

  // live prices
  loadLivePrices().then((ok) => {
    if (!ok) return;
    paint();
    $("#heroTicker").innerHTML = `<span><b>Live</b>DexScreener</span>` + STOCKS.slice(0, 7).map((s) => `<span><b>${s.n}</b>${s.onchain} · ${fmtPx(s)} <span class="${cls(s.ch)}">${fmtPct(s.ch)}</span></span>`).join("");
  });
}

/* Live prices board: all 12 stock tokens, refreshed from DexScreener every 20 s. */
function renderPrices() {
  const el = $("#priceRows");
  if (!el) return;
  const usdK = (v) => (v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `$${(v / 1e3).toFixed(1)}K` : `$${Math.round(v || 0)}`);
  const prev = {};
  const draw = () => {
    el.innerHTML = STOCKS.map((s) => {
      const flash = prev[s.addr] != null && prev[s.addr] !== s.usd ? (s.usd > prev[s.addr] ? " fl-up" : " fl-dn") : "";
      prev[s.addr] = s.usd;
      const link = s.url || `https://dexscreener.com/bsc/${s.addr}`;
      return `<a class="pr-row${flash}" href="${link}" target="_blank" rel="noopener">
        <span class="pr-co">${logo(s)}<span><b>${s.n}</b><small>${s.code}</small></span></span>
        <span class="pr-tk mono">${s.onchain}<small>${s.src}</small></span>
        <span class="pr-px mono">${s.live ? "" : "≈ "}${fmtPx(s).replace("≈ ", "")}</span>
        <span class="pr-ch mono ${s.live ? cls(s.ch) : "muted"}">${s.live ? fmtPct(s.ch) : "—"}</span>
        <span class="pr-lq mono">${s.live ? usdK(s.liq) : "—"}</span>
        <span class="pr-vl mono">${s.live ? usdK(s.vol) : "—"}</span>
        <span class="pr-go">↗</span></a>`;
    }).join("");
    const live = STOCKS.filter((s) => s.live).length;
    $("#priceStamp").textContent = live ? `${live}/12 live · updated ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}` : "Loading prices…";
  };
  draw();
  const tick = () => loadLivePrices().then((ok) => ok && draw());
  tick();
  setInterval(() => { if (!document.hidden) tick(); }, 20000);
}

function renderContracts() {
  const el = $("#contractList");
  if (!el) return;
  const lp = window.PEARITY_LAUNCHPAD;
  if (lp && !CONTRACTS.some((c) => c.addr === lp)) CONTRACTS.unshift({ name: "Pearity Launchpad", addr: lp, role: "Creates every token, puts the full 1B supply in a PancakeSwap V3 pool paired with the stock token, locks the liquidity forever and records the ML-DSA-44 signature. Its owner can only change the treasury and the launch fee (max 0.05 BNB).", kind: "Launchpad", sourcify: true });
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
  if (el.dataset.wired) return;
  el.dataset.wired = "1";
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
  const state = (window.PEARITY_LAUNCH = { sel: Math.max(0, STOCKS.findIndex((s) => s.onchain === params.get("s"))), update: null });
  let imgURL = null;

  const draw = () => {
    list.innerHTML = STOCKS.map((s, i) => `
    <button class="pick${i === state.sel ? " on" : ""}" data-i="${i}" type="button">
      ${logo(s, "lg")}
      <div><div class="nm">${s.n}</div><div class="sub">${s.code} · on-chain ${s.onchain} (${s.src})</div></div>
      <div class="px">${fmtPx(s)}<small class="${cls(s.ch)}">${s.live ? fmtPct(s.ch) : "price est."}</small></div>
    </button>`).join("");
  };
  draw();

  const name = $("#tName"), tick = $("#tTicker"), desc = $("#tDesc");

  function update() {
    const s = STOCKS[state.sel];
    list.querySelectorAll(".pick").forEach((b, i) => b.classList.toggle("on", i === state.sel));
    const nm = name.value.trim() || "Untitled";
    const tk = tick.value.trim().toUpperCase() || "SYMBOL";
    $("#pvName").textContent = nm;
    $("#pvPair").textContent = `$${tk} / ${s.onchain}`;
    $("#pvIcon").innerHTML = imgURL ? `<img src="${imgURL}" alt="">` : (name.value.trim() ? nm[0].toUpperCase() : "?");
    $("#pvPool").textContent = s.onchain;
    $("#nameCount").textContent = `${name.value.length}/64`;
    $("#descCount").textContent = `${desc.value.length}/280`;
    $("#payLbl").textContent = `Pay ${s.onchain}`;
    $("#rateLbl").textContent = `1 ${s.onchain} ≈ $${s.usd.toFixed(2)}${s.live ? "" : " (estimated)"}`;
    $("#getLink").innerHTML = `Don't have ${s.onchain}? Buy it on <a href="https://pancakeswap.finance/swap?chain=bsc&outputCurrency=${s.addr}" target="_blank" rel="noopener">PancakeSwap ↗</a> · <a href="https://bscscan.com/token/${s.addr}" target="_blank" rel="noopener">${s.onchain} on BscScan ↗</a>`;
    document.dispatchEvent(new CustomEvent("pearity:change"));
  }
  state.update = update;

  list.addEventListener("click", (e) => {
    const b = e.target.closest(".pick");
    if (!b) return;
    state.sel = +b.dataset.i;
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
  loadLivePrices().then((ok) => { if (ok) { draw(); update(); } });
}

/* ---------- boot ---------- */
document.addEventListener("DOMContentLoaded", () => {
  const h = $("#site-header"), f = $("#site-footer");
  if (h) h.outerHTML = header(onHome() ? "" : document.body.dataset.page || "");
  if (f) f.outerHTML = footer();
  placeButterflies();
  renderLanding();
  renderLaunch();
  renderPrices();
  renderContracts();
  setupNav();
  window.Pearity = { STOCKS, toast, fmtPx };
});
