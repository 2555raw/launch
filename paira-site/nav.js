/* Pearity — top bar behaviour: search (⌘K / Ctrl+K), 中/EN language switch, active section.
   Loaded after app.js, which defines STOCKS, INDEXES, logo(), fmtPx(), fmtPct(), cls() and calls setupNav(). */

/* ---------- 中文 / English ---------- */
const ZH = {
  "Launch": "发射", "Trade": "交易", "Markets": "市场", "Indexes": "指数", "Calls": "观点", "Revenue": "收入", "Rewards": "奖励",
  "Launch a token": "发射代币", "Launch a token ↗": "发射代币 ↗", "Browse tokens": "浏览代币", "See indexes": "查看指数",
  "𝕏 Follow @paira_xyz for new launches ↗": "𝕏 关注 @paira_xyz 获取最新发射 ↗",
  "Launch tokens paired<br>with HK stocks.": "发射与港股<br>配对的代币。",
  "Pick a Hong Kong stock, name your token and launch in seconds. Every token is paired with a real on-chain stock token, and every launch is signed with an ML-DSA-44 post-quantum key, recorded on-chain for anyone to verify. Liquidity is locked forever, the launch liquidity never sells below the launch price, and trading fees go to the creator.":
    "选择一只港股，为你的代币命名，几秒内即可发射。每个代币都与真实的链上股票代币配对，每次发射都使用 ML-DSA-44 抗量子密钥签名并记录在链上，任何人都可以验证。流动性永久锁定，发射流动性永远不会低于发射价卖出，交易手续费归创建者。",
  "Stock pairs": "股票交易对", "Launch fee": "发射费用", "of LP fees to creator": "LP 手续费归创建者", "Liquidity locked": "流动性锁定",
  "Pick an HK stock to start": "选择一只港股开始",
  "Live launches": "最新发射",
  "Every token is paired with a real stock, verifiable on-chain.": "每个代币都与真实股票配对，可在链上验证。",
  "12 open pairs →": "12 个开放交易对 →", "6 indexes": "6 个指数",
  "Pick an HK stock": "选择港股",
  "Alibaba, Tencent, JD, PDD, MiniMax and more: 12 Chinese stocks with an on-chain token on BNB Chain. Your token trades against that company's on-chain stock token.":
    "阿里巴巴、腾讯、京东、拼多多、MiniMax 等：12 只在 BNB Chain 上拥有链上代币的中国股票。你的代币将与该公司的链上股票代币进行交易。",
  "Name it, launch it": "命名并发射",
  "Name, ticker, image. The launch is signed with your ML-DSA-44 key (抗量子签名), the full 1B supply goes into a PancakeSwap V3 pool, and you can make the first buy in the same transaction.":
    "名称、代码、图片。发射使用你的 ML-DSA-44 密钥签名（抗量子签名），全部 10 亿供应量进入 PancakeSwap V3 池，你可以在同一笔交易中完成首次买入。",
  "Locked, floored, shared": "锁定、保底、共享",
  "The liquidity is locked forever, the launch liquidity never sells below the launch price, and 50% of pool fees go to the creator. Anyone can trigger the payout.":
    "流动性永久锁定，发射流动性永远不会低于发射价卖出，50% 的池手续费归创建者。任何人都可以触发分配。",
  "CHINESE COMPANIES &amp; ETFS · 12 WITH AN ON-CHAIN TOKEN ON BNB CHAIN": "中国公司与 ETF · 12 家在 BNB CHAIN 上拥有链上代币",
  "One place<br>to understand China's<br>markets.": "一站式<br>了解中国<br>市场。",
  "Tracked (SH / SZ)": "跟踪（沪 / 深）", "Hong Kong": "香港", "US-listed &amp; ETFs": "美股上市与 ETF", "Tradable on BNB Chain": "可在 BNB Chain 交易",
  "Prices in CNY, HKD and USD are converted live onto one scale. Bundle the companies you believe in into an index anyone can track — and when every constituent has an on-chain token, buy the whole basket directly.":
    "人民币、港元和美元价格实时换算到同一标准。把你看好的公司组合成任何人都能跟踪的指数——当每个成分股都有链上代币时，可以直接买入整篮子。",
  "Track. Invest. Call it.": "跟踪。投资。表态。",
  "Index tracking": "指数跟踪",
  "Combine any Shanghai, Shenzhen, Hong Kong or US stocks into an index, with NAV, volatility and drawdown computed daily in USD.":
    "将任意沪、深、港或美股组合成指数，每日以美元计算净值、波动率和回撤。",
  "On-chain investing": "链上投资",
  "When every constituent has a tokenized version on BNB Chain, buy the whole basket with USDT in one click.": "当每个成分股都在 BNB Chain 上有代币化版本时，一键用 USDT 买入整篮子。",
  "Verified calls": "可验证观点",
  "Coming soon: pick a long or short call, record the entry price the moment you post, and settle results on closing prices.": "即将推出：发布看多或看空观点，发布时记录入场价，并以收盘价结算结果。",
  "Four markets, one board": "四大市场，一个看板",
  "Shanghai<small>Indexes</small>": "上海<small>指数</small>", "Shenzhen<small>Indexes</small>": "深圳<small>指数</small>",
  "Hong Kong<small>Stocks</small>": "香港<small>股票</small>", "US-listed<small>Stocks</small>": "美股上市<small>股票</small>",
  "Shanghai Stock Exchange · Main Board / STAR": "上海证券交易所 · 主板 / 科创板",
  "Shenzhen Stock Exchange · Main Board / ChiNext": "深圳证券交易所 · 主板 / 创业板",
  "Hong Kong Exchange · Main Board": "香港交易所 · 主板",
  "US-listed Chinese companies · ADR / ETF": "美国上市中国公司 · ADR / ETF",
  "Official theme indexes": "官方主题指数",
  "Equal-weight baskets of the on-chain stock tokens. 24h change, live from DexScreener.": "链上股票代币的等权重组合。24 小时涨跌幅，实时来自 DexScreener。",
  "Make your calls public,<br>or let the data<br>speak for you.": "公开你的观点，<br>或让数据<br>替你说话。",
  "Coming soon. Pick a stock or index and set a direction, target and horizon. Your entry is recorded, results settle automatically, and every call goes on a public leaderboard.":
    "即将推出。选择股票或指数，设定方向、目标和期限。入场价会被记录，结果自动结算，每个观点都会登上公开排行榜。",
  "Coming soon": "即将推出", "Get notified on X ↗": "在 X 上获取通知 ↗",
  "Verified contracts": "已验证合约",
  "Launchpad contract: not deployed yet — its address will appear here. Each launch records its ML-DSA-44 public key and signature on-chain so anyone can verify them; the lattice signature itself is not checked by the contract (too costly in gas). None of these contracts has had a third-party audit.":
    "发射平台合约：尚未部署——部署后地址会显示在这里。每次发射都会在链上记录 ML-DSA-44 公钥和签名，任何人都可以验证；格签名本身不由合约校验（gas 成本过高）。这些合约均未经过第三方审计。",
  "抗量子签名发射平台 · ONE STOCK · ONE TOKEN · ONE SIGNATURE": "抗量子签名发射平台 · 一只股票 · 一个代币 · 一个签名",
  "Pick an HK stock.<br>Launch your token.": "选择一只港股。<br>发射你的代币。",
  "Build the market you believe in.<br>SH · SZ · HK · US-listed, one entry point.<br>抗量子签名发射平台": "配瑞 Pearity · 建立你相信的市场。<br>沪 · 深 · 港 · 美股，一个入口。<br>抗量子签名发射平台",
  "Product": "产品", "Theme indexes": "主题指数", "Docs": "文档", "Overview": "概览", "Fees &amp; creator rewards": "费用与创建者奖励",
  "Launchpad rules": "发射规则", "ML-DSA-44 signing": "ML-DSA-44 签名", "Developers": "开发者", "Legal": "法律",
  "Terms of Use": "使用条款", "Privacy Policy": "隐私政策", "Risk Disclosure": "风险披露", "Community": "社区",
  "Pearity provides tools for launching and tracking tokens on-chain; nothing here is investment advice. Prices come from DexScreener and may be delayed. Tracking-only indexes cannot be bought; their performance is computed from public market data. Tokenized securities are not offered to US persons or restricted regions.":
    "配瑞提供链上发射和跟踪代币的工具；本网站内容不构成投资建议。价格来自 DexScreener，可能有延迟。仅供跟踪的指数无法购买，其表现根据公开市场数据计算。代币化证券不向美国人士或受限地区提供。",
  // launch page
  "Pick a Hong Kong or US-listed Chinese stock and your token will trade against its on-chain stock token. Launching needs no liquidity capital: the full 1B supply goes into a pool, provided one-sided upward from the launch price, and is locked forever. Every launch is signed with an ML-DSA-44 post-quantum key (抗量子签名).":
    "选择一只港股或美股上市的中国股票，你的代币将与其链上股票代币进行交易。发射无需流动性资金：全部 10 亿供应量从发射价向上单边进入池子，并永久锁定。每次发射都使用 ML-DSA-44 抗量子密钥签名（抗量子签名）。",
  "1 · Choose a stock to pair with": "1 · 选择配对股票",
  "Your token will be paired with this company's on-chain stock token": "你的代币将与该公司的链上股票代币配对",
  "2 · Token details": "2 · 代币信息", "Ticker": "代码",
  "X <span>Optional</span>": "X <span>可选</span>", "Telegram <span>Optional</span>": "Telegram <span>可选</span>", "Website <span>Optional</span>": "网站 <span>可选</span>",
  "3 · Initial buy <small>(optional)</small>": "3 · 首次买入 <small>（可选）</small>",
  "Executes in the same transaction as the launch, so it can't be front-run": "与发射在同一笔交易中执行，因此无法被抢跑",
  "Launch preview": "发射预览", "Total supply": "总供应量", "Starting market cap": "初始市值", "Creator share": "创建者分成",
  "The liquidity NFT is locked forever in the launchpad contract — there is no function that can withdraw it.": "流动性 NFT 永久锁定在发射平台合约中——没有任何函数可以将其取出。",
  "The launch liquidity only sells upward from the launch price, so selling cannot push the price below it (the floor) — unless someone adds their own buy orders lower in the public pool.":
    "发射流动性只从发射价向上卖出，因此卖出无法把价格压到发射价以下（底价）——除非有人在公共池中更低的位置添加自己的流动性。",
  "The pool fee is 1%; 50% of the liquidity fees go to the creator, and anyone can trigger collection.": "池手续费为 1%；50% 的流动性手续费归创建者，任何人都可以触发领取。",
  "The launch is signed with an ML-DSA-44 key made in this browser. The public key and signature are recorded on-chain so anyone can verify them; the secret key never leaves this page.":
    "发射使用在本浏览器中生成的 ML-DSA-44 密钥签名。公钥和签名记录在链上，任何人都可以验证；私钥永远不会离开本页面。",
  "The launchpad contract is not deployed yet, so the last step (sending the launch) is switched off. Everything up to it, including the ML-DSA-44 signature, works.":
    "发射平台合约尚未部署，因此最后一步（发送发射交易）已关闭。在此之前的所有步骤，包括 ML-DSA-44 签名，都可以正常使用。",
};
const I18N_SEL = "[data-i18n],h1,h2,h3,h4,.lead,.intro,.sec-head .aside > span,.sec-head .aside > a,.btn:not([data-connect]),.pill,.feat-top p,.step p,.band-card p,.split-l p,.mk p,.contracts-note,.cta-card .k,.marquee-label,.hero-stats span,.band-stats span,.panel-h span,.fld label,.note,.pv-list li,.pv-stats span,.foot p:not(.foot-legal)";
const LANG_KEY = "paira.lang";

function applyLang(lang) {
  document.documentElement.lang = lang === "zh" ? "zh-Hans" : "en";
  document.querySelectorAll(I18N_SEL).forEach((el) => {
    // dynamic parts (prices, counters, wallet state) are left alone
    if (el.id || el.querySelector("[id]") || el.closest("#heroCards,#liveGrid,#indexGrid,#contractList,.pick-list,#searchList")) return;
    if (el.dataset.en === undefined) el.dataset.en = el.innerHTML;
    const key = el.dataset.en.replace(/\s+/g, " ").trim();
    el.innerHTML = lang === "zh" && ZH[key] ? ZH[key] : el.dataset.en;
  });
  const s = document.getElementById("navSearch");
  if (s) s.placeholder = lang === "zh" ? "搜索股票、指数" : "Search stocks, indexes";
  document.querySelectorAll(".lang [data-lang]").forEach((b) => {
    b.classList.toggle("on", b.dataset.lang === lang);
    b.setAttribute("aria-pressed", b.dataset.lang === lang);
  });
}

function setupLang() {
  let lang = "en";
  try { lang = localStorage.getItem(LANG_KEY) || "en"; } catch {}
  applyLang(lang);
  document.querySelector(".lang")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-lang]");
    if (!b) return;
    try { localStorage.setItem(LANG_KEY, b.dataset.lang); } catch {}
    applyLang(b.dataset.lang);
  });
}

/* ---------- search ---------- */
function setupSearch() {
  const input = document.getElementById("navSearch"), pop = document.getElementById("searchList");
  if (!input || !pop) return;
  const onHomePage = !!document.querySelector(".hero");
  const norm = (t) => t.toLowerCase().replace(/[\s.·-]+/g, "");
  let items = [], sel = 0;

  const build = (q) => {
    const n = norm(q);
    const stocks = STOCKS.filter((s) => !n || norm(`${s.n} ${s.code} ${s.onchain}`).includes(n)).map((s) => ({
      href: `launch.html?s=${encodeURIComponent(s.onchain)}`,
      html: `${logo(s)}<div class="sr-t"><b>${s.n}</b><small>${s.code} · ${s.onchain}</small></div><span class="sr-r ${cls(s.ch)}">${fmtPx(s)} ${fmtPct(s.ch)}</span>`,
    }));
    const idx = INDEXES.filter((ix) => !n || norm(`${ix.n} ${ix.t}`).includes(n)).map((ix) => ({
      href: onHomePage ? "#indexes" : "index.html#indexes",
      html: `<span class="sr-ic">IX</span><div class="sr-t"><b>${ix.n}</b><small>${ix.t} · ${ix.c.length} constituents</small></div><span class="sr-r muted">Index</span>`,
    }));
    items = [...stocks.slice(0, 8), ...idx.slice(0, 4)];
    sel = 0;
    pop.innerHTML = items.length
      ? (stocks.length ? `<div class="sr-h">Stocks · launch a paired token</div>` : "") +
        items.map((it, i) => (i === Math.min(stocks.length, 8) && idx.length ? `<div class="sr-h">Theme indexes</div>` : "") +
          `<a class="sr${i === sel ? " on" : ""}" role="option" href="${it.href}" data-i="${i}">${it.html}</a>`).join("")
      : `<div class="sr-empty">No stock or index matches “${q.replace(/[<>&"]/g, "")}”. Try Alibaba, 0700 or TCENTx.</div>`;
  };
  const open = () => { build(input.value); pop.hidden = false; input.setAttribute("aria-expanded", "true"); };
  const close = () => { pop.hidden = true; input.setAttribute("aria-expanded", "false"); };
  const mark = () => pop.querySelectorAll(".sr").forEach((a) => a.classList.toggle("on", +a.dataset.i === sel));

  input.addEventListener("focus", open);
  input.addEventListener("input", open);
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { sel = Math.min(sel + 1, items.length - 1); mark(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { sel = Math.max(sel - 1, 0); mark(); e.preventDefault(); }
    else if (e.key === "Enter" && items[sel]) { e.preventDefault(); close(); input.blur(); location.href = items[sel].href; }
    else if (e.key === "Escape") { close(); input.blur(); }
  });
  pop.addEventListener("mousedown", (e) => e.preventDefault()); // keep focus so the click lands
  pop.addEventListener("click", () => { close(); input.blur(); });
  input.addEventListener("blur", close);
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); input.focus(); input.select(); }
    else if (e.key === "/" && !/input|textarea/i.test(document.activeElement?.tagName || "")) { e.preventDefault(); input.focus(); }
  });
  // show Ctrl K on non-Apple systems
  if (!/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) document.querySelector(".search .kbd").textContent = "Ctrl K";
}

/* ---------- active section while scrolling the home page ---------- */
function setupScrollSpy() {
  const links = [...document.querySelectorAll(".nav-links a[data-spy]:not([data-spy=''])")];
  const targets = links.map((a) => document.getElementById(a.dataset.spy)).filter(Boolean);
  if (!targets.length) return;
  const set = (id) => links.forEach((a) => a.classList.toggle("active", a.dataset.spy === id));
  const io = new IntersectionObserver((entries) => {
    const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
    if (vis) set(vis.target.id);
  }, { rootMargin: "-45% 0px -50% 0px" });
  targets.forEach((t) => io.observe(t));
  addEventListener("scroll", () => { if (scrollY < innerHeight * 0.4) set(""); }, { passive: true });
}

function setupMenu() {
  const b = document.querySelector(".menu-btn"), l = document.getElementById("navLinks");
  if (!b || !l) return;
  const set = (o) => { l.classList.toggle("open", o); b.setAttribute("aria-expanded", o); };
  b.addEventListener("click", () => set(!l.classList.contains("open")));
  l.addEventListener("click", (e) => e.target.closest("a") && set(false));
}

function setupNav() {
  setupMenu();
  setupSearch();
  setupScrollSpy();
  setupLang();
  setupConsent();
}

/* ---------- terms acceptance (required before using the site or connecting a wallet) ---------- */
const TERMS_VERSION = "2026-12-24"; // bump when Terms, Privacy or Risk Disclosure change: everyone is asked again
const CONSENT_KEY = "paira.consent";
const CONSENT_TXT = {
  en: {
    k: "Before you continue", h: "Accept the terms to use Pearity",
    p: "Pearity is software that prepares transactions you sign with your own wallet. Launches are permanent and new tokens can lose all their value.",
    c: [
      'I have read and agree to the <a href="docs/terms.html" target="_blank" rel="noopener">Terms of Use</a> and the <a href="docs/privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.',
      'I have read the <a href="docs/risk.html" target="_blank" rel="noopener">Risk Disclosure</a> and understand I can lose all the money I use.',
      "I am at least 18 years old.",
      "I am not a US person, not in a sanctioned or restricted region, and using Pearity is legal where I live.",
    ],
    ok: "Accept and continue", no: "Leave", note: "Your choice is saved only in this browser.",
  },
  zh: {
    k: "继续之前", h: "接受条款以使用配瑞",
    p: "配瑞是一款准备交易的软件，交易由你用自己的钱包签名。发射是永久的，新代币可能失去全部价值。",
    c: [
      '我已阅读并同意<a href="docs/terms.html" target="_blank" rel="noopener">使用条款</a>和<a href="docs/privacy.html" target="_blank" rel="noopener">隐私政策</a>。',
      '我已阅读<a href="docs/risk.html" target="_blank" rel="noopener">风险披露</a>，并了解我可能损失投入的全部资金。',
      "我已年满 18 岁。",
      "我不是美国人士，不在受制裁或受限地区，并且在我所在地使用配瑞是合法的。",
    ],
    ok: "接受并继续", no: "离开", note: "你的选择只保存在此浏览器中。",
  },
};
function hasConsent() {
  try { return JSON.parse(localStorage.getItem(CONSENT_KEY) || "null")?.v === TERMS_VERSION; } catch { return false; }
}
function showConsent(onAccept) {
  if (document.getElementById("consent")) return;
  let lang = "en"; try { lang = localStorage.getItem(LANG_KEY) || "en"; } catch {}
  const t = CONSENT_TXT[lang] || CONSENT_TXT.en;
  const el = document.createElement("div");
  el.id = "consent"; el.className = "consent";
  el.innerHTML = `<div class="consent-box" role="dialog" aria-modal="true" aria-labelledby="consentH">
    <p class="consent-k">${t.k}</p><h2 id="consentH">${t.h}</h2><p class="consent-p">${t.p}</p>
    <form>${t.c.map((c, i) => `<label class="consent-c"><input type="checkbox" required data-c="${i}"><span>${c}</span></label>`).join("")}
      <div class="consent-row"><a class="btn btn-soft" href="https://x.com/paira_xyz">${t.no}</a><button class="btn btn-dark" type="submit" disabled>${t.ok}</button></div>
    </form><p class="consent-note">${t.note} · v${TERMS_VERSION}</p></div>`;
  document.body.appendChild(el);
  document.documentElement.classList.add("consent-open");
  const boxes = [...el.querySelectorAll("input")], btn = el.querySelector("button[type=submit]");
  el.addEventListener("change", () => { btn.disabled = !boxes.every((b) => b.checked); });
  el.querySelector("form").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!boxes.every((b) => b.checked)) return;
    try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ v: TERMS_VERSION, at: new Date().toISOString() })); } catch {}
    el.remove(); document.documentElement.classList.remove("consent-open");
    onAccept && onAccept();
  });
  // keep keyboard focus inside the dialog
  el.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const f = [...el.querySelectorAll("a, input, button:not([disabled])")];
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { f[f.length - 1].focus(); e.preventDefault(); }
    else if (!e.shiftKey && i === f.length - 1) { f[0].focus(); e.preventDefault(); }
  });
  boxes[0].focus();
}
function setupConsent() {
  if (!hasConsent()) showConsent();
  // nothing that touches a wallet runs without consent, even if the dialog was removed by hand
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-connect], #launchBtn, #signBtn, form#launchForm button[type=submit]");
    if (t && !hasConsent()) { e.preventDefault(); e.stopImmediatePropagation(); showConsent(() => t.click()); }
  }, true);
}
