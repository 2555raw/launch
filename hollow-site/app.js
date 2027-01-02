/* Hollow — swap and one-time-key token launches on BNB Chain.
   Plain browser JS on top of ethers v6. All chain reads go through public RPCs;
   every write is signed either by the user's wallet (swaps, optional funding) or
   by the one-time key that lives in this browser (launches). */
(function () {
  const { ethers } = window;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------------- networks ---------------- */
  const NETS = {
    main: {
      key: 'main', name: 'BNB Chain', chainId: 56, hex: '0x38',
      rpcs: ['https://bsc-dataseed.binance.org', 'https://bsc-rpc.publicnode.com', 'https://bsc-dataseed1.defibit.io'],
      router: '0x10ED43C718714eb63d5aA57B78B54704E256024E',
      wbnb: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c',
      explorer: 'https://bscscan.com', short: 'BSC',
      tokens: [
        { address: '0x55d398326f99059fF775485246999027B3197955', symbol: 'USDT', name: 'Tether USD', decimals: 18 },
        { address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', symbol: 'USDC', name: 'USD Coin', decimals: 18 },
        { address: '0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82', symbol: 'CAKE', name: 'PancakeSwap', decimals: 18 },
        { address: '0x2170Ed0880ac9A755fd29B2688956BD959F933F8', symbol: 'ETH', name: 'Ethereum (BEP-20)', decimals: 18 },
        { address: '0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c', symbol: 'BTCB', name: 'Bitcoin (BEP-20)', decimals: 18 }
      ],
      usd: '0x55d398326f99059fF775485246999027B3197955'
    },
    test: {
      key: 'test', name: 'BNB Testnet', chainId: 97, hex: '0x61',
      rpcs: ['https://bsc-testnet-rpc.publicnode.com', 'https://data-seed-prebsc-1-s1.bnbchain.org:8545'],
      router: '0xD99D1c33F9fC3444f8101754aBC46c52416550D1',
      wbnb: '0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd',
      explorer: 'https://testnet.bscscan.com', short: 'TBSC',
      tokens: [], usd: null
    }
  };
  const BNB = { address: 'BNB', symbol: 'BNB', name: 'BNB', decimals: 18 };
  const DEAD = '0x000000000000000000000000000000000000dEaD';
  const ROUTER_ABI = [
    'function factory() view returns (address)',
    'function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[] amounts)',
    'function addLiquidityETH(address token, uint256 amountTokenDesired, uint256 amountTokenMin, uint256 amountETHMin, address to, uint256 deadline) payable returns (uint256, uint256, uint256)',
    'function swapExactETHForTokensSupportingFeeOnTransferTokens(uint256 amountOutMin, address[] path, address to, uint256 deadline) payable',
    'function swapExactTokensForETHSupportingFeeOnTransferTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline)',
    'function swapExactTokensForTokensSupportingFeeOnTransferTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline)'
  ];
  const ERC20_ABI = [
    'function name() view returns (string)', 'function symbol() view returns (string)', 'function decimals() view returns (uint8)',
    'function totalSupply() view returns (uint256)', 'function balanceOf(address) view returns (uint256)',
    'function allowance(address,address) view returns (uint256)', 'function approve(address,uint256) returns (bool)',
    'function transfer(address,uint256) returns (bool)'
  ];
  const FACTORY_ABI = ['function getPair(address,address) view returns (address)'];

  /* ---------------- storage ---------------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem('hollow.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('hollow.' + k, JSON.stringify(v)); } catch {} },
    del(k) { try { localStorage.removeItem('hollow.' + k); } catch {} }
  };

  // The site runs on BNB Chain mainnet only.
  const netKey = 'main';
  const net = () => NETS[netKey];
  const providers = {};
  function multiRpc(urls, chainId) {
    // One provider over several RPCs: each request tries them in turn, starting
    // with the last one that answered. Unlike FallbackProvider it never stays
    // broken after every RPC failed once.
    class MultiRpc extends ethers.JsonRpcProvider {
      constructor() { super(urls[0], chainId, { staticNetwork: true }); this._i = 0; }
      async _send(payload) {
        let last;
        for (let k = 0; k < urls.length; k++) {
          const i = (this._i + k) % urls.length;
          try {
            const req = new ethers.FetchRequest(urls[i]);
            req.body = JSON.stringify(payload); req.setHeader('content-type', 'application/json'); req.timeout = 10000;
            const res = await req.send(); res.assertOk();
            const out = res.bodyJson;
            this._i = i;
            return Array.isArray(out) ? out : [out];
          } catch (e) { last = e; }
        }
        throw last;
      }
    }
    return new MultiRpc();
  }
  function rpc(k = netKey) {
    if (!providers[k]) {
      const n = NETS[k];
      providers[k] = multiRpc(n.rpcs, n.chainId);
    }
    return providers[k];
  }
  const router = (runner) => new ethers.Contract(net().router, ROUTER_ABI, runner || rpc());
  const erc20 = (a, runner) => new ethers.Contract(a, ERC20_ABI, runner || rpc());

  /* ---------------- i18n ---------------- */
  let lang = store.get('lang', 'zh');
  if (!window.I18N[lang]) lang = 'zh';
  function t(key, vars) {
    let s = (window.I18N[lang] && window.I18N[lang][key]) ?? window.I18N.en[key] ?? key;
    if (vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]);
    return s;
  }
  function setT(el, key, vars) {
    if (!el) return;
    el.dataset.i18n = key;
    if (vars) el.dataset.i18nVars = JSON.stringify(vars); else delete el.dataset.i18nVars;
    el.textContent = t(key, vars);
  }
  function applyLang() {
    document.documentElement.lang = lang === 'zh' ? 'zh' : 'en';
    $$('[data-i18n]').forEach(el => {
      let vars; try { vars = el.dataset.i18nVars ? JSON.parse(el.dataset.i18nVars) : undefined; } catch {}
      el.textContent = t(el.dataset.i18n, vars);
    });
    $$('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
    $$('.js-lang [data-lang]').forEach(s => s.classList.toggle('on', s.dataset.lang === lang));
    renderHexPath();
    renderCards();
    if (pad.data) renderPad();
    if (typeof renderDocs === 'function') { renderDocs(); renderPre(); }
    if (typeof renderVault === 'function' && !$('[data-view="vault"]').hidden) renderVault();
  }
  $$('.js-lang').forEach(b => b.addEventListener('click', e => {
    const want = e.target.closest('[data-lang]')?.dataset.lang;
    lang = b.classList.contains('seg') && want ? want : (lang === 'en' ? 'zh' : 'en');
    store.set('lang', lang); applyLang();
  }));

  /* ---------------- helpers ---------------- */
  const short = a => a ? a.slice(0, 6) + '…' + a.slice(-4) : '';
  function fmt(x, max = 6) {
    const n = Number(x);
    if (!isFinite(n)) return '—';
    if (n === 0) return '0';
    if (n < 1e-6) return n.toExponential(2);
    if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
    const d = n >= 1000 ? 2 : n >= 1 ? 4 : max;
    return n.toLocaleString('en-US', { maximumFractionDigits: d });
  }
  let toastTimer;
  function toast(msg, err) {
    const el = $('#toast');
    el.textContent = msg; el.classList.toggle('err', !!err); el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 4200);
  }
  function errMsg(e) {
    if (!e) return t('tx.failed');
    if (e.code === 'ACTION_REJECTED' || e.code === 4001 || e?.info?.error?.code === 4001) return t('tx.rejected');
    const m = e.shortMessage || e.reason || e.message || String(e);
    return m.length > 160 ? m.slice(0, 160) + '…' : m;
  }
  const deadline = () => Math.floor(Date.now() / 1000) + 1200;
  function addrOk(a) { try { return ethers.getAddress(String(a).trim().toLowerCase()); } catch { return null; } }
  function parseAmt(v, dec = 18) { try { const s = String(v).trim().replace(/,/g, ''); if (!s || !/^\d*\.?\d*$/.test(s) || s === '.') return null; return ethers.parseUnits(s, dec); } catch { return null; } }
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ---------------- wallet ---------------- */
  const wallet = { address: null, chainId: null, provider: null };
  function eth() { return window.ethereum; }
  async function connect() {
    if (!eth()) { toast(t('wallet.none'), true); return false; }
    try {
      const accs = await eth().request({ method: 'eth_requestAccounts' });
      wallet.address = accs[0] ? ethers.getAddress(accs[0]) : null;
      wallet.chainId = parseInt(await eth().request({ method: 'eth_chainId' }), 16);
      wallet.provider = new ethers.BrowserProvider(eth(), 'any');
      store.set('connected', true);
      renderWallet();
      return !!wallet.address;
    } catch (e) { toast(errMsg(e), true); return false; }
  }
  async function switchChain() {
    const n = net();
    try {
      await eth().request({ method: 'wallet_switchEthereumChain', params: [{ chainId: n.hex }] });
    } catch (e) {
      if (e.code === 4902 || e?.data?.originalError?.code === 4902) {
        await eth().request({ method: 'wallet_addEthereumChain', params: [{ chainId: n.hex, chainName: n.name, nativeCurrency: { name: 'BNB', symbol: n.key === 'test' ? 'tBNB' : 'BNB', decimals: 18 }, rpcUrls: [n.rpcs[0]], blockExplorerUrls: [n.explorer] }] });
      } else throw e;
    }
  }
  async function signer() {
    if (!wallet.address && !(await connect())) throw new Error(t('wallet.none'));
    if (wallet.chainId !== net().chainId) { await switchChain(); wallet.chainId = net().chainId; }
    wallet.provider = new ethers.BrowserProvider(eth(), 'any');
    return wallet.provider.getSigner();
  }
  function renderWallet() {
    $$('.js-connect').forEach(b => {
      const light = b.classList.contains('btn-light');
      if (wallet.address) { delete b.dataset.i18n; b.textContent = short(wallet.address); if (!light) b.classList.replace('btn-red', 'btn-ghost'); }
      else { setT(b, 'wallet.connect'); if (!light) b.classList.replace('btn-ghost', 'btn-red'); }
    });
    updateSwapButton();
    refreshBalances();
  }
  $$('.js-connect').forEach(b => b.addEventListener('click', async () => {
    if (wallet.address) {
      if (confirm(t('wallet.disconnect') + '?')) { wallet.address = null; store.del('connected'); renderWallet(); }
      return;
    }
    connect();
  }));
  if (eth()) {
    eth().on?.('accountsChanged', a => { wallet.address = a && a[0] ? ethers.getAddress(a[0]) : null; renderWallet(); });
    eth().on?.('chainChanged', c => { wallet.chainId = parseInt(c, 16); renderWallet(); });
    if (store.get('connected')) {
      eth().request({ method: 'eth_accounts' }).then(async a => {
        if (a && a[0]) { wallet.address = ethers.getAddress(a[0]); wallet.chainId = parseInt(await eth().request({ method: 'eth_chainId' }), 16); renderWallet(); }
      }).catch(() => {});
    }
  }

  /* ---------------- router (hash) ---------------- */
  const VIEWS = ['home', 'swap', 'launch', 'launches', 'mine', 'how', 'install', 'privacy', 'terms', 'token', 'verify', 'docs', 'vault'];
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [path, qs] = h.split('?');
    const tokA = /^token\/0x[0-9a-fA-F]{40}$/.test(path) ? path.slice(6) : null;
    const v = tokA ? 'token' : VIEWS.includes(path) && path !== 'token' ? path : 'home';
    $$('.view').forEach(s => { s.hidden = s.dataset.view !== v; });
    $$('.nav a, .side-nav a').forEach(a => a.classList.toggle('on', a.dataset.route === (v === 'token' ? 'launches' : v)));
    if (tokA) loadToken(ethers.getAddress(tokA.toLowerCase()));
    if (v === 'home') loadDisc();
    document.body.classList.toggle('app-mode', v !== 'home');
    const q = new URLSearchParams(qs || '');
    if (v === 'swap' && q.get('out')) {
      const a = addrOk(q.get('out'));
      if (a) resolveToken(a).then(tk => { if (tk) { swap.in = BNB; swap.out = tk; renderSwapTokens(); quote(); refreshBalances(); } });
    }
    if (v === 'mine') renderCards();
    if (v === 'launches') loadPad();
    if (v === 'verify') loadVerify();
    if (v === 'vault') renderVault();
    if (v === 'docs') { renderDocs(); const s = q.get('s') || [...q.keys()][0]; if (s) setTimeout(() => document.getElementById('dc-' + s)?.scrollIntoView({ block: 'start' }), 60); }
    window.scrollTo({ top: 0 });
    if (v === 'home') requestAnimationFrame(layoutSlides);
  }
  window.addEventListener('hashchange', route);

  /* ---------------- token registry ---------------- */
  // Real BNB Chain tokens: PancakeSwap's public token list (about a thousand
  // tokens, with logos), cached for a day. The built-in few are the fallback.
  const LOGO = a => `https://tokens.pancakeswap.finance/images/${a}.png`;
  BNB.logo = LOGO(NETS.main.wbnb);
  NETS.main.tokens.forEach(tk => { tk.logo = LOGO(tk.address); });
  const POPULAR = ['USDT', 'USDC', 'ETH', 'BTCB', 'CAKE', 'FDUSD', 'XRP', 'DOGE', 'SOL', 'ADA', 'LINK', 'DOT', 'TWT', 'LTC', 'UNI', 'DAI', 'AVAX', 'TRX'];
  let listTokens = [];
  async function loadTokenList() {
    const cached = store.get('tokenlist', null);
    if (cached && Date.now() - cached.ts < 864e5 && cached.tokens?.length) { listTokens = cached.tokens; return; }
    try {
      const r = await fetch('https://tokens.pancakeswap.finance/pancakeswap-extended.json');
      const j = await r.json();
      listTokens = j.tokens.filter(x => x.chainId === 56 && addrOk(x.address)).map(x => ({ address: addrOk(x.address), symbol: x.symbol, name: x.name, decimals: x.decimals, logo: x.logoURI }));
      store.set('tokenlist', { ts: Date.now(), tokens: listTokens });
    } catch { if (cached) listTokens = cached.tokens || []; }
  }
  function knownTokens() {
    const out = [BNB], seen = new Set(['bnb']);
    const add = x => { const k = x.address.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(x); } };
    net().tokens.forEach(add);
    const rank = s => { const i = POPULAR.indexOf(s); return i < 0 ? 999 : i; };
    listTokens.slice().sort((a, b) => rank(a.symbol) - rank(b.symbol)).forEach(add);
    [...store.get('launches.' + netKey, []), ...store.get('watch.' + netKey, [])].forEach(x => x.address && add({ address: x.address, symbol: x.symbol, name: x.name, decimals: x.decimals ?? 18 }));
    return out;
  }
  const tokenCache = {};
  async function resolveToken(addr) {
    const a = addrOk(addr); if (!a) return null;
    const known = knownTokens().find(k => k.address.toLowerCase() === a.toLowerCase());
    if (known) return known;
    const ck = netKey + a;
    if (tokenCache[ck]) return tokenCache[ck];
    try {
      const c = erc20(a);
      const [symbol, name, decimals] = await Promise.all([c.symbol(), c.name(), c.decimals()]);
      return (tokenCache[ck] = { address: a, symbol, name, decimals: Number(decimals) });
    } catch { return null; }
  }
  function tokIco(tk) {
    const s = esc((tk?.symbol || '?').slice(0, 3));
    if (tk?.logo) return `<span class="tok-ico"><img src="${esc(tk.logo)}" alt="" loading="lazy" onerror="this.replaceWith(document.createTextNode('${s}'))"></span>`;
    return `<span class="tok-ico">${s}</span>`;
  }

  /* ---------------- swap ---------------- */
  const pk = { mode: 'private', keys: store.get('pkeys', []), sel: store.get('pkSel', null), bal: null, lastBal: null };
  // Quotes PancakeSwap V2 and V3 (every fee tier, direct and through WBNB) and
  // trades on whichever gives the most. V2 goes through the V2 router with the
  // fee-on-transfer-safe functions; V3 through PancakeSwap's Smart Router.
  const V3 = { router: '0x13f4EA83D0bd40E75C8222255bc855a974568Dd4', quoter: '0xB048Bbc1Ee6b733FFfCFb9e9CeF7375518e25997', fees: [100, 500, 2500, 10000] };
  const QUOTER_ABI = [
    'function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) returns (uint256,uint160,uint32,uint256)',
    'function quoteExactInput(bytes path,uint256 amountIn) returns (uint256,uint160[],uint32[],uint256)'
  ];
  const SR_ABI = [
    'function multicall(uint256 deadline, bytes[] data) payable returns (bytes[])',
    'function exactInputSingle((address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 amountIn,uint256 amountOutMinimum,uint160 sqrtPriceLimitX96)) payable returns (uint256)',
    'function exactInput((bytes path,address recipient,uint256 amountIn,uint256 amountOutMinimum)) payable returns (uint256)',
    'function unwrapWETH9(uint256 amountMinimum,address recipient) payable'
  ];
  const srIface = new ethers.Interface(SR_ABI);
  const ADDRESS_THIS = '0x0000000000000000000000000000000000000002';
  const v3Path = (tokens, fees) => ethers.solidityPacked(tokens.flatMap((x, i) => i < fees.length ? ['address', 'uint24'] : ['address']), tokens.flatMap((x, i) => i < fees.length ? [x, fees[i]] : [x]));

  const swap = { in: BNB, out: net().tokens[0] || null, amountIn: null, amountOut: null, route: null, slip: 1, quoting: false, balIn: null, balOut: null, allow: { v2: null, v3: null }, err: null };
  function renderSwapTokens() {
    const set = (btn, tk) => { btn.innerHTML = tk ? `${tokIco(tk)}<span class="tok-sym">${esc(tk.symbol)}</span><span class="caret">▾</span>` : `<span class="tok-sym">—</span><span class="caret">▾</span>`; };
    set($('#tokInBtn'), swap.in); set($('#tokOutBtn'), swap.out);
  }
  function isBNB(tk) { return tk && tk.address === 'BNB'; }
  function pathAddr(tk) { return isBNB(tk) ? net().wbnb : tk.address; }
  const spenderOf = r => r.kind === 'v2' ? net().router : V3.router;

  let qTimer, qSeq = 0;
  function quote() { clearTimeout(qTimer); qTimer = setTimeout(doQuote, 300); }
  async function doQuote() {
    const seq = ++qSeq;
    const amt = parseAmt($('#swapIn').value, swap.in?.decimals ?? 18);
    swap.amountIn = amt; swap.amountOut = null; swap.route = null; swap.err = null;
    if (!swap.in || !swap.out || !amt || amt === 0n) { renderQuote(); updateSwapButton(); return; }
    if (pathAddr(swap.in).toLowerCase() === pathAddr(swap.out).toLowerCase()) { swap.err = 'swap.same'; renderQuote(); updateSwapButton(); return; }
    swap.quoting = true; updateSwapButton();
    const a = pathAddr(swap.in), b = pathAddr(swap.out), w = net().wbnb;
    const viaW = a.toLowerCase() !== w.toLowerCase() && b.toLowerCase() !== w.toLowerCase();
    const r = router(), q = new ethers.Contract(V3.quoter, QUOTER_ABI, rpc());
    const jobs = [];
    const v2 = p => jobs.push(r.getAmountsOut(amt, p).then(o => ({ kind: 'v2', tokens: p, out: o[o.length - 1] })).catch(() => null));
    v2([a, b]); if (viaW) v2([a, w, b]);
    for (const f of V3.fees) jobs.push(q.quoteExactInputSingle.staticCall({ tokenIn: a, tokenOut: b, amountIn: amt, fee: f, sqrtPriceLimitX96: 0 }).then(o => ({ kind: 'v3', tokens: [a, b], fees: [f], out: o[0] })).catch(() => null));
    if (viaW) for (const f1 of [500, 2500]) for (const f2 of [500, 2500]) jobs.push(q.quoteExactInput.staticCall(v3Path([a, w, b], [f1, f2]), amt).then(o => ({ kind: 'v3', tokens: [a, w, b], fees: [f1, f2], out: o[0] })).catch(() => null));
    const results = await Promise.all(jobs);
    if (seq !== qSeq) return;
    swap.quoting = false;
    const best = results.filter(x => x && x.out > 0n).sort((x, y) => (y.out > x.out ? 1 : y.out < x.out ? -1 : 0))[0];
    if (!best) swap.err = 'swap.noPool';
    else { swap.amountOut = best.out; swap.route = best; }
    renderQuote(); updateSwapButton();
  }
  function symOf(addr) {
    if (addr.toLowerCase() === net().wbnb.toLowerCase()) return 'BNB';
    if (swap.in && !isBNB(swap.in) && swap.in.address.toLowerCase() === addr.toLowerCase()) return swap.in.symbol;
    if (swap.out && !isBNB(swap.out) && swap.out.address.toLowerCase() === addr.toLowerCase()) return swap.out.symbol;
    return knownTokens().find(k => k.address.toLowerCase() === addr.toLowerCase())?.symbol || short(addr);
  }
  function renderQuote() {
    const out = $('#swapOut');
    if (swap.amountOut != null) {
      const o = Number(ethers.formatUnits(swap.amountOut, swap.out.decimals));
      const i = Number(ethers.formatUnits(swap.amountIn, swap.in.decimals));
      out.value = fmt(o, 8).replace(/,/g, '');
      $('#swapRate').textContent = `1 ${swap.in.symbol} = ${fmt(o / i, 8)} ${swap.out.symbol}`;
      $('#swapMin').textContent = `${fmt(o * (1 - swap.slip / 100), 8)} ${swap.out.symbol}`;
      const rt = swap.route;
      const tag = rt.kind === 'v2' ? 'V2' : 'V3 ' + rt.fees.map(f => (f / 10000) + '%').join(' / ');
      $('#swapRoute').innerHTML = `<span class="route-tag">${tag}</span> ${rt.tokens.map(symOf).map(esc).join(' → ')}`;
    } else {
      out.value = '';
      $('#swapRate').textContent = '—'; $('#swapMin').textContent = '—'; $('#swapRoute').textContent = '—';
    }
  }
  // Balances and allowances come from the wallet's own node once it is on BNB Chain.
  const readProv = () => (!privateOn() && wallet.provider && wallet.chainId === net().chainId) ? wallet.provider : rpc();
  async function refreshBalances() {
    const show = (el, tk, bal) => { el.textContent = bal != null && tk ? `${t('swap.bal')}: ${fmt(ethers.formatUnits(bal, tk.decimals))}` : ''; };
    const me = actorAddr();
    if (!me) { swap.balIn = swap.balOut = null; swap.allow = { v2: null, v3: null }; show($('#balIn')); show($('#balOut')); updateSwapButton(); return; }
    const p = readProv();
    const get = tk => !tk ? Promise.resolve(null) : isBNB(tk) ? p.getBalance(me) : erc20(tk.address, p).balanceOf(me);
    const allow = sp => swap.in && !isBNB(swap.in) ? erc20(swap.in.address, p).allowance(me, sp) : Promise.resolve(null);
    try {
      const [bi, bo, a2, a3] = await Promise.all([get(swap.in), get(swap.out), allow(net().router), allow(V3.router)]);
      swap.balIn = bi; swap.balOut = bo; swap.allow = { v2: a2, v3: a3 };
    } catch { /* RPC hiccup: keep the old numbers */ }
    show($('#balIn'), swap.in, swap.balIn); show($('#balOut'), swap.out, swap.balOut);
    updateSwapButton();
  }
  function needsApproval() {
    if (!swap.route || isBNB(swap.in)) return false;
    const a = swap.allow[swap.route.kind];
    return a != null && a < swap.amountIn;
  }
  function updateSwapButton() {
    const b = $('#swapBtn');
    let key = 'swap.go', vars, dis = false;
    const priv = privateOn();
    if (priv && !curKey()) { key = 'pk.needKey'; dis = true; }
    else if (!priv && !wallet.address) key = 'wallet.connect';
    else if (!priv && wallet.chainId !== net().chainId) { key = 'wallet.wrong'; vars = { net: net().name }; }
    else if (priv && pk.bal === 0n) { key = 'pk.needFund'; dis = true; }
    else if (swap.err) { key = swap.err; dis = true; }
    else if (!swap.amountIn || swap.amountIn === 0n) { key = 'swap.enter'; dis = true; }
    else if (swap.quoting) { key = 'swap.quoting'; dis = true; }
    else if (swap.balIn != null && swap.amountIn > swap.balIn) { key = 'swap.insufficient'; vars = { sym: swap.in.symbol }; dis = true; }
    else if (!swap.amountOut) { key = 'swap.noPool'; dis = true; }
    else if (needsApproval() && !priv) { key = 'swap.approve'; vars = { sym: swap.in.symbol }; }
    setT(b, key, vars);
    b.disabled = dis;
  }
  $('#swapIn').addEventListener('input', quote);
  $('#flipBtn').addEventListener('click', () => {
    [swap.in, swap.out] = [swap.out, swap.in];
    if (swap.amountOut) $('#swapIn').value = $('#swapOut').value;
    renderSwapTokens(); quote(); refreshBalances();
  });
  $$('.pct button').forEach(btn => btn.addEventListener('click', () => {
    if (swap.balIn == null || !swap.in) return;
    let v = swap.balIn * BigInt(btn.dataset.pct) / 100n;
    if (isBNB(swap.in) && btn.dataset.pct === '100') v = v > ethers.parseEther('0.002') ? v - ethers.parseEther('0.002') : 0n; // keep gas
    $('#swapIn').value = ethers.formatUnits(v, swap.in.decimals);
    quote();
  }));
  $$('#slipBox button').forEach(btn => btn.addEventListener('click', () => {
    swap.slip = Number(btn.dataset.slip);
    $$('#slipBox button').forEach(x => x.classList.toggle('on', x === btn));
    renderQuote();
  }));
  async function sendSwap(s, me, ov = {}) {
    const rt = swap.route;
    const min = swap.amountOut * BigInt(Math.round((100 - swap.slip) * 100)) / 10000n;
    if (rt.kind === 'v2') {
      const r = router(s);
      if (isBNB(swap.in)) return r.swapExactETHForTokensSupportingFeeOnTransferTokens(min, rt.tokens, me, deadline(), { ...ov, value: swap.amountIn });
      if (isBNB(swap.out)) return r.swapExactTokensForETHSupportingFeeOnTransferTokens(swap.amountIn, min, rt.tokens, me, deadline(), ov);
      return r.swapExactTokensForTokensSupportingFeeOnTransferTokens(swap.amountIn, min, rt.tokens, me, deadline(), ov);
    }
    const recipient = isBNB(swap.out) ? ADDRESS_THIS : me;
    const calls = [rt.tokens.length === 2
      ? srIface.encodeFunctionData('exactInputSingle', [{ tokenIn: rt.tokens[0], tokenOut: rt.tokens[1], fee: rt.fees[0], recipient, amountIn: swap.amountIn, amountOutMinimum: min, sqrtPriceLimitX96: 0 }])
      : srIface.encodeFunctionData('exactInput', [{ path: v3Path(rt.tokens, rt.fees), recipient, amountIn: swap.amountIn, amountOutMinimum: min }])];
    if (isBNB(swap.out)) calls.push(srIface.encodeFunctionData('unwrapWETH9', [min, me]));
    return new ethers.Contract(V3.router, SR_ABI, s).multicall(deadline(), calls, { ...ov, value: isBNB(swap.in) ? swap.amountIn : 0n });
  }
  $('#swapForm').addEventListener('submit', async e => {
    e.preventDefault();
    const b = $('#swapBtn'), note = $('#swapNote');
    note.textContent = '';
    try {
      if (privateOn()) { await privateSwap(); return; }
      if (!wallet.address) { await connect(); return; }
      if (wallet.chainId !== net().chainId) { await switchChain(); return; }
      if (!swap.amountOut || !swap.route) return;
      const s = await signer();
      b.disabled = true;
      if (needsApproval()) {
        const tx = await erc20(swap.in.address, s).approve(spenderOf(swap.route), ethers.MaxUint256);
        note.textContent = t('swap.sent');
        await tx.wait();
        toast(t('swap.approved'));
        await refreshBalances();
        return;
      }
      const tx = await sendSwap(s, wallet.address);
      note.innerHTML = `${t('swap.sent')} <a href="${net().explorer}/tx/${tx.hash}" target="_blank" rel="noopener">${short(tx.hash)}</a>`;
      const rc = await tx.wait();
      if (rc.status !== 1) throw new Error(t('tx.failed'));
      note.innerHTML = `${t('swap.done')} <a href="${net().explorer}/tx/${tx.hash}" target="_blank" rel="noopener">${short(tx.hash)}</a>`;
      toast(t('swap.done'));
      $('#swapIn').value = ''; quote(); refreshBalances();
    } catch (err) { toast(errMsg(err), true); note.textContent = errMsg(err); }
    finally { updateSwapButton(); }
  });
  setInterval(() => { if (!$('[data-view="swap"]').hidden && swap.amountIn && !swap.quoting) doQuote(); }, 15000);


  /* ---------------- private mode: a key that lives on this PC ----------------
     The key is made in the browser and kept in localStorage; nothing is sent
     anywhere. It signs its own approvals and swaps, so the user's wallet never
     appears in the trade. Fund it from an exchange to keep the link off-chain. */
  function curKey() { return pk.keys.find(k => k.address === pk.sel) || null; }
  function privateOn() { return pk.mode === 'private'; }
  function actorAddr() { return privateOn() ? (curKey()?.address || null) : wallet.address; }
  function keySigner() { const k = curKey(); return k ? new ethers.Wallet(k.pk, rpc()) : null; }
  function saveKeys() { store.set('pkeys', pk.keys); store.set('pkSel', pk.sel); }
  function addKey(w) {
    if (!pk.keys.find(k => k.address === w.address)) pk.keys.push({ address: w.address, pk: w.privateKey, createdAt: Date.now() });
    pk.sel = w.address; pk.bal = null; pk.lastBal = null; saveKeys();
    $('#pkImport').hidden = true; renderPk(); refreshBalances(); pollKey();
  }
  function parseKey(txt) {
    let v = String(txt || '').trim();
    try { const j = JSON.parse(v); v = j.privateKey || j.pk || ''; } catch { /* plain key */ }
    v = v.trim(); if (/^[0-9a-fA-F]{64}$/.test(v)) v = '0x' + v;
    try { return new ethers.Wallet(v); } catch { return null; }
  }
  function renderPk() {
    $$('#swapMode button').forEach(b => b.classList.toggle('on', b.dataset.mode === pk.mode));
    const on = privateOn(), k = curKey();
    $('#pkPanel').hidden = !on; $('#pkToWrap').hidden = !on || !k;
    $('#swapForm').classList.toggle('priv', on);
    $('#pkEmpty').hidden = !!k; $('#pkBody').hidden = !k;
    const sel = $('#pkSel');
    sel.hidden = pk.keys.length < 2;
    sel.innerHTML = pk.keys.map(x => `<option value="${x.address}"${x.address === pk.sel ? ' selected' : ''}>${short(x.address)}</option>`).join('');
    if (k) {
      $('#pkAddr').textContent = k.address;
      $('#pkBal').textContent = pk.bal == null ? '—' : fmt(ethers.formatEther(pk.bal), 6);
      const q = qrcode(0, 'M'); q.addData(k.address); q.make();
      $('#pkQr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 3, scalable: true });
      const tk = swap.out && !isBNB(swap.out) ? swap.out : (swap.in && !isBNB(swap.in) ? swap.in : null);
      $('#pkWdTok').hidden = !tk; if (tk) setT($('#pkWdTok'), 'pk.wdTok', { sym: tk.symbol });
    }
    updateSwapButton();
    sideKey();
  }
  let pkTimer;
  async function pollKey() {
    clearTimeout(pkTimer);
    const k = curKey();
    if (!k || !privateOn()) return;
    try {
      const b = await rpc().getBalance(k.address);
      if (pk.lastBal != null && b > pk.lastBal) { toast(t('pk.got', { amt: fmt(ethers.formatEther(b - pk.lastBal), 6) })); refreshBalances(); }
      pk.lastBal = b; pk.bal = b; renderPk();
    } catch { /* next tick */ }
    pkTimer = setTimeout(pollKey, $('[data-view="swap"]').hidden ? 20000 : 5000);
  }
  $$('#swapMode button').forEach(b => b.addEventListener('click', () => {
    pk.mode = b.dataset.mode; store.set('swapMode', pk.mode);
    renderPk(); refreshBalances(); pollKey();
  }));
  $('#pkSel').addEventListener('change', e => { pk.sel = e.target.value; pk.bal = pk.lastBal = null; saveKeys(); renderPk(); refreshBalances(); pollKey(); });
  $('#pkCopy').addEventListener('click', async () => { const a = curKey()?.address; try { await navigator.clipboard.writeText(a); toast(t('fund.copied')); } catch { toast(a); } });
  $$('[data-pk]').forEach(b => b.addEventListener('click', () => {
    const act = b.dataset.pk, k = curKey();
    if (act === 'new') addKey(ethers.Wallet.createRandom());
    else if (act === 'import') { $('#pkImport').hidden = !$('#pkImport').hidden; $('#pkImportTxt').focus(); }
    else if (act === 'fund') { $('#pkFund').hidden = !$('#pkFund').hidden; $('#pkWd').hidden = true; }
    else if (act === 'withdraw') { $('#pkWd').hidden = !$('#pkWd').hidden; $('#pkFund').hidden = true; }
    else if (act === 'dl' && k) {
      const blob = new Blob([JSON.stringify({ address: k.address, privateKey: k.pk, network: 'BNB Smart Chain', chainId: 56, note: 'QuantaPad private swap key. Import the private key into any EVM wallet, or load this file back into QuantaPad.' }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `quanta-key-${k.address.slice(2, 8)}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } else if (act === 'forget' && k) {
      if (!confirm(t('pk.forgetWarn'))) return;
      pk.keys = pk.keys.filter(x => x.address !== k.address); pk.sel = pk.keys[0]?.address || null; pk.bal = pk.lastBal = null;
      saveKeys(); renderPk(); refreshBalances(); pollKey();
    }
  }));
  $$('#pkFundTabs button').forEach(b => b.addEventListener('click', () => {
    $$('#pkFundTabs button').forEach(x => x.classList.toggle('on', x === b));
    $('#pkFundEx').hidden = b.dataset.src !== 'ex'; $('#pkFundWallet').hidden = b.dataset.src !== 'wallet';
  }));
  $('#pkImportGo').addEventListener('click', () => { const w = parseKey($('#pkImportTxt').value); if (!w) return toast(t('pk.bad'), true); $('#pkImportTxt').value = ''; addKey(w); });
  $('#pkFile').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; const w = parseKey(await f.text()); e.target.value = ''; if (!w) return toast(t('pk.bad'), true); addKey(w); });
  $('#pkFundGo')?.addEventListener('click', async () => {
    const k = curKey(), v = parseAmt($('#pkFundAmt').value);
    if (!k || !v || v === 0n) return;
    try { const s = await signer(); const tx = await s.sendTransaction({ to: k.address, value: v }); toast(t('swap.sent')); await tx.wait(); pollKey(); }
    catch (err) { toast(errMsg(err), true); }
  });
  function wdTarget() { const a = addrOk($('#pkWdTo').value); if (!a) toast(t('pk.badTo'), true); return a; }
  $('#pkWdBnb').addEventListener('click', async () => {
    const to = wdTarget(), s = keySigner(); if (!to || !s) return;
    try {
      const p = rpc();
      const [bal, fd] = await Promise.all([p.getBalance(s.address), p.getFeeData()]);
      const gasPrice = fd.gasPrice || ethers.parseUnits('1', 'gwei'), fee = 21000n * gasPrice;
      if (bal <= fee) return toast(t('pk.nothing'), true);
      const tx = await s.sendTransaction({ to, value: bal - fee, gasLimit: 21000n, gasPrice, type: 0 });
      toast(t('swap.sent')); await tx.wait(); toast(t('pk.sent')); pollKey(); refreshBalances();
    } catch (err) { toast(errMsg(err), true); }
  });
  $('#pkWdTok').addEventListener('click', async () => {
    const to = wdTarget(), s = keySigner(); if (!to || !s) return;
    const tk = swap.out && !isBNB(swap.out) ? swap.out : (swap.in && !isBNB(swap.in) ? swap.in : null); if (!tk) return;
    try {
      const c = erc20(tk.address, s), bal = await c.balanceOf(s.address);
      if (bal === 0n) return toast(t('pk.nothing'), true);
      const tx = await c.transfer(to, bal); toast(t('swap.sent')); await tx.wait(); toast(t('pk.sent')); pollKey(); refreshBalances();
    } catch (err) { toast(errMsg(err), true); }
  });
  async function privateSwap() {
    const note = $('#swapNote'), s = keySigner();
    if (!s || !swap.amountOut || !swap.route) return;
    const toRaw = $('#pkTo').value.trim();
    const to = toRaw ? addrOk(toRaw) : s.address;
    if (!to) { toast(t('pk.badTo'), true); return; }
    $('#swapBtn').disabled = true;
    const ov = {};
    if (needsApproval()) {
      note.textContent = t('pk.approving', { sym: swap.in.symbol });
      const atx = await erc20(swap.in.address, s).approve(spenderOf(swap.route), ethers.MaxUint256);
      store.set('pkTx', atx.hash); await atx.wait(); store.del('pkTx');
      swap.allow[swap.route.kind] = ethers.MaxUint256;
      ov.nonce = atx.nonce + 1; // public nodes can lag a block behind; don't let them reuse the nonce
    }
    note.textContent = t('pk.swapping');
    const tx = await sendSwap(s, to, ov);
    store.set('pkTx', tx.hash);
    note.innerHTML = `${t('swap.sent')} <a href="${net().explorer}/tx/${tx.hash}" target="_blank" rel="noopener">${short(tx.hash)}</a>`;
    const rc = await tx.wait(); store.del('pkTx');
    if (rc.status !== 1) throw new Error(t('tx.failed'));
    note.innerHTML = `${t('swap.done')} <a href="${net().explorer}/tx/${tx.hash}" target="_blank" rel="noopener">${short(tx.hash)}</a>`;
    toast(t('swap.done'));
    $('#swapIn').value = ''; quote(); refreshBalances(); pollKey();
  }
  // A swap sent just before a reload: wait for it and say how it ended.
  (async () => {
    const h = store.get('pkTx', null); if (!h) return;
    const rc = await rpc().waitForTransaction(h, 1, 300000).catch(() => null);
    store.del('pkTx');
    if (rc) { toast(rc.status === 1 ? t('swap.done') : t('tx.failed'), rc.status !== 1); refreshBalances(); pollKey(); }
  })();
  if (!pk.keys.length) { const w = ethers.Wallet.createRandom(); pk.keys.push({ address: w.address, pk: w.privateKey, createdAt: Date.now() }); pk.sel = w.address; saveKeys(); }
  if (!curKey()) { pk.sel = pk.keys[0].address; saveKeys(); }
  renderPk(); pollKey();

  /* token picker */
  let pickSide = 'in';
  function openPicker(side) {
    pickSide = side;
    $('#tokModal').hidden = false;
    $('#tokSearch').value = '';
    renderPicker('');
    setTimeout(() => $('#tokSearch').focus(), 30);
  }
  async function renderPicker(q) {
    const ul = $('#tokList');
    const ql = q.trim().toLowerCase();
    const all = knownTokens();
    let list = !ql ? all : all.filter(tk => tk.symbol.toLowerCase().startsWith(ql) || tk.address.toLowerCase() === ql)
      .concat(all.filter(tk => !tk.symbol.toLowerCase().startsWith(ql) && ((tk.name || '').toLowerCase().includes(ql) || tk.symbol.toLowerCase().includes(ql))));
    const total = list.length;
    list = list.slice(0, 80);
    const chips = !ql ? `<li class="tok-chips">${all.slice(0, 7).map((tk, i) => `<button type="button" data-i="${i}">${tokIco(tk)}${esc(tk.symbol)}</button>`).join('')}</li>` : '';
    ul.innerHTML = chips;
    ul.querySelectorAll('.tok-chips button').forEach(b => b.addEventListener('click', () => pick(all[Number(b.dataset.i)])));
    list.forEach(tk => {
      const li = document.createElement('li');
      li.innerHTML = `<button type="button">${tokIco(tk)}<span><b></b><small></small></span></button>`;
      li.querySelector('b').textContent = tk.symbol;
      li.querySelector('small').textContent = isBNB(tk) ? 'BNB' : `${tk.name || ''} · ${short(tk.address)}`;
      li.querySelector('button').addEventListener('click', () => pick(tk));
      ul.appendChild(li);
    });
    if (total > 80) { const li = document.createElement('li'); li.className = 'note'; li.style.padding = '8px 10px'; li.textContent = `+${total - 80}`; ul.appendChild(li); }
    const a = addrOk(q);
    if (a && !list.length) {
      ul.innerHTML = `<li class="note" style="padding:10px">${t('modal.loading')}</li>`;
      const tk = await resolveToken(a);
      if ($('#tokSearch').value.trim() !== q.trim()) return;
      if (tk) { ul.innerHTML = ''; const li = document.createElement('li'); li.innerHTML = `<button type="button">${tokIco(tk)}<span><b></b><small></small></span></button>`; li.querySelector('b').textContent = tk.symbol; li.querySelector('small').textContent = `${tk.name} · ${short(tk.address)}`; li.querySelector('button').addEventListener('click', () => pick(tk)); ul.appendChild(li); }
      else ul.innerHTML = `<li class="note err" style="padding:10px">${t('list.bad')}</li>`;
    }
  }
  function pick(tk) {
    if (pickSide === 'in') { if (swap.out && swap.out.address === tk.address) swap.out = swap.in; swap.in = tk; }
    else { if (swap.in && swap.in.address === tk.address) swap.in = swap.out; swap.out = tk; }
    $('#tokModal').hidden = true;
    renderSwapTokens(); quote(); refreshBalances(); renderPk();
  }
  $('#tokInBtn').addEventListener('click', () => openPicker('in'));
  $('#tokOutBtn').addEventListener('click', () => openPicker('out'));
  $('#tokClose').addEventListener('click', () => { $('#tokModal').hidden = true; });
  $('#tokModal').addEventListener('click', e => { if (e.target.id === 'tokModal') $('#tokModal').hidden = true; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#tokModal').hidden = true; });
  $('#tokSearch').addEventListener('input', e => renderPicker(e.target.value));
  loadTokenList().then(() => { if (!$('#tokModal').hidden) renderPicker($('#tokSearch').value); });

  /* ---------------- launch ---------------- */
  // Gas units budgeted per launch: deploy, approve, addLiquidityETH (creates the pair), first buy, two sweeps.
  const GAS_BUDGET = 900000n + 60000n + 4600000n + 250000n + 80000n + 30000n;
  let launch = store.get('pending', null);
  if (launch && launch.net !== 'main') launch = null;
  let pollTimer = null, running = false;

  function flowSet(step, cls, key, vars, html) {
    const li = $(`#flowList [data-step="${step}"]`);
    li.classList.remove('active', 'ok');
    if (cls) li.classList.add(cls);
    const small = li.querySelector('small');
    if (html) { delete small.dataset.i18n; small.innerHTML = html; }
    else setT(small, key || 'flow.wait', vars);
  }
  function txLink(n, hash, label) { return `<a href="${NETS[n].explorer}/tx/${hash}" target="_blank" rel="noopener">${label || short(hash)}</a>`; }
  function resetFlow() {
    ['key', 'fund', 'deploy', 'pool', 'done'].forEach(s => flowSet(s, null, 'flow.wait'));
    $('#fundBox').hidden = true; $('#doneBox').hidden = true; $('#launchErr').textContent = '';
  }
  function saveLaunch() { store.set('pending', launch); }
  function keyWallet() { return new ethers.Wallet(launch.pk, rpc(launch.net)); }

  function readForm() {
    const name = $('#lName').value.trim(), symbol = $('#lSym').value.trim().toUpperCase();
    if (!name || !symbol) throw new Error(t('err.name'));
    const supplyS = $('#lSupply').value.replace(/[,_\s]/g, '');
    if (!/^\d+$/.test(supplyS) || BigInt(supplyS) <= 0n || supplyS.length > 30) throw new Error(t('err.supply'));
    const liq = parseAmt($('#lLiq').value);
    if (!liq || liq <= 0n) throw new Error(t('err.liq'));
    const pool = Number($('#lPool').value);
    if (!Number.isInteger(pool) || pool < 1 || pool > 100) throw new Error(t('err.pool'));
    const buy = $('#lBuy').value.trim() === '' ? 0n : parseAmt($('#lBuy').value);
    if (buy == null) throw new Error(t('err.buy'));
    let to = $('#lTo').value.trim();
    if (to) { to = addrOk(to); if (!to) throw new Error(t('err.to')); }
    const desc = $('#lDesc').value.trim().slice(0, 280), x = $('#lX').value.trim(), tg = $('#lTg').value.trim(), web = $('#lWeb').value.trim();
    if (web && !/^https:\/\/[^\s]+\.[^\s]+$/i.test(web)) throw new Error(t('err.web'));
    return { name, symbol, supply: supplyS, liq: liq.toString(), pool, buy: buy.toString(), to: to || null, burn: $('#lBurn').checked, desc, x, tg, web };
  }

  $('#launchForm').addEventListener('submit', async e => {
    e.preventDefault();
    $('#launchErr').textContent = '';
    if (launch && launch.stage !== 'done') { toast(t('launch.busy'), true); return; }
    let p;
    try { p = readForm(); } catch (err) { $('#launchErr').textContent = err.message; return; }
    const w = ethers.Wallet.createRandom();
    let gasPrice;
    try { gasPrice = (await rpc().getFeeData()).gasPrice || ethers.parseUnits('1', 'gwei'); } catch { gasPrice = ethers.parseUnits('1', 'gwei'); }
    let gasCost = GAS_BUDGET * gasPrice * 13n / 10n;
    const floor = ethers.parseEther('0.003');
    if (gasCost < floor) gasCost = floor;
    const need = BigInt(p.liq) + BigInt(p.buy) + gasCost;
    launch = { pk: w.privateKey, address: w.address, net: netKey, params: p, need: need.toString(), stage: 'fund', hashes: {}, done: {}, createdAt: Date.now(), image: launchImg };
    saveLaunch();
    startFlow();
    document.getElementById('launchFlow').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  function startFlow() {
    resetFlow();
    if (!launch) return;
    flowSet('key', 'ok', null, null, `${t('flow.made')} · <code>${short(launch.address)}</code>`);
    if (launch.stage === 'done') return showDone();
    if (launch.stage === 'fund') return startFunding();
    runLaunch();
  }

  function startFunding() {
    flowSet('fund', 'active', 'flow.waitFund');
    $('#fundBox').hidden = false;
    $('#fundNeed').textContent = fmt(ethers.formatEther(launch.need), 6);
    $('#fundAddr').textContent = launch.address;
    clearInterval(pollTimer);
    const check = async () => {
      try {
        const bal = await rpc(launch.net).getBalance(launch.address);
        $('#fundBal').textContent = fmt(ethers.formatEther(bal), 6);
        if (bal >= BigInt(launch.need) && launch.stage === 'fund') {
          clearInterval(pollTimer);
          launch.stage = 'deploy'; saveLaunch();
          runLaunch();
        }
      } catch { /* try again next tick */ }
    };
    check();
    pollTimer = setInterval(check, 4000);
  }

  $('#copyAddr').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(launch.address); toast(t('fund.copied')); } catch { toast(launch.address); }
  });
  $('#fundWallet')?.addEventListener('click', async () => {
    if (!launch) return;
    if (!confirm(t('fund.linkWarn'))) return;
    try {
      const s = await signer();
      const bal = await rpc(launch.net).getBalance(launch.address);
      const missing = BigInt(launch.need) - bal;
      if (missing <= 0n) return;
      const tx = await s.sendTransaction({ to: launch.address, value: missing });
      toast(t('swap.sent'));
      await tx.wait();
    } catch (err) { toast(errMsg(err), true); }
  });
  function downloadKey() {
    if (!launch) return;
    const blob = new Blob([JSON.stringify({ address: launch.address, privateKey: launch.pk, network: NETS[launch.net].name, chainId: NETS[launch.net].chainId, token: launch.token || null, params: launch.params, note: 'One-time launch key from QuantaPad. Import the private key into any EVM wallet to reach whatever it still holds.' }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `quanta-key-${launch.address.slice(2, 8)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  $('#dlKey').addEventListener('click', downloadKey);
  $('#cancelLaunch').addEventListener('click', () => {
    if (!confirm(t('fund.cancelWarn'))) return;
    clearInterval(pollTimer);
    launch = null; store.del('pending'); resetFlow();
  });

  // Runs one on-chain step once. Survives a refresh: the tx hash is saved before
  // waiting, so a reload waits on the same tx instead of sending a new one.
  async function step(name, send) {
    if (launch.done[name]) return launch.done[name];
    const p = rpc(launch.net);
    if (launch.hashes[name]) {
      const rc = await p.waitForTransaction(launch.hashes[name], 1, 240000).catch(() => null);
      if (rc && rc.status === 1) { launch.done[name] = launch.hashes[name]; saveLaunch(); return launch.done[name]; }
      delete launch.hashes[name]; saveLaunch();
    }
    // A lagging RPC node can report an old nonce right after a tx, so keep our
    // own count and never go below it.
    let n = launch.nonce || 0;
    try { n = Math.max(n, await keyWallet().getNonce('pending')); } catch {}
    const tx = await send(n);
    if (tx.nonce != null) launch.nonce = tx.nonce + 1;
    launch.hashes[name] = tx.hash; saveLaunch();
    const rc = await tx.wait();
    if (!rc || rc.status !== 1) throw new Error(t('tx.failed') + ' ' + tx.hash);
    launch.done[name] = tx.hash; saveLaunch();
    return tx.hash;
  }

  async function runLaunch() {
    if (running || !launch) return;
    running = true;
    $('#fundBox').hidden = true;
    $('#launchErr').textContent = '';
    const N = NETS[launch.net], p = launch.params;
    flowSet('fund', 'ok', 'flow.funded');
    try {
      const w = keyWallet();
      const r = new ethers.Contract(N.router, ROUTER_ABI, w);
      // 1. deploy
      flowSet('deploy', 'active', 'flow.deploying');
      if (!launch.token) {
        const nonce = await w.getNonce('pending');
        launch.token = ethers.getCreateAddress({ from: w.address, nonce });
        launch.deployNonce = nonce; saveLaunch();
      }
      const supplyWei = BigInt(p.supply) * 10n ** 18n;
      await step('deploy', async () => {
        const f = new ethers.ContractFactory(window.HOLLOW_TOKEN.abi, window.HOLLOW_TOKEN.bytecode, w);
        const c = await f.deploy(p.name, p.symbol, supplyWei, { nonce: launch.deployNonce });
        launch.nonce = launch.deployNonce + 1;
        return c.deploymentTransaction();
      });
      flowSet('deploy', 'ok', null, null, `<code>${short(launch.token)}</code> · ${txLink(launch.net, launch.done.deploy)}`);
      const tok = new ethers.Contract(launch.token, ERC20_ABI, w);
      // 2. approve + liquidity
      flowSet('pool', 'active', 'flow.approving');
      const poolAmt = supplyWei * BigInt(p.pool) / 100n;
      await step('approve', n => tok.approve(N.router, poolAmt, { nonce: n }));
      flowSet('pool', 'active', 'flow.adding');
      await step('liq', n => r.addLiquidityETH(launch.token, poolAmt, 0, 0, p.burn ? DEAD : w.address, deadline(), { value: BigInt(p.liq), nonce: n }));
      try { launch.pair = await new ethers.Contract(await r.factory(), FACTORY_ABI, rpc(launch.net)).getPair(launch.token, N.wbnb); saveLaunch(); } catch {}
      // 3. optional first buy
      if (BigInt(p.buy) > 0n) {
        flowSet('pool', 'active', 'flow.buying');
        await step('buy', async n => {
          const path = [N.wbnb, launch.token];
          let min = 0n;
          try { const o = await r.getAmountsOut(BigInt(p.buy), path); min = o[1] * 90n / 100n; } catch {}
          return r.swapExactETHForTokensSupportingFeeOnTransferTokens(min, path, p.to || w.address, deadline(), { value: BigInt(p.buy), nonce: n });
        });
      }
      flowSet('pool', 'ok', null, null, `${txLink(launch.net, launch.done.liq)}${launch.done.buy ? ' · ' + txLink(launch.net, launch.done.buy) : ''}`);
      // 4. leftovers to the chosen address
      if (p.to) {
        flowSet('done', 'active', 'flow.sweeping');
        const left = await tok.balanceOf(w.address);
        if (left > 0n) await step('sweepTok', n => tok.transfer(p.to, left, { nonce: n }));
        await step('sweepBnb', async n => {
          const fee = await w.provider.getFeeData();
          const gp = fee.gasPrice || ethers.parseUnits('1', 'gwei');
          const bal = await w.provider.getBalance(w.address);
          const cost = gp * 21000n * 12n / 10n;
          if (bal <= cost) return { hash: null, wait: async () => ({ status: 1 }) };
          return w.sendTransaction({ to: p.to, value: bal - cost, gasLimit: 21000n, gasPrice: gp, type: 0, nonce: n });
        });
      }
      launch.stage = 'done'; saveLaunch();
      recordLaunch();
      showDone();
    } catch (err) {
      $('#launchErr').innerHTML = '';
      $('#launchErr').textContent = errMsg(err);
      const retry = document.createElement('button');
      retry.type = 'button'; retry.className = 'mini'; retry.style.marginLeft = '8px';
      retry.textContent = '↻';
      retry.addEventListener('click', () => runLaunch());
      $('#launchErr').appendChild(retry);
      $('#fundBox').hidden = false; // download key stays reachable
      $('#fundNeed').textContent = fmt(ethers.formatEther(launch.need), 6);
      $('#fundAddr').textContent = launch.address;
    } finally { running = false; }
  }

  function recordLaunch() {
    const k = 'launches.' + launch.net;
    const list = store.get(k, []);
    if (!list.find(x => x.address.toLowerCase() === launch.token.toLowerCase())) {
      list.unshift({ address: launch.token, name: launch.params.name, symbol: launch.params.symbol, decimals: 18, supply: launch.params.supply, pair: launch.pair || null, createdAt: Date.now(), mine: true, burn: launch.params.burn });
      store.set(k, list);
    }
    listOnPad();
  }

  // Puts the finished launch on the shared launchpad. The server checks the
  // token on-chain itself; this only tells it the address (and the image).
  async function listOnPad() {
    if (!launch || !launch.token || launch.listed) return renderListed();
    try {
      const r = await fetch('/api/launches', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address: launch.token, image: launch.image || null, desc: launch.params.desc || '', x: launch.params.x || '', tg: launch.params.tg || '', web: launch.params.web || '' }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || r.status);
      launch.listed = true; saveLaunch();
    } catch (e) { launch.listErr = String(e.message || e); }
    renderListed();
  }
  function renderListed() {
    const box = $('#doneBox'); if (!box || box.hidden || !launch) return;
    let el = $('#listState');
    if (!el) { el = document.createElement('p'); el.id = 'listState'; el.className = 'note'; box.appendChild(el); }
    el.innerHTML = '';
    if (launch.listed) { const a = document.createElement('a'); a.href = '#/token/' + launch.token; setT(a, 'launch.listed'); el.append('✓ ', a); }
    else if (launch.listErr) {
      const sp = document.createElement('span'); setT(sp, 'launch.listFail'); el.append(sp, ' ');
      const b = document.createElement('button'); b.type = 'button'; b.className = 'mini'; setT(b, 'launch.listRetry');
      b.addEventListener('click', () => { launch.listErr = null; listOnPad(); }); el.append(b);
    }
  }

  function showDone() {
    clearInterval(pollTimer);
    $('#fundBox').hidden = true;
    ['fund', 'deploy', 'pool'].forEach(s => $(`#flowList [data-step="${s}"]`).classList.add('ok'));
    if (launch.done.deploy) flowSet('deploy', 'ok', null, null, `<code>${short(launch.token)}</code> · ${txLink(launch.net, launch.done.deploy)}`);
    if (launch.done.liq) flowSet('pool', 'ok', null, null, txLink(launch.net, launch.done.liq));
    flowSet('done', 'ok', null, null, `<code>${short(launch.token)}</code>`);
    const N = NETS[launch.net];
    const box = $('#doneBox');
    box.hidden = false;
    box.innerHTML = `<h3 data-i18n="done.h">${t('done.h')}</h3><p data-i18n="done.p" data-i18n-vars='${JSON.stringify({ sym: launch.params.symbol }).replace(/'/g, '&#39;')}'></p>
      <div class="fund-actions">
        <a class="btn btn-red btn-sm" href="#/token/${launch.token}" data-i18n="done.page">${t('done.page')}</a>
        <a class="btn btn-ghost btn-sm" href="#/swap?out=${launch.token}" data-i18n="done.trade">${t('done.trade')}</a>
        <a class="btn btn-ghost btn-sm" href="${N.explorer}/token/${launch.token}" target="_blank" rel="noopener">BscScan</a>
        ${launch.net === 'main' ? `<a class="btn btn-ghost btn-sm" href="https://dexscreener.com/bsc/${launch.token}" target="_blank" rel="noopener" data-i18n="done.chart">${t('done.chart')}</a>` : ''}
        <button type="button" class="btn btn-ghost btn-sm" id="doneDl" data-i18n="fund.dl">${t('fund.dl')}</button>
        <button type="button" class="btn btn-ghost btn-sm" id="doneNew" data-i18n="done.new">${t('done.new')}</button>
      </div>`;
    box.querySelector('p').textContent = t('done.p', { sym: launch.params.symbol });
    $('#doneDl').addEventListener('click', downloadKey);
    $('#doneNew').addEventListener('click', () => {
      if (!confirm(t('done.forgetWarn'))) return;
      launch = null; store.del('pending'); resetFlow(); $('#launchForm').reset(); launchImg = null; $('#imgPrev').style.backgroundImage = '';
    });
    renderListed();
    if (!launch.listed) listOnPad();
  }

  /* ---------------- launches list ---------------- */
  let cardSeq = 0;
  async function renderCards() {
    const wrap = $('#cards');
    if (!wrap) return;
    const seq = ++cardSeq;
    const mine = store.get('launches.' + netKey, []).map(x => ({ ...x, mine: true }));
    const watch = store.get('watch.' + netKey, []).filter(w => !mine.find(m => m.address.toLowerCase() === w.address.toLowerCase()));
    const all = [...mine, ...watch];
    $('#emptyList').hidden = all.length > 0;
    wrap.innerHTML = '';
    all.forEach((tk, i) => {
      const el = document.createElement('article');
      el.className = 'idcard';
      const seed = parseInt(tk.address.slice(2, 8), 16);
      el.innerHTML = `<div class="idcard-art">${window.Art.cardArt(seed)}</div>
        <div class="idcard-body">
          <div class="idcard-top"><h3></h3><span class="id">#${String(i + 1).padStart(3, '0')}-${net().short}</span></div>
          <hr>
          <div class="idcard-grid">
            <span>${t('launch.sym')}</span><span class="r">${t('list.price')}</span>
            <span class="sym"></span><span class="r price">…</span>
            <span style="margin-top:10px">${t('list.supply')}</span><span class="r" style="margin-top:10px">${tk.mine ? t('list.mine') : t('list.watch')}</span>
            <span class="supply">${tk.supply ? fmt(tk.supply) : '…'}</span><span class="r">${short(tk.address)}</span>
          </div>
          <div class="idcard-foot">
            <div class="idcard-links">
              <a href="#/swap?out=${tk.address}">${t('list.trade')}</a>
              <a href="${net().explorer}/token/${tk.address}" target="_blank" rel="noopener">BscScan</a>
              ${netKey === 'main' ? `<a href="https://dexscreener.com/bsc/${tk.address}" target="_blank" rel="noopener">${t('done.chart')}</a>` : ''}
              ${tk.mine ? '' : `<button type="button" class="rm">${t('list.remove')}</button>`}
            </div>
            ${window.Art.stamp(t('list.stamp'))}
          </div>
        </div>`;
      const nm = (tk.name || tk.symbol || '').split(' ');
      el.querySelector('h3').innerHTML = '';
      el.querySelector('h3').append(nm.slice(0, Math.ceil(nm.length / 2)).join(' '), document.createElement('br'), nm.slice(Math.ceil(nm.length / 2)).join(' '));
      el.querySelector('.sym').textContent = '$' + (tk.symbol || '?');
      el.querySelector('.rm')?.addEventListener('click', () => {
        store.set('watch.' + netKey, store.get('watch.' + netKey, []).filter(w => w.address !== tk.address));
        renderCards();
      });
      wrap.appendChild(el);
      livePrice(tk, el, seq);
    });
  }
  let bnbUsd = null;
  async function livePrice(tk, el, seq) {
    try {
      const N = net(), r = router();
      if (N.usd && bnbUsd == null) {
        const o = await r.getAmountsOut(ethers.parseEther('1'), [N.wbnb, N.usd]);
        bnbUsd = Number(ethers.formatUnits(o[1], 18));
      }
      const dec = tk.decimals ?? 18;
      const o = await r.getAmountsOut(10n ** BigInt(dec), [tk.address, N.wbnb]);
      if (seq !== cardSeq) return;
      const inBnb = Number(ethers.formatEther(o[1]));
      el.querySelector('.price').textContent = bnbUsd ? '$' + fmt(inBnb * bnbUsd, 10) : fmt(inBnb, 10) + ' BNB';
      if (!tk.supply) {
        const ts = await erc20(tk.address).totalSupply();
        if (seq === cardSeq) el.querySelector('.supply').textContent = fmt(ethers.formatUnits(ts, dec));
      }
    } catch {
      if (seq === cardSeq) el.querySelector('.price').textContent = '—';
    }
  }
  $('#watchForm').addEventListener('submit', async e => {
    e.preventDefault();
    const a = addrOk($('#watchIn').value);
    const tk = a && await resolveToken(a);
    if (!tk || isBNB(tk)) { toast(t('list.bad'), true); return; }
    const list = store.get('watch.' + netKey, []);
    if (!list.find(x => x.address.toLowerCase() === tk.address.toLowerCase())) list.unshift({ address: tk.address, name: tk.name, symbol: tk.symbol, decimals: tk.decimals });
    store.set('watch.' + netKey, list);
    $('#watchIn').value = '';
    renderCards();
  });

  /* ---------------- home art ---------------- */
  function renderHexPath() {
    const host = $('#hexPath');
    if (!host) return;
    const A = window.Art;
    const nodes = [
      { x: 6, y: 92, k: 'ghost' }, { x: 21, y: 78, k: 'wire', l: 'hp.1', c: '#fff' }, { x: 35, y: 63, k: 'ghost' },
      { x: 49, y: 48, k: 'nodes', l: 'hp.2', c: '#FFB3B3' }, { x: 63, y: 33, k: 'striped', l: 'hp.3', c: '#FF5050' }, { x: 77, y: 18, k: 'ghost' },
      { x: 92, y: 4, k: 'solid', l: 'hp.4', c: '#fff' }
    ];
    host.innerHTML = `<svg class="line" viewBox="0 0 100 100" preserveAspectRatio="none"><line x1="0" y1="100" x2="100" y2="0" stroke="rgba(255,80,80,.35)" stroke-width=".25" vector-effect="non-scaling-stroke"/></svg>` +
      nodes.map((n, i) => `<div class="hp-node ${n.k === 'ghost' ? 'hp-ghost' : ''}" style="left:${n.x}%;top:${n.y}%;--d:${(i * 0.13).toFixed(2)}s">${n.k === 'solid' ? A.cube() : n.k === 'striped' ? A.striped() : A.wire(n.k)}${n.l ? `<span style="color:${n.c}">${t(n.l)}</span>` : ''}</div>`).join('');
  }
  function initArt() {
    const A = window.Art;
    $$('[data-mark]').forEach(el => { el.innerHTML = A.mark(); });
    if ($('#bandCube')) $('#bandCube').innerHTML = A.cube({ colors: { inTop: '#FFD9D9' } });
    $('#splitCube').innerHTML = A.cube({ hole: 0.42 });
    $('#emptyCube').innerHTML = A.cube();
    A.pixelCanvas($('#heroCanvas'), { grid: 64, from: 0.35, gain: 1.5, pad: 0.03 });
    A.pixelCanvas($('#splitCanvas'), { grid: 70, from: 0.25, gain: 1.4, pad: 0.04, dir: 'rtl', bg: null });
    A.tiles($('#tilesBg'));
    window.addEventListener('resize', () => A.tiles($('#tilesBg')));
    renderHexPath();
    // the hero's token chip types out fresh addresses
    const el = $('#heroAddr');
    setInterval(() => { const a = ethers.hexlify(ethers.randomBytes(20)); el.textContent = a.slice(0, 6) + '…' + a.slice(-4); }, 3200);
  }

  /* ---------------- launch image ---------------- */
  let launchImg = null;
  // Crops to a square and shrinks to 256px WebP so it stays small on the server.
  $('#lImg').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const k = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(img, (img.width - k) / 2, (img.height - k) / 2, k, k, 0, 0, 256, 256);
      launchImg = c.toDataURL('image/webp', 0.85);
      if (!launchImg.startsWith('data:image/webp')) launchImg = c.toDataURL('image/jpeg', 0.85);
      $('#imgPrev').style.backgroundImage = `url(${launchImg})`;
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(f);
  });

  /* ---------------- launchpad ---------------- */
  const pad = { data: null, sort: 'mcap', mode: store.get('padMode', 'list'), q: '', timer: null };
  async function loadPad() {
    if (!pad.data) $('#padList').innerHTML = `<p class="pad-empty">${t('pad.loading')}</p>`;
    try {
      const r = await fetch('/api/launches', { cache: 'no-store' });
      if (!r.ok) throw 0;
      pad.data = await r.json();
    } catch { pad.data = pad.data || { launches: [] }; }
    renderPad();
    clearTimeout(pad.timer);
    pad.timer = setTimeout(() => { if (!$('[data-view="launches"]').hidden) loadPad(); }, 30000);
  }
  function usd(n) {
    if (!n) return '$0';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    if (n >= 1) return '$' + n.toFixed(2);
    return '$' + fmt(n, 8);
  }
  function pct(n) {
    const v = Number(n) || 0;
    return { txt: (v > 0 ? '+' : '') + v.toFixed(1) + '%', cls: v > 0.05 ? 'up' : v < -0.05 ? 'down' : '' };
  }
  function ago(ms) {
    const m = Math.floor((Date.now() - ms) / 60000);
    if (m < 1) return t('t.now');
    if (m < 60) return t('t.m', { n: m });
    const h = Math.floor(m / 60);
    if (h < 24) return t('t.h', { n: h });
    const d = Math.floor(h / 24);
    return d === 1 ? t('t.d1') : t('t.d', { n: d });
  }
  function tokenImg(l, cls) {
    if (l.image) return `<img class="${cls}" src="${l.image}" alt="" loading="lazy">`;
    const seed = parseInt(l.address.slice(2, 8), 16);
    return `<span class="${cls} gen">${window.Art.cardArt(seed)}</span>`;
  }
  function spark(bars) {
    const max = Math.max(...bars.map(b => b.v), 0);
    return `<span class="spark">${bars.map(b => {
      if (!b.v || !max) return '<i class="dot"></i>';
      const h = Math.max(18, Math.round(b.v / max * 100));
      return `<i class="bar${b.up ? '' : ' down'}" style="height:${h}%"></i>`;
    }).join('')}</span>`;
  }
  function renderPad() {
    if (!pad.data) return;
    const q = pad.q.trim().toLowerCase();
    let list = pad.data.launches.slice();
    const all = list.slice();
    if (q) list = list.filter(l => l.name.toLowerCase().includes(q) || l.symbol.toLowerCase().includes(q) || l.address.toLowerCase() === q);
    if (pad.soc) list = list.filter(hasSoc);
    const sorters = { mcap: (a, b) => b.mcapUsd - a.mcapUsd, vol: (a, b) => b.vol24Usd - a.vol24Usd, new: (a, b) => b.createdAt - a.createdAt, gain: (a, b) => b.change24 - a.change24 };
    list.sort(sorters[pad.sort]);

    // trending: most volume today, then market cap
    const trend = all.slice().sort((a, b) => (b.vol24Usd - a.vol24Usd) || (b.mcapUsd - a.mcapUsd)).slice(0, 4);
    $('#trend').innerHTML = trend.map((l, i) => {
      const c = pct(l.change24);
      return `<a class="trend-card" href="#/token/${l.address}">${tokenImg(l, 'trend-img')}
        <span class="trend-name"><span class="rank">${i + 1}</span> ${esc(l.name)}</span>
        <span class="trend-mc">${usd(l.mcapUsd)} <small class="${c.cls}">${c.txt}</small></span></a>`;
    }).join('');
    $('#trend').closest('.pad').querySelector('.pad-sub').hidden = !trend.length;

    const host = $('#padList');
    if (!all.length) { host.innerHTML = `<div class="pad-empty"><div class="empty-cube">${window.Art.cube()}</div><p>${t('pad.empty')}</p><a href="#/launch" class="btn btn-red">${t('hero.cta1')}</a></div>`; return; }
    if (!list.length) { host.innerHTML = `<p class="pad-empty">${t('pad.none')}</p>`; return; }
    if (pad.mode === 'grid') {
      host.innerHTML = `<div class="tk-grid">${list.map(tkCard).join('')}</div>`;
      return;
    }
    host.innerHTML = `<div class="ptable" role="table">
      <div class="prow phead" role="row"><span></span><span>${t('pad.token')}</span><span>${t('pad.pair')}</span><span>${t('pad.last24')}</span><span class="r">${pad.sort === 'vol' ? t('pad.vol24') : t('pad.mcap')}</span></div>
      ${list.map(l => {
        const c = pct(l.change24);
        return `<a class="prow" role="row" href="#/token/${l.address}">
          <span>${tokenImg(l, 'prow-img')}</span>
          <span class="ptok"><b>${esc(l.name)}</b> <small class="tick">${esc(l.symbol)}</small>${hasSoc(l) ? ` <i class="tk-soc">${t('tk.socials')}</i>` : ''}<br><small class="mono">⊶ ${short(l.address)} &nbsp;${ago(l.createdAt)}</small></span>
          <span class="ppair"><span class="bnb-dot"></span>BNB</span>
          <span>${spark(l.bars)}</span>
          <span class="r mono"><b>${usd(pad.sort === 'vol' ? l.vol24Usd : l.mcapUsd)}</b><br><small class="${c.cls}">${c.txt}</small></span>
        </a>`;
      }).join('')}</div>`;
  }
  function esc(x) { return String(x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  $$('#padTabs button').forEach(b => b.addEventListener('click', () => {
    pad.sort = b.dataset.sort;
    $$('#padTabs button').forEach(x => x.classList.toggle('on', x === b));
    renderPad();
  }));
  $$('#viewTog button').forEach(b => {
    b.classList.toggle('on', b.dataset.mode === pad.mode);
    b.addEventListener('click', () => {
      pad.mode = b.dataset.mode; store.set('padMode', pad.mode);
      $$('#viewTog button').forEach(x => x.classList.toggle('on', x === b));
      renderPad();
    });
  });
  $('#sideSearch').addEventListener('input', e => {
    pad.q = e.target.value;
    if ($('[data-view="launches"]').hidden) location.hash = '#/launches';
    renderPad();
  });

  /* ---------------- token cards, home discover, token page ---------------- */
  // Tiny prices read better with the zeros counted: 0.0₇81 instead of 0.000000081.
  function fmtP(n) {
    if (!n) return '0';
    if (n >= 1) return fmt(n, 4);
    const s = n.toFixed(20).replace(/0+$/, ''), m = s.match(/^0\.(0+)(\d{1,4})/);
    if (!m || m[1].length < 4) return fmt(n, 8);
    const sub = String(m[1].length).split('').map(d => '₀₁₂₃₄₅₆₇₈₉'[d]).join('');
    return `0.0${sub}${m[2]}`;
  }
  function bnbAmt(n) { return n >= 1000 ? fmt(n, 0) : n >= 1 ? fmt(n, 2) : fmt(n, 4); }
  function when(ms) {
    const d = new Date(ms), p = x => String(x).padStart(2, '0');
    return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }
  function hasSoc(l) { return !!(l.x || l.tg || l.web); }
  function tkCard(l) {
    const c = pct(l.change24);
    return `<a class="tk-card" href="#/token/${l.address}">
      <span class="tk-top">${tokenImg(l, 'tk-img')}<span class="tk-nm"><b>${esc(l.name)}</b><small>$${esc(l.symbol)}${l.pq ? ' <i class="tk-pqb" title="ML-DSA-65 + SLH-DSA">PQ</i>' : ''}</small></span><svg class="tk-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 16 16 8M9 8h7v7"/></svg></span>
      <span class="tk-meta"><span>${when(l.createdAt)}</span><span>${hasSoc(l) ? `<i class="tk-soc">${t('tk.socials')}</i>` : ''}${l.holders ? `${l.holders} ${t('tk.holdersS')}` : ''}</span></span>
      <span class="tk-stats">
        <span><small>${t('tk.mcap')}</small><b>${usd(l.mcapUsd)}</b></span>
        <span><small>${t('tk.vol')}</small><b>${usd(l.vol24Usd)}</b></span>
        <span class="r"><small>${t('tk.ch')}</small><b class="${c.cls}">${c.txt}</b></span>
      </span>
      <span class="tk-liq"><small>${t('tk.liq')}</small><small>${usd(l.liqUsd)}</small></span>
    </a>`;
  }

  // home: the newest tokens right under the hero
  const disc = { f: 'new', q: '', timer: 0 };
  async function loadDisc() {
    clearTimeout(disc.timer);
    try { const r = await fetch('/api/launches', { cache: 'no-store' }); if (r.ok) pad.data = await r.json(); } catch {}
    renderDisc();
    disc.timer = setTimeout(() => { if (!$('[data-view="home"]').hidden) loadDisc(); }, 30000);
  }
  function renderDisc() {
    const all = (pad.data && pad.data.launches) || [];
    const q = disc.q.trim().toLowerCase();
    let list = all.filter(l => !q || l.name.toLowerCase().includes(q) || l.symbol.toLowerCase().includes(q) || l.address.toLowerCase() === q);
    if (disc.f === 'cert') list = list.filter(l => l.pq);
    const by = { new: (a, b) => b.createdAt - a.createdAt, cert: (a, b) => b.createdAt - a.createdAt, hot: (a, b) => (b.vol24Usd - a.vol24Usd) || (b.mcapUsd - a.mcapUsd), gain: (a, b) => b.change24 - a.change24 };
    list.sort(by[disc.f] || by.new);
    $('#discN').textContent = list.length;
    const head = `<div class="mk-row mk-th"><span>${t('mk.token')}</span><span class="r">${t('mk.mcap')}</span><span class="r mk-hide">${t('mk.vol')}</span><span class="r">${t('mk.ch')}</span><span class="r mk-hide">${t('mk.tax')}</span><span class="r">${t('mk.pq')}</span></div>`;
    const row = l => { const c = pct(l.change24); return `<a class="mk-row" href="#/token/${l.address}">
      <span class="mk-tok">${tokenImg(l, 'mk-img')}<span><b>${esc(l.name)}</b><small>$${esc(l.symbol)} · ${when(l.createdAt)}</small></span></span>
      <span class="r mono">${usd(l.mcapUsd)}</span><span class="r mono mk-hide">${usd(l.vol24Usd)}</span><span class="r mono ${c.cls}">${c.txt}</span><span class="r mono mk-hide">0%</span>
      <span class="r">${l.pq ? `<i class="mk-pq ok">${t('mk.pqOk')} ›</i>` : `<i class="mk-pq">${t('mk.pqNo')}</i>`}</span></a>`; };
    const host = $('#discGrid');
    if (!all.length) host.innerHTML = head + `<div class="mk-empty"><p>${t('mk.empty')}</p><a href="#/launch" class="btn btn-red btn-sm">${t('hero.cta1')}</a></div>`;
    else if (!list.length) host.innerHTML = head + `<div class="mk-empty"><p>${t('pad.none')}</p></div>`;
    else host.innerHTML = head + list.slice(0, 10).map(row).join('');
    requestAnimationFrame(layoutSlides);
  }
  $$('#discTabs button').forEach(b => b.addEventListener('click', () => {
    disc.f = b.dataset.f; $$('#discTabs button').forEach(x => x.classList.toggle('on', x === b)); renderDisc();
  }));
  $('#discQ').addEventListener('input', e => { disc.q = e.target.value; renderDisc(); });

  $('#padSoc').addEventListener('change', e => { pad.soc = e.target.checked; renderPad(); });
  $('#padRef').addEventListener('click', e => { e.currentTarget.classList.add('spin'); loadPad().finally(() => setTimeout(() => $('#padRef').classList.remove('spin'), 400)); });

  /* ---------------- post-quantum signatures ---------------- */
  // The server signs each listed launch with ML-DSA-65 and SLH-DSA-SHA2-128s.
  // Here the browser checks both signatures and compares the signed record
  // with BNB Chain itself, so nobody has to trust the server's word for it.
  const ASSETV = ((document.currentScript && document.currentScript.src.match(/v=(\d+)/)) || [])[1] || '';
  let pqLib = null, pqPub = null;
  const pqLoad = () => pqLib || (pqLib = new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'assets/pq.js?v=' + ASSETV;
    s.onload = () => ok(window.HollowPQ); s.onerror = () => { pqLib = null; no(new Error('pq')); }; document.head.appendChild(s);
  }));
  const pqKey = async () => pqPub || (pqPub = await (await fetch('/api/pq', { cache: 'no-store' })).json());
  const unhex = h => Uint8Array.from(h.match(/../g) || [], x => parseInt(x, 16));
  const tohex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  const fpFmt = fp => fp.replace(/(.{4})(?=.)/g, '$1 ');
  const PQ_STEPS = ['key', 'msg', 'code', 'pair', 'supply', 'lp', 'mldsa', 'slh'];
  function pqCard(d) {
    if (!d.pq) return `<div class="card tk-pq"><div class="pq-h"><b>${t('pq.h')}</b><span class="pq-st">${t('pq.none')}</span></div></div>`;
    return `<div class="card tk-pq" id="pqBox">
      <div class="pq-h"><b>${t('pq.h')}</b><span class="pq-st" id="pqSt">${t('pq.wait')}</span></div>
      <div class="pq-alg"><span>ML-DSA-65 · FIPS 204</span><span>SLH-DSA-128s · FIPS 205</span></div>
      <ol class="pq-list">${PQ_STEPS.map(k => `<li data-k="${k}"><i></i><span><b>${t('pq.s.' + k)}</b><small>${t('pq.d.' + k)}</small></span></li>`).join('')}</ol>
      <div class="pq-foot"><button type="button" class="btn btn-ghost btn-sm" id="pqRun">${t('pq.again')}</button><button type="button" class="btn btn-ghost btn-sm" id="pqDl">${t('pq.dl')}</button></div>
      <p class="pq-note">${t('pq.note')}</p>
    </div>`;
  }
  let pqRun = 0;
  async function pqVerify(d) {
    const run = ++pqRun, s = d.pq;
    const set = (k, cls, txt) => { const li = $(`#pqBox li[data-k="${k}"]`); if (!li || run !== pqRun) return; li.className = cls; li.querySelector('small').textContent = txt == null ? t('pq.d.' + k) : txt; };
    PQ_STEPS.forEach(k => set(k, ''));
    const st = $('#pqSt'); st.className = 'pq-st'; st.textContent = t('pq.running');
    let bad = 0;
    const step = async (k, fn) => {
      set(k, 'run');
      let r; try { r = await fn(); } catch { r = null; }
      if (r === true) set(k, 'ok'); else if (typeof r === 'string') set(k, 'ok', r);
      else if (r && r.warn) set(k, 'warn', r.warn); else { set(k, 'bad', r === null ? t('pq.err') : undefined); bad++; }
    };
    let P, pub;
    try { [P, pub] = await Promise.all([pqLoad(), pqKey()]); } catch { st.textContent = t('pq.err'); st.className = 'pq-st bad'; return; }
    const f = Object.fromEntries(s.msg.split('\n').slice(1).map(x => { const i = x.indexOf(': '); return [x.slice(0, i), x.slice(i + 2)]; }));
    const mpk = unhex(pub.mldsa), spk = unhex(pub.slh), dg = unhex(s.digest), p = rpc();
    await step('key', () => { const fp = tohex(P.sha3_256(new Uint8Array([...mpk, ...spk]))).slice(0, 16); return fp === pub.fp && f.key === fp ? fpFmt(fp) : false; });
    await step('msg', () => tohex(P.sha3_256(new TextEncoder().encode(s.msg))) === s.digest && f.chain === '56' && f.token === d.address.toLowerCase());
    await step('code', async () => {
      let h = (await p.getCode(d.address)).toLowerCase().replace(/^0x/, '');
      for (const r of pub.immutables) h = h.slice(0, r.start * 2) + '0'.repeat(r.length * 2) + h.slice((r.start + r.length) * 2);
      return ethers.keccak256('0x' + h) === f.code && f.code === pub.codeHash;
    });
    await step('pair', async () => (await new ethers.Contract(await router().factory(), FACTORY_ABI, p).getPair(d.address, NETS.main.wbnb)).toLowerCase() === f.pair && f.pair === d.pair.toLowerCase());
    await step('supply', async () => (await erc20(d.address).totalSupply()).toString() === f.supply);
    await step('lp', async () => {
      const lp = new ethers.Contract(f.pair, ['function totalSupply() view returns (uint256)', 'function balanceOf(address) view returns (uint256)'], p);
      const [tot, dead, zero] = await Promise.all([lp.totalSupply(), lp.balanceOf('0x000000000000000000000000000000000000dEaD'), lp.balanceOf(ethers.ZeroAddress)]);
      const v = tot > 0n ? Number((dead + zero) * 10000n / tot) / 100 : 0, txt = v.toFixed(v % 1 ? 2 : 0) + '%';
      return v >= 99 ? txt : { warn: txt };
    });
    await step('mldsa', () => P.ml_dsa65.verify(unhex(s.mldsa), dg, mpk) && `${fmt(s.mldsa.length / 2, 0)} B`);
    await step('slh', () => P.slh_dsa_sha2_128s.verify(unhex(s.slh), dg, spk) && `${fmt(s.slh.length / 2, 0)} B`);
    if (run !== pqRun) return;
    st.className = 'pq-st ' + (bad ? 'bad' : 'ok'); st.textContent = t(bad ? 'pq.fail' : 'pq.pass');
  }
  async function pqProof(d) {
    let pub = null; try { pub = await pqKey(); } catch {}
    const blob = new Blob([JSON.stringify({ token: d.address, attestation: d.pq, publicKeys: pub && { fp: pub.fp, mldsa65: pub.mldsa, slhDsaSha2_128s: pub.slh } }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `hollow-pq-${d.symbol}-${d.address.slice(2, 8)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  /* ---------------- quantum vault ---------------- */
  const W = window.QubitWOTS, VA = window.QUBIT_VAULT;
  const vt = { list: store.get('vaults', []), tok: {}, bal: {}, busy: false, open: null };
  const vtSave = () => store.set('vaults', vt.list);
  const vtCur = () => vt.list[0] || null;
  const vtC = (r) => new ethers.Contract(vtCur().address, VA.abi, r || rpc());
  function vtBackup(v) {
    const b = new Blob([JSON.stringify({ type: 'qubitpad-vault', version: 1, chainId: 56, address: v.address, seed: v.seed, salt: v.salt, keyIndex: v.n, tokens: v.tokens || [], note: 'The seed opens this vault. Keep this file offline. QuantaPad cannot recover it.' }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `quantapad-vault-${v.address.slice(2, 8)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function vtStatus(msg, err) { const el = $('#vtNote'); if (el) { el.innerHTML = msg || ''; el.classList.toggle('err', !!err); } }
  const vtTx = h => `<a href="${net().explorer}/tx/${h}" target="_blank" rel="noopener">${short(h)}</a>`;
  async function vtBalances() {
    const v = vtCur(); if (!v || v.deploying) return;
    try {
      vt.bal.bnb = await rpc().getBalance(v.address);
      for (const a of v.tokens || []) {
        const tk = vt.tok[a] || (vt.tok[a] = await resolveToken(a)); if (!tk) continue;
        vt.bal[a] = await erc20(a).balanceOf(v.address);
      }
      const n = Number(await vtC().nonce()); if (n > v.n) { v.n = n; vtSave(); }
    } catch {}
    vtPaint();
  }
  function vtRows() {
    const v = vtCur(); const row = (sym, amt, dec, ico = '') => `<div class="vt-row"><span>${ico}${esc(sym)}</span><b class="mono">${amt == null ? '—' : fmt(ethers.formatUnits(amt, dec), 6)}</b></div>`;
    return row('BNB', vt.bal.bnb, 18, '<img class="vt-bnb" src="assets/bnb.png" alt="">') + (v.tokens || []).map(a => { const tk = vt.tok[a]; return tk ? row(tk.symbol, vt.bal[a], tk.decimals) : ''; }).join('') + (v.tokens?.length ? '' : `<p class="vt-dim">${t('vt.noTok')}</p>`);
  }
  function vtPaint() { const el = $('#vtBal'); if (el) el.innerHTML = vtRows(); const k = $('#vtKey'); if (k && vtCur()) k.textContent = t('vt.keyN', { n: vtCur().n }); }
  function vtAssets() { const v = vtCur(); return `<option value="">BNB</option>` + (v.tokens || []).map(a => vt.tok[a] ? `<option value="${a}">${esc(vt.tok[a].symbol)}</option>` : '').join(''); }
  function renderVault() {
    const el = $('#vtMain'); if (!el) return;
    const k = curKey(), v = vtCur();
    if (!v) {
      el.innerHTML = `<div class="vt-empty"><b>${t('vt.emptyH')}</b><p>${k ? t('vt.emptyP') : t('vt.needKey')}</p>
        <div class="vt-acts">${k ? `<button type="button" class="btn btn-red" id="vtCreate">${t('vt.create')}</button>` : `<a class="btn btn-red" href="#/swap">${t('vt.goSwap')}</a>`}
        <label class="btn btn-ghost vt-file"><input type="file" id="vtFile" accept=".json,application/json" hidden>${t('vt.import')}</label></div><p class="vt-note" id="vtNote"></p></div>`;
      $('#vtCreate')?.addEventListener('click', vtCreate); $('#vtFile').addEventListener('change', vtImport); return;
    }
    const pend = v.pending;
    el.innerHTML = `<div class="vt-head"><div><small>${t('vt.addr')}</small><div class="pk-addr"><code id="vtAddr">${v.address}</code><button type="button" class="pk-ghost" id="vtCopy">${t('vt.copy')}</button><a class="pk-ghost" href="${net().explorer}/address/${v.address}" target="_blank" rel="noopener">${t('vt.explorer')}</a></div></div>
        <div class="vt-k"><small>${t('vt.key')}</small><b class="mono" id="vtKey">${t('vt.keyN', { n: v.n })}</b></div></div>
      <div class="vt-sec"><small>${t('vt.bal')}</small><div id="vtBal">${vtRows()}</div>
        <form class="vt-add" id="vtAdd"><input class="mono" id="vtTokIn" placeholder="${t('vt.addTok')}" autocomplete="off" spellcheck="false"><button class="mini">${t('vt.add')}</button></form></div>
      ${pend ? `<div class="vt-pend"><p>${t('vt.pending', { n: pend.n })}</p><div class="vt-acts"><button type="button" class="mini" id="vtResend">${t('vt.resend')}</button></div></div>` : ''}
      <div class="vt-tabs"><button type="button" data-vt="dep" class="${vt.open === 'dep' ? 'on' : ''}">${t('vt.deposit')}</button><button type="button" data-vt="wd" class="${vt.open !== 'dep' ? 'on' : ''}">${t('vt.withdraw')}</button></div>
      <div class="vt-box" id="vtDep" ${vt.open === 'dep' ? '' : 'hidden'}>
        <p class="vt-dim">${k ? t('vt.depP', { addr: short(k.address) }) : t('vt.needKey')}</p>
        <div class="vt-grid"><label><small>${t('vt.asset')}</small><select id="vtDepA">${vtAssets()}</select></label><label><small>${t('vt.amount')}</small><span class="vt-amt"><input id="vtDepN" inputmode="decimal" placeholder="0.0"><button type="button" class="mini" id="vtDepMax">${t('vt.max')}</button></span></label></div>
        <button type="button" class="btn btn-red vt-go" id="vtDepGo" ${k ? '' : 'disabled'}>${t('vt.depGo')}</button></div>
      <div class="vt-box" id="vtWd" ${vt.open === 'dep' ? 'hidden' : ''}>
        <div class="vt-grid"><label><small>${t('vt.asset')}</small><select id="vtWdA">${vtAssets()}</select></label><label><small>${t('vt.amount')}</small><span class="vt-amt"><input id="vtWdN" inputmode="decimal" placeholder="0.0"><button type="button" class="mini" id="vtWdMax">${t('vt.max')}</button></span></label></div>
        <label class="vt-full"><small>${t('vt.to')}</small><input class="mono" id="vtWdTo" placeholder="0x…" value="${k ? k.address : ''}" autocomplete="off" spellcheck="false"></label>
        <button type="button" class="btn btn-red vt-go" id="vtWdGo" ${k && !pend ? '' : 'disabled'}>${t('vt.wdGo')}</button></div>
      <p class="vt-note" id="vtNote"></p>
      <div class="vt-links"><button type="button" id="vtDl">${t('vt.backup')}</button><button type="button" class="pk-danger" id="vtForget">${t('vt.forget')}</button></div>`;
    $('#vtCopy').onclick = () => { navigator.clipboard?.writeText(v.address); toast(t('vt.copied')); };
    $$('[data-vt]').forEach(b => b.onclick = () => { vt.open = b.dataset.vt; renderVault(); });
    $('#vtAdd').onsubmit = async e => { e.preventDefault(); const a = addrOk($('#vtTokIn').value); if (!a) return toast(t('vt.badTo'), true); const tk = await resolveToken(a); if (!tk) return toast(t('vt.badTo'), true); vt.tok[a] = tk; v.tokens = [...new Set([...(v.tokens || []), a])]; vtSave(); renderVault(); vtBalances(); };
    $('#vtDepMax').onclick = async () => { const a = $('#vtDepA').value; if (!a) { const b = await rpc().getBalance(k.address); const x = b - ethers.parseEther('0.0005'); $('#vtDepN').value = x > 0n ? ethers.formatEther(x) : '0'; } else $('#vtDepN').value = ethers.formatUnits(await erc20(a).balanceOf(k.address), vt.tok[a].decimals); };
    $('#vtWdMax').onclick = () => { const a = $('#vtWdA').value; $('#vtWdN').value = a ? ethers.formatUnits(vt.bal[a] || 0n, vt.tok[a].decimals) : ethers.formatEther(vt.bal.bnb || 0n); };
    $('#vtDepGo').onclick = vtDeposit; $('#vtWdGo').onclick = () => vtWithdraw(); $('#vtResend')?.addEventListener('click', () => vtWithdraw(true));
    $('#vtDl').onclick = () => vtBackup(v);
    $('#vtForget').onclick = () => { if (!confirm(t('vt.forgetQ'))) return; vt.list.shift(); vtSave(); renderVault(); };
    vtBalances();
  }
  async function vtCreate() {
    if (vt.busy) return; const s = keySigner(); if (!s) return;
    vt.busy = true; const btn = $('#vtCreate'); btn.disabled = true; vtStatus(t('vt.creating'));
    try {
      const seed = ethers.hexlify(ethers.randomBytes(32)), salt = ethers.hexlify(ethers.randomBytes(32));
      const pk0 = W.publicKey(seed, salt, 0);
      const nonce = await rpc().getTransactionCount(s.address, 'pending');
      const address = ethers.getCreateAddress({ from: s.address, nonce });
      vt.list.unshift({ address, seed, salt, n: 0, tokens: [], deploying: true }); vtSave();   // saved before sending, so the seed is never lost
      const c = await new ethers.ContractFactory(VA.abi, VA.bytecode, s).deploy(salt, pk0, { nonce });
      await c.deploymentTransaction().wait();
      if ((await c.pk()) !== pk0) throw new Error('deploy check failed');
      delete vt.list[0].deploying; vtSave(); renderVault(); vtStatus(t('vt.created') + ' ' + vtTx(c.deploymentTransaction().hash)); vtBackup(vtCur());
    } catch (e) {
      const v = vtCur(); if (v && v.deploying && !(await rpc().getCode(v.address).catch(() => '0x')).slice(2)) { vt.list.shift(); vtSave(); }
      renderVault(); vtStatus(errMsg(e), true);
    } finally { vt.busy = false; }
  }
  async function vtImport(e) {
    const f = e.target.files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text()); const address = addrOk(j.address);
      if (j.type !== 'qubitpad-vault' || !address || !/^0x[0-9a-f]{64}$/i.test(j.seed) || !/^0x[0-9a-f]{64}$/i.test(j.salt)) throw 0;
      const c = new ethers.Contract(address, VA.abi, rpc()); const [n, pk, salt] = await Promise.all([c.nonce(), c.pk(), c.salt()]);
      if (salt.toLowerCase() !== j.salt.toLowerCase() || W.publicKey(j.seed, j.salt, Number(n)) !== pk) { toast(t('vt.mismatch'), true); return; }
      vt.list = vt.list.filter(x => x.address !== address); vt.list.unshift({ address, seed: j.seed, salt: j.salt, n: Number(n), tokens: (j.tokens || []).map(addrOk).filter(Boolean) }); vtSave(); renderVault();
    } catch { toast(t('vt.importBad'), true); }
  }
  async function vtDeposit() {
    if (vt.busy) return; const s = keySigner(), v = vtCur(); const a = $('#vtDepA').value, raw = $('#vtDepN').value.trim();
    let amt; try { amt = ethers.parseUnits(raw, a ? vt.tok[a].decimals : 18); } catch { amt = 0n; } if (amt <= 0n) return toast(t('vt.badAmt'), true);
    vt.busy = true; $('#vtDepGo').disabled = true; vtStatus(t('vt.sending'));
    try {
      const tx = a ? await erc20(a, s).transfer(v.address, amt) : await s.sendTransaction({ to: v.address, value: amt });
      vtStatus(t('vt.sending') + ' ' + vtTx(tx.hash)); await tx.wait(); vtStatus(t('vt.done') + ' ' + vtTx(tx.hash)); $('#vtDepN').value = ''; vtBalances(); refreshBalances?.();
    } catch (e) { vtStatus(errMsg(e), true); } finally { vt.busy = false; const b = $('#vtDepGo'); if (b) b.disabled = false; }
  }
  async function vtWithdraw(resend) {
    if (vt.busy) return; const s = keySigner(), v = vtCur(); if (!s || !v) return;
    let p = v.pending;
    if (!resend) {
      const a = $('#vtWdA').value || ethers.ZeroAddress, to = addrOk($('#vtWdTo').value), raw = $('#vtWdN').value.trim();
      if (!to) return toast(t('vt.badTo'), true);
      let amt; try { amt = ethers.parseUnits(raw, a !== ethers.ZeroAddress ? vt.tok[a].decimals : 18); } catch { amt = 0n; } if (amt <= 0n) return toast(t('vt.badAmt'), true);
      p = { asset: a, to, amount: amt.toString() };
    }
    vt.busy = true; ['#vtWdGo', '#vtResend'].forEach(x => { const b = $(x); if (b) b.disabled = true; });
    try {
      const c = vtC(s), [n0, pk] = await Promise.all([vtC().nonce(), vtC().pk()]), n = Number(n0);
      if (v.pending && v.pending.n < n) { delete v.pending; vtSave(); if (resend) { v.n = n; vtSave(); renderVault(); vtStatus(t('vt.done')); return; } }
      if (W.publicKey(v.seed, v.salt, n) !== pk) throw new Error(t('vt.mismatch'));
      if (!p.sig) {
        if (v.pending && v.pending.n === n) throw new Error(t('vt.pending', { n }));
        vtStatus(t('vt.signing', { n })); await new Promise(r => setTimeout(r, 30));
        const nextPk = W.publicKey(v.seed, v.salt, n + 1);
        const m = W.digest(56, v.address, n, p.asset, p.to, BigInt(p.amount), nextPk);
        if (m !== await vtC().digest(p.asset, p.to, BigInt(p.amount), nextPk)) throw new Error('digest check failed');
        p = { ...p, n, nextPk, sig: W.sign(v.seed, v.salt, n, m) };
        v.pending = p; vtSave();   // stored before it leaves the browser: this key may sign nothing else
      }
      const gas = await c.withdraw.estimateGas(p.asset, p.to, BigInt(p.amount), p.nextPk, p.sig);
      const tx = await c.withdraw(p.asset, p.to, BigInt(p.amount), p.nextPk, p.sig, { gasLimit: gas * 13n / 10n });
      vtStatus(t('vt.sending') + ' ' + vtTx(tx.hash));
      const r = await tx.wait(); const ev = r.logs.map(l => { try { return c.interface.parseLog(l); } catch { return null; } }).find(x => x && x.name === 'Withdraw');
      delete v.pending; v.n = n + 1; vtSave(); renderVault();
      vtStatus((ev && ev.args.sent ? t('vt.done') : t('vt.notSent')) + ' ' + vtTx(tx.hash), !(ev && ev.args.sent));
    } catch (e) {
      const low = /insufficient funds/i.test(e?.message || '') || e?.code === 'INSUFFICIENT_FUNDS';
      if (v.pending && !$('#vtResend')) renderVault();
      vtStatus(low ? t('vt.gasLow') : errMsg(e), true);
    } finally { vt.busy = false; ['#vtWdGo', '#vtResend'].forEach(x => { const b = $(x); if (b) b.disabled = !!(x === '#vtWdGo' && vtCur()?.pending); }); }
  }
  setInterval(() => { if (!$('[data-view="vault"]').hidden && !vt.busy) vtBalances(); }, 20000);

  /* ---------------- docs ---------------- */
  function renderDocs() {
    const D = window.DOCS && (window.DOCS[lang] || window.DOCS.en); if (!D || !$('#dcBody')) return;
    $('#dcKick').textContent = D.kicker; $('#dcH').textContent = D.h; $('#dcSub').textContent = D.sub; $('#dcC1').textContent = D.cta1; $('#dcC2').textContent = D.cta2;
    const groups = [...new Set(D.sections.map(s => s.g))];
    $('#dcToc').innerHTML = `<small class="dc-th">${D.toc}</small>` + groups.map(g => `<div class="dc-tg"><small>${D.groups[g]}</small>${D.sections.filter(s => s.g === g).map(s => `<a href="#/docs?${s.id}" data-dc="${s.id}">${s.t}</a>`).join('')}</div>`).join('');
    $('#dcBody').innerHTML = D.sections.map((s, n) => `<section class="dc-sec" id="dc-${s.id}"><h2><span class="mono">${String(n + 1).padStart(2, '0')}</span>${s.t}</h2>${s.h}</section>`).join('');
    $$('#dcToc a').forEach(x => x.addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', '#/docs?' + x.dataset.dc); document.getElementById('dc-' + x.dataset.dc)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
    dcSpy();
  }
  let dcObs = null;
  function dcSpy() {
    dcObs?.disconnect(); if (!('IntersectionObserver' in window)) return;
    dcObs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) $$('#dcToc a').forEach(a => a.classList.toggle('on', 'dc-' + a.dataset.dc === e.target.id)); }), { rootMargin: '-15% 0px -75% 0px' });
    $$('.dc-sec').forEach(s => dcObs.observe(s));
  }
  function renderPre() {
    const el = $('#pqPre'); if (!el) return;
    el.innerHTML = PQ_STEPS.map(k => `<li><i></i><span><b>${t('pq.s.' + k)}</b><small>${t('pq.d.' + k)}</small></span><em>${t('pq.pending')}</em></li>`).join('');
  }
  async function loadVerify() {
    renderPre();
    pqKey().then(pub => {
      $('#pqFp').textContent = fpFmt(pub.fp);
      $('#pqPubDl').onclick = () => { const b = new Blob([JSON.stringify({ fp: pub.fp, mldsa65: pub.mldsa, slhDsaSha2_128s: pub.slh, since: pub.since }, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'hollow-pq-public-keys.json'; a.click(); };
    }).catch(() => {});
    try { const r = await fetch('/api/launches', { cache: 'no-store' }); if (r.ok) pad.data = await r.json(); } catch {}
    const list = ((pad.data && pad.data.launches) || []).filter(l => l.pq).slice(0, 6);
    $('#pqRecent').innerHTML = list.length ? list.map(l => tkCard(l).replace(`href="#/token/${l.address}"`, `href="#/token/${l.address}?pq"`)).join('') : `<p class="tk-empty">${t('pq.empty')}</p>`;
  }
  $('#heroVerify')?.addEventListener('submit', e => {
    e.preventDefault();
    const a = addrOk($('#heroVQ').value.trim());
    if (!a) { toast(t('pq.bad'), true); return; }
    location.hash = '#/token/' + a + '?pq';
  });
  $('#pqForm').addEventListener('submit', e => {
    e.preventDefault();
    const a = addrOk($('#pqQ').value.trim());
    if (!a) { toast(t('pq.bad'), true); return; }
    location.hash = '#/token/' + a + '?pq';
  });

  // token page
  const tk = { addr: null, data: null, iv: '5m', mode: 'price', tab: 'trades', timer: 0, hover: -1 };
  const IVS = { '1m': 1, '5m': 5, '15m': 15, '1h': 60, '4h': 240, '1d': 1440 };
  async function loadToken(addr, quiet) {
    clearTimeout(tk.timer);
    if (tk.addr !== addr) { tk.addr = addr; tk.data = null; tk.hover = -1; $('#tkBody').innerHTML = `<p class="pad-empty">${t('pad.loading')}</p>`; }
    try {
      const r = await fetch('/api/token/' + addr, { cache: 'no-store' });
      if (r.status === 404) { $('#tkBody').innerHTML = `<div class="tk-empty"><p>${t('tk.notListed')}</p><a class="btn btn-ghost" href="#/swap?out=${addr}">${t('tk.trade')}</a></div>`; return; }
      if (!r.ok) throw 0;
      tk.data = await r.json();
      renderToken(quiet);
    } catch { if (!tk.data) $('#tkBody').innerHTML = `<p class="pad-empty">${t('tk.fail')}</p>`; }
    tk.timer = setTimeout(() => { if (!$('[data-view="token"]').hidden && tk.addr === addr) loadToken(addr, true); }, 15000);
  }
  function candles() {
    const d = tk.data, step = IVS[tk.iv], mul = tk.mode === 'mcap' ? Number(d.supply) || 1 : 1;
    const out = [];
    for (const [m, o, h, l, c, v] of d.mins) {
      const k = Math.floor(m / step) * step, last = out[out.length - 1];
      if (last && last.k === k) { last.h = Math.max(last.h, h * mul); last.l = Math.min(last.l, l * mul); last.c = c * mul; last.v += v; }
      else out.push({ k, o: o * mul, h: h * mul, l: l * mul, c: c * mul, v });
    }
    // each candle opens where the last one closed, like an exchange chart
    for (let i = 1; i < out.length; i++) { out[i].o = out[i - 1].c; out[i].h = Math.max(out[i].h, out[i].o); out[i].l = Math.min(out[i].l, out[i].o); }
    return out.slice(-90);
  }
  function drawChart() {
    const cv = $('#tkChart'); if (!cv || !tk.data) return;
    const box = cv.parentElement, W = box.clientWidth, H = 300, dpr = devicePixelRatio || 1;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
    const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
    const cs = candles(), info = $('#tkOhlc');
    const css = getComputedStyle(document.body), mut = '#6f6f78', line = 'rgba(255,255,255,.07)', up = '#34c759', dn = '#ff4d4d';
    if (!cs.length) { g.fillStyle = mut; g.font = '13px ' + css.fontFamily; g.textAlign = 'center'; g.fillText(t('tk.noTrades'), W / 2, H / 2); info.textContent = ''; return; }
    const R = 74, B = 22, cw = W - R, ch = H - B - 8;
    let hi = Math.max(...cs.map(c => c.h)), lo = Math.min(...cs.map(c => c.l));
    if (hi === lo) { hi *= 1.05; lo *= 0.95; }
    const pad_ = (hi - lo) * 0.08; hi += pad_; lo = Math.max(0, lo - pad_);
    const y = v => 8 + (hi - v) / (hi - lo) * ch;
    g.font = '11px ui-monospace,SFMono-Regular,Menlo,monospace'; g.textBaseline = 'middle'; g.textAlign = 'left';
    for (let i = 0; i <= 4; i++) {
      const v = lo + (hi - lo) * i / 4, yy = y(v);
      g.strokeStyle = line; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(0, yy); g.lineTo(cw, yy); g.stroke(); g.setLineDash([]);
      g.fillStyle = mut; g.fillText(fmtP(v), cw + 8, yy);
    }
    const slot = cw / Math.max(cs.length, 30), bw = Math.max(1, Math.min(14, slot * 0.66));
    const x0 = cw - slot * cs.length;
    cs.forEach((c, i) => {
      const x = x0 + slot * i + slot / 2, col = c.c >= c.o ? up : dn;
      g.strokeStyle = col; g.fillStyle = col;
      g.beginPath(); g.moveTo(Math.round(x) + .5, y(c.h)); g.lineTo(Math.round(x) + .5, y(c.l)); g.stroke();
      const top = y(Math.max(c.o, c.c)), hgt = Math.max(1, Math.abs(y(c.o) - y(c.c)));
      g.fillRect(Math.round(x - bw / 2), top, Math.round(bw), hgt);
    });
    g.fillStyle = mut; g.textAlign = 'center';
    const lab = Math.max(1, Math.ceil(cs.length / 5));
    cs.forEach((c, i) => { if ((cs.length - 1 - i) % lab) return; const d = new Date(c.k * 60000), p = n => String(n).padStart(2, '0'); g.fillText(IVS[tk.iv] >= 1440 ? `${p(d.getMonth() + 1)}-${p(d.getDate())}` : `${p(d.getHours())}:${p(d.getMinutes())}`, x0 + slot * i + slot / 2, H - 10); });
    const hv = tk.hover >= 0 && tk.hover < cs.length ? tk.hover : cs.length - 1, c = cs[hv];
    if (tk.hover >= 0) { const x = x0 + slot * hv + slot / 2; g.strokeStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, H - B); g.stroke(); }
    info.innerHTML = `O <b>${fmtP(c.o)}</b> H <b>${fmtP(c.h)}</b> L <b>${fmtP(c.l)}</b> C <b class="${c.c >= c.o ? 'up' : 'down'}">${fmtP(c.c)}</b> · ${t('tk.volS')} <b>${bnbAmt(c.v)} BNB</b>`;
    cv.onmousemove = e => { const r = cv.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - x0) / slot); if (i !== tk.hover) { tk.hover = i; drawChart(); } };
    cv.onmouseleave = () => { tk.hover = -1; drawChart(); };
  }
  function renderTabs() {
    const d = tk.data, host = $('#tkTab'), N = NETS.main;
    $$('#tkTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tk.tab));
    if (tk.tab === 'trades') {
      if (!d.trades.length) { host.innerHTML = `<p class="tk-none">${t('tk.noTrades')}</p>`; return; }
      host.innerHTML = `<div class="tk-rows">${d.trades.map(x => `<a class="tk-row" href="${N.explorer}/tx/${x.tx}" target="_blank" rel="noopener">
        <span class="mono dim">${when(x.ts)}</span><span class="${x.buy ? 'up' : 'down'}">${x.buy ? t('tk.buy') : t('tk.sell')}</span>
        <span class="mono">${fmt(x.tok, 0)}</span><span class="mono">${bnbAmt(x.bnb)} BNB</span><span class="mono dim r">${short(x.tx)} ↗</span></a>`).join('')}</div>`;
    } else {
      const hl = d.holderList;
      if (!hl.top.length) { host.innerHTML = `<p class="tk-none">${t(d.filled ? 'tk.noHolders' : 'tk.counting')}</p>`; return; }
      host.innerHTML = `<div class="tk-rows">${hl.top.map((h, i) => `<a class="tk-row hold" href="${N.explorer}/address/${h.a}" target="_blank" rel="noopener">
        <span class="mono dim">${i + 1}</span><span class="mono">${short(h.a)}${h.tag ? ` <i class="tk-tag">${t('tk.tag.' + h.tag)}</i>` : ''}</span>
        <span class="tk-bar"><i style="width:${Math.min(100, h.pct).toFixed(2)}%"></i></span><span class="mono r">${h.pct.toFixed(2)}%</span></a>`).join('')}</div>`;
    }
  }
  function renderToken(quiet) {
    const d = tk.data, c = pct(d.change24), N = NETS.main;
    if (quiet && $('#tkChart')) {
      $('#tkPrice').innerHTML = `${fmtP(d.priceBnb)} <small>BNB</small>`; $('#tkUsd').textContent = d.priceUsd ? '$' + fmtP(d.priceUsd) : '';
      $('#tkStats').innerHTML = statsHtml(d, c); drawChart(); renderTabs(); return;
    }
    const soc = [d.x && ['X', d.x], d.tg && ['Telegram', d.tg], d.web && [t('tk.web'), d.web]].filter(Boolean);
    $('#tkBody').innerHTML = `
      <div class="tk-hero">
        ${tokenImg(d, 'tk-big')}
        <div class="tk-id">
          <h1>${esc(d.name)} <small>$${esc(d.symbol)}</small></h1>
          <div class="tk-sub"><button type="button" class="tk-ca" id="tkCopy" title="${d.address}"><span class="mono">${short(d.address)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 15V6a1 1 0 0 1 1-1h9"/></svg></button>
          <span class="tk-pill">PancakeSwap V2</span><span class="tk-pill">${t('tk.tax0')}</span>
          ${soc.map(([n, u]) => `<a class="tk-pill link" href="${esc(u)}" target="_blank" rel="noopener nofollow">${n} ↗</a>`).join('')}</div>
        </div>
        <button type="button" class="tk-share" id="tkShare"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.9 7.6-3.8M8.2 13.1l7.6 3.8"/></svg><span>${t('tk.share')}</span></button>
      </div>
      ${d.desc ? `<p class="tk-desc">${esc(d.desc)}</p>` : ''}
      <div class="tk-layout">
        <div class="tk-main card">
          <div class="tk-price"><div><small>${t('tk.price')}</small><b id="tkPrice">${fmtP(d.priceBnb)} <small>BNB</small></b><span class="dim" id="tkUsd">${d.priceUsd ? '$' + fmtP(d.priceUsd) : ''}</span></div></div>
          <div class="tk-stats" id="tkStats">${statsHtml(d, c)}</div>
          <div class="tk-cbar">
            <div class="tk-ivs" id="tkIvs">${Object.keys(IVS).map(k => `<button type="button" data-iv="${k}" class="${k === tk.iv ? 'on' : ''}">${k}</button>`).join('')}</div>
            <div class="tk-ivs" id="tkMode"><button type="button" data-m="price" class="${tk.mode === 'price' ? 'on' : ''}">${t('tk.price')}</button><button type="button" data-m="mcap" class="${tk.mode === 'mcap' ? 'on' : ''}">${t('tk.mcapS')}</button></div>
          </div>
          <div class="tk-ohlc mono" id="tkOhlc"></div>
          <div class="tk-chart"><canvas id="tkChart"></canvas></div>
          <div class="tabs tk-tabs" id="tkTabs"><button type="button" data-t="trades">${t('tk.trades')}</button><button type="button" data-t="holders">${t('tk.holders')} · ${d.holders}</button></div>
          <div id="tkTab"></div>
        </div>
        <aside class="tk-side">
          <div class="card tk-trade">
            <h3>${t('tk.tradeH')}</h3>
            <p class="dim">${t('tk.tradeP')}</p>
            <a class="btn btn-red btn-block" href="#/swap?out=${d.address}">${t('tk.trade')}</a>
            <div class="tk-ext">
              <a href="https://gmgn.ai/bsc/token/${d.address}" target="_blank" rel="noopener">GMGN ↗</a>
              <a href="https://dexscreener.com/bsc/${d.address}" target="_blank" rel="noopener">DexScreener ↗</a>
              <a href="${N.explorer}/token/${d.address}" target="_blank" rel="noopener">BscScan ↗</a>
            </div>
          </div>
          <div class="card tk-facts">
            <div><span>${t('tk.f.tax')}</span><b>0% / 0%</b></div>
            <div><span>${t('tk.f.owner')}</span><b>${t('tk.f.none')}</b></div>
            <div><span>${t('tk.f.mint')}</span><b>${t('tk.f.off')}</b></div>
            <div><span>${t('tk.f.lp')}</span><b>${d.lpBurned == null ? '—' : d.lpBurned.toFixed(d.lpBurned % 1 ? 2 : 0) + '%'}</b></div>
            <div><span>${t('tk.f.supply')}</span><b>${fmt(Number(d.supply), 0)}</b></div>
            <div><span>${t('tk.f.pool')}</span><a class="mono" href="${N.explorer}/address/${d.pair}" target="_blank" rel="noopener">${short(d.pair)} ↗</a></div>
            <div><span>${t('tk.f.made')}</span><b>${when(d.createdAt)}</b></div>
            <div><span>${t('tk.f.dep')}</span><b>${t('tk.f.key')}</b></div>
          </div>
          ${pqCard(d)}
        </aside>
      </div>`;
    $('#tkCopy').addEventListener('click', () => { navigator.clipboard?.writeText(d.address); toast(t('tk.copied')); });
    $('#tkShare').addEventListener('click', async () => {
      const url = location.origin + '/#/token/' + d.address;
      if (navigator.share) { try { await navigator.share({ title: `${d.name} ($${d.symbol})`, url }); return; } catch {} }
      navigator.clipboard?.writeText(url); toast(t('tk.linkCopied'));
    });
    $$('#tkIvs button').forEach(b => b.addEventListener('click', () => { tk.iv = b.dataset.iv; tk.hover = -1; $$('#tkIvs button').forEach(x => x.classList.toggle('on', x === b)); drawChart(); }));
    $$('#tkMode button').forEach(b => b.addEventListener('click', () => { tk.mode = b.dataset.m; $$('#tkMode button').forEach(x => x.classList.toggle('on', x === b)); drawChart(); }));
    $$('#tkTabs button').forEach(b => b.addEventListener('click', () => { tk.tab = b.dataset.t; renderTabs(); }));
    drawChart(); renderTabs();
    if (d.pq) {
      $('#pqRun').addEventListener('click', () => pqVerify(d));
      $('#pqDl').addEventListener('click', () => pqProof(d));
      pqVerify(d);
      if (/[?&]pq\b/.test(location.hash)) setTimeout(() => $('#pqBox')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
    }
  }
  function statsHtml(d, c) {
    return `<span><small>${t('tk.mcap')}</small><b>${usd(d.mcapUsd)}</b></span><span><small>${t('tk.liq')}</small><b>${usd(d.liqUsd)}</b></span>
      <span><small>${t('tk.vol')}</small><b>${usd(d.vol24Usd)}</b></span><span><small>${t('tk.ch')}</small><b class="${c.cls}">${c.txt}</b></span>
      <span><small>${t('tk.holders')}</small><b>${d.holders}</b></span><span><small>${t('tk.trades24')}</small><b>${d.trades24}</b></span>`;
  }
  addEventListener('resize', () => { if (!$('[data-view="token"]').hidden) drawChart(); });

  // X account shown in the header. Set the handle here (without @).
  const X_HANDLE = '';
  if (X_HANDLE) $$('.top-x').forEach(a => { a.href = 'https://x.com/' + X_HANDLE; const h = a.querySelector('span'); if (h) h.textContent = '@' + X_HANDLE; });
  // Header search sends you to the launchpad filtered; Cmd+K / Ctrl+K focuses whichever search is on screen.
  $$('.kbd-hint').forEach(k => { k.textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'; });
  function searchTo(q) {
    pad.q = q; $('#sideSearch').value = q;
    if ($('[data-view="launches"]').hidden) location.hash = '#/launches'; else renderPad();
    setTimeout(() => { const el = $('#sideSearch'); el.focus(); el.setSelectionRange(q.length, q.length); }, 60);
  }
  $('#topSearch').addEventListener('keydown', e => { if (e.key === 'Enter') { searchTo(e.target.value); e.target.value = ''; } });
  $('#topSearch').addEventListener('input', e => { if (e.target.value.length >= 2) { searchTo(e.target.value); e.target.value = ''; } });
  addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      (document.body.classList.contains('app-mode') ? $('#sideSearch') : $('#topSearch')).focus();
    }
  });

  /* ---------------- home: slides and reveals ---------------- */
  // Each home section is a sticky "slide": the next one scrolls up over it while
  // the covered one sinks back a little. A slide taller than the screen sticks
  // only once its bottom reaches the bottom of the screen.
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function layoutSlides() {
    const vh = innerHeight;
    $$('.slide').forEach((el, i) => {
      el.style.zIndex = i + 1;
      el.style.top = Math.min(0, vh - el.offsetHeight) + 'px';
    });
    onScrollSlides();
  }
  let slideTick = false;
  function onScrollSlides() {
    slideTick = false;
    if ($('[data-view="home"]').hidden) return;
    const slides = $$('.slide'), vh = innerHeight;
    slides.forEach((el, i) => {
      const next = slides[i + 1];
      let p = 0;
      if (next) p = Math.min(1, Math.max(0, (vh - next.getBoundingClientRect().top) / vh));
      el.style.setProperty('--p', reduceMotion ? 0 : p.toFixed(3));
    });
  }
  let scrollStop;
  addEventListener('scroll', () => { window.__scrolling = true; clearTimeout(scrollStop); scrollStop = setTimeout(() => { window.__scrolling = false; }, 140); }, { passive: true });
  addEventListener('scroll', () => { if (!slideTick) { slideTick = true; requestAnimationFrame(onScrollSlides); } }, { passive: true });
  addEventListener('resize', layoutSlides);
  const topBar = $('.top');
  const onTop = () => topBar.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onTop, { passive: true }); onTop();
  function initReveal() {
    const els = $$('[data-reveal]');
    if (reduceMotion || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
    els.forEach(e => io.observe(e));
    // the step path lights up node by node when it comes into view
    const hp = $('#hexPath');
    const io2 = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { hp.classList.add('in'); io2.disconnect(); }
    }), { threshold: 0.3 });
    io2.observe(hp);
  }

  /* ---------------- boot ---------------- */
  $('#lTo').dataset.i18nPh = 'launch.toPh';
  $('#watchIn').dataset.i18nPh = 'list.addPh';
  $('#tokSearch').dataset.i18nPh = 'modal.ph';
  renderSwapTokens();
  initArt();
  applyLang();
  renderWallet();
  route();

  /* ---------------- hex wall: big words drawn with hash characters ---------------- */
  (function hexWall() {
    const cv = $('#hexWall'); if (!cv) return;
    const ctx = cv.getContext('2d'), HEX = '0123456789abcdef';
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W, H, cw, ch, cols, rows, grid, mask, inside = [], visible = false, last = 0, drawnLang = null;
    const rnd = () => HEX[(Math.random() * 16) | 0];
    function layout() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight;
      if (!W || !H) { drawnLang = null; return; }
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const fs = W < 700 ? 6 : 7.5; cw = fs * 0.62; ch = fs * 1.15;
      cols = Math.ceil(W / cw); rows = Math.ceil(H / ch);
      grid = Array.from({ length: cols * rows }, rnd);
      // the words, drawn at screen size, then sampled at each cell's centre
      const m = document.createElement('canvas'); m.width = Math.ceil(W); m.height = Math.ceil(H);
      const mc = m.getContext('2d');
      const l1 = t('hex.l1'), l2 = t('hex.l2');
      const font = sz => `900 ${sz}px Geist, "Arial Black", "Noto Sans SC", sans-serif`;
      mc.font = font(100);
      const unit = Math.max(mc.measureText(l1).width, mc.measureText(l2).width) / 100;
      const size = Math.min(H * 0.44, W * 0.9 / unit);
      mc.font = font(size); mc.fillStyle = '#fff'; mc.textBaseline = 'alphabetic';
      const x0 = W * 0.05;
      const y1 = H / 2 - size * 0.06; mc.fillText(l1, x0, y1); mc.fillText(l2, x0, y1 + size * 0.9);
      const d = mc.getImageData(0, 0, m.width, m.height).data;
      mask = new Uint8Array(cols * rows);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = Math.min(m.width - 1, Math.floor(c * cw + cw / 2)), y = Math.min(m.height - 1, Math.floor(r * ch + ch / 2));
        mask[r * cols + c] = d[(y * m.width + x) * 4 + 3] > 120 ? 1 : 0;
      }
      inside = []; for (let i = 0; i < mask.length; i++) if (mask[i]) inside.push(i);
      drawnLang = lang; draw();
    }
    function draw() {
      if (!mask) return;
      ctx.clearRect(0, 0, W, H);
      ctx.font = `${ch / 1.15}px "Geist Mono", ui-monospace, monospace`; ctx.textBaseline = 'top';
      for (let pass = 0; pass < 2; pass++) {
        ctx.fillStyle = pass ? "#ff3b3b" : "rgba(255,60,60,.09)";
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const i = r * cols + c; if (mask[i] !== pass) continue;
          ctx.fillText(grid[i], c * cw, r * ch);
        }
      }
    }
    const font = () => `${ch / 1.15}px "Geist Mono", ui-monospace, monospace`;
    function paint(i) {
      const c = i % cols, r = (i / cols) | 0;
      ctx.clearRect(c * cw, r * ch, cw + .5, ch + .5);
      ctx.fillStyle = mask[i] ? "#ff3b3b" : "rgba(255,60,60,.09)";
      ctx.fillText(grid[i], c * cw, r * ch);
    }
    function tick(ts) {
      if (visible && !still && !(window.__scrolling || window.__still)) {
        if (drawnLang !== lang) layout();
        if (ts - last > 70) {
          last = ts;
          // inside the letters the hash keeps churning; the background barely moves
          ctx.font = font(); ctx.textBaseline = 'top';
          for (let k = 0; k < inside.length * 0.12; k++) { const i = inside[(Math.random() * inside.length) | 0]; grid[i] = rnd(); paint(i); }
          for (let k = 0; k < grid.length * 0.003; k++) { const i = (Math.random() * grid.length) | 0; grid[i] = rnd(); paint(i); }
        }
      }
      requestAnimationFrame(tick);
    }
    new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible && drawnLang !== lang) layout(); }).observe(cv);
    addEventListener('resize', () => { clearTimeout(cv._r); cv._r = setTimeout(layout, 150); });
    (document.fonts?.ready || Promise.resolve()).then(layout);
    requestAnimationFrame(tick);
  })();

  /* ---------------- sidebar: switcher, groups, sub-links ---------------- */
  (function sidebar() {
    $$('.side-grp .caret-s').forEach(c => c.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); c.closest('.side-grp').classList.toggle('open'); }));
    $$('.side-sub [data-sort]').forEach(a => a.addEventListener('click', () => setTimeout(() => $(`#padTabs [data-sort="${a.dataset.sort}"]`)?.click(), 60)));
    $$('.side-sub [data-smode]').forEach(a => a.addEventListener('click', () => setTimeout(() => $(`#swapMode [data-mode="${a.dataset.smode}"]`)?.click(), 60)));
    const sync = () => {
      const v = (location.hash.replace(/^#\/?/, '') || 'home').split('/')[0];
      $$('.side-grp').forEach(g => { if (g.querySelector(`[data-route="${v}"]`)) g.classList.add('open'); });
      const sort = $('#padTabs button.on')?.dataset.sort;
      $$('.side-sub [data-sort]').forEach(a => a.classList.toggle('on', v === 'launches' && a.dataset.sort === sort));
      $$('.side-sub [data-smode]').forEach(a => a.classList.toggle('on', v === 'swap' && a.dataset.smode === pk.mode));
    };
    addEventListener('hashchange', () => setTimeout(sync, 80));
    document.addEventListener('click', () => setTimeout(sync, 120));
    sync();
  })();

  // live BNB Chain block number on the hash wall
  (function hwBlock() {
    const el = $('#hwBlock'); if (!el) return;
    const tick = async () => { if (!$('[data-view="home"]').hidden) { try { el.textContent = '#' + (await rpc().getBlockNumber()).toLocaleString('en-US'); } catch {} } setTimeout(tick, 6000); };
    tick();
  })();

  /* hero: "name" gets redacted pixel by pixel, in the same dither as the cube, then dissolves */
  (function redactPixels() {
    const host = $('.redact'), cv = host && host.querySelector('.redact-px'); if (!cv) return;
    const ctx = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const COLS = ['#FF5050', '#F21414', '#F21414', '#8E0808', '#FF5050', '#ffd9d9'];
    let cells = [], order = [], n = 0, cs = 7, cols = 0, rows = 0, w = 0, h = 0, t0 = 0, visible = true;
    function setup() {
      const r = host.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      w = r.width + 6; h = r.height * 0.86; if (!w || !h) return;
      cv.style.width = w + 'px'; cv.style.height = h + 'px';
      cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cs = Math.max(5, Math.round(h / 11)); cols = Math.ceil(w / cs); rows = Math.ceil(h / cs); n = cols * rows;
      cells = Array.from({ length: n }, () => COLS[(Math.random() * COLS.length) | 0]);
      // fill from the left edge with noise, like a marker that stutters
      order = Array.from({ length: n }, (_, i) => i).sort((a, b) => ((a % cols) + Math.random() * 6) - ((b % cols) + Math.random() * 6));
    }
    const IN = 900, HOLD = 2600, OUT = 700, GAP = 1100, LOOP = IN + HOLD + OUT + GAP;
    function frame(ts) {
      requestAnimationFrame(frame);
      if (!visible || (window.__scrolling || window.__still) || !n) return;
      if (!t0) t0 = ts;
      const k = (ts - t0) % LOOP;
      let shown = k < IN ? k / IN : k < IN + HOLD ? 1 : k < IN + HOLD + OUT ? 1 - (k - IN - HOLD) / OUT : 0;
      const m = Math.round(shown * n);
      ctx.clearRect(0, 0, w, h);
      for (let j = 0; j < m; j++) {
        const i = order[j];
        if (k >= IN && k < IN + HOLD && Math.random() < 0.015) cells[i] = COLS[(Math.random() * COLS.length) | 0];
        ctx.fillStyle = cells[i];
        ctx.fillRect((i % cols) * cs, ((i / cols) | 0) * cs, cs - 1, cs - 1);
      }
      host.classList.toggle('px-on', shown > 0.98);
    }
    new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(host);
    addEventListener('resize', () => { clearTimeout(cv._r); cv._r = setTimeout(setup, 150); });
    (document.fonts?.ready || Promise.resolve()).then(() => { setup(); if (still) { ctx.fillStyle = '#FF5050'; ctx.fillRect(0, 0, w, h); } else requestAnimationFrame(frame); });
  })();

  /* install page: package-manager tabs and copy buttons */
  $$('.code-tabs').forEach(box => {
    box.querySelectorAll('[data-pm]').forEach(b => b.tagName === 'BUTTON' && b.addEventListener('click', () => {
      const pm = b.dataset.pm;
      $$('.code-tabs').forEach(o => {
        o.querySelectorAll('button[data-pm]').forEach(x => x.classList.toggle('on', x.dataset.pm === pm));
        o.querySelectorAll('pre[data-pm]').forEach(x => { x.hidden = x.dataset.pm !== pm; });
      });
    }));
    box.querySelector('.ct-copy').addEventListener('click', async () => {
      const pre = [...box.querySelectorAll('pre')].find(x => !x.hidden);
      try { await navigator.clipboard.writeText(pre.textContent); toast(t('fund.copied')); } catch { toast(pre.textContent); }
    });
  });

  $$('.mode-tabs').forEach(mt => mt.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    mt.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    const li = mt.parentElement;
    li.querySelectorAll('[data-panel]').forEach(pn => { pn.hidden = pn.dataset.panel !== b.dataset.mode2; });
  })));

  $$('.docs-toc a').forEach(a => a.addEventListener('click', e => { e.preventDefault(); document.querySelector(a.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));

  /* install page: real origin in commands, scroll spy, live chain box, site key box */
  $$('[data-view="install"] .origin').forEach(e => { e.textContent = location.origin; });
  (() => {
    const view = $('[data-view="install"]'); if (!view) return;
    const links = $$('.rail-toc a'), targets = links.map(a => document.querySelector(a.getAttribute('href')));
    const spy = () => {
      if (view.hidden) return;
      let cur = 0; targets.forEach((el, i) => { if (el && el.getBoundingClientRect().top < 140) cur = i; });
      links.forEach((a, i) => a.classList.toggle('on', i === cur));
    };
    window.addEventListener('scroll', spy, { passive: true });
    links.forEach(a => a.addEventListener('click', e => { e.preventDefault(); document.querySelector(a.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
    const keyBox = () => {
      const k = curKey();
      $('#inKeyHas').hidden = !k; $('#inKeyNone').hidden = !!k;
      if (k) { $('#inKeyAddr').textContent = k.address.slice(0, 6) + '…' + k.address.slice(-4); $('#inKeyCmd').textContent = `quanta-key import quanta-key-${k.address.slice(2, 8)}.json`; }
    };
    $('#inKeyDl').addEventListener('click', () => $('[data-pk="dl"]').click());
    const onRoute = () => { if (!view.hidden) { keyBox(); spy(); } };
    window.addEventListener('hashchange', () => setTimeout(onRoute, 0));
    setTimeout(onRoute, 0);
  })();


  /* sidebar extras: key status card, key actions, section links */
  function sideKey() {
    const k = curKey(), el = $('#sideKey'); if (!el) return;
    el.hidden = !k; if (!k) return;
    $('#sideKeyAddr').textContent = k.address.slice(0, 6) + '…' + k.address.slice(-4);
    const b = pk.bal == null ? null : Number(ethers.formatEther(pk.bal)), px = (() => { try { return bnbUsd || (pad.data && pad.data.bnbUsd) || 0; } catch { return 0; } })();
    $('#sideKeyBal').textContent = b == null ? '—' : b.toFixed(4);
    $('#sideKeyUsd').textContent = b == null || !px ? '' : '≈ $' + (b * px).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  $$('.side-nav [data-act]').forEach(a => a.addEventListener('click', () => {
    const act = a.dataset.act;
    setTimeout(() => {
      const box = act === 'fund' ? $('#pkFund') : act === 'withdraw' ? $('#pkWd') : null;
      if (box && !box.hidden) return;
      $(`[data-pk="${act}"]`)?.click();
    }, 80);
  }));
  $$('.side-nav [data-scroll]').forEach(a => a.addEventListener('click', () => {
    setTimeout(() => document.querySelector(a.dataset.scroll)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
  }));
  sideKey();

  /* status bar + appearance panel */
  (() => {
    const THEMES = {
      graphite: { shell: '#0f0f11', main: '#151517', card: '#1a1a1d', line: '#2c2c31', deep: '#111113', acc: '#FF5050' },
      black:    { shell: '#000000', main: '#050505', card: '#0d0d0d', line: '#1f1f1f', deep: '#080808', acc: '#FF5050' },
      midnight: { shell: '#0b0e14', main: '#10141c', card: '#161b26', line: '#252d3d', deep: '#0d1118', acc: '#5B8CFF' },
      nebula:   { shell: '#100d17', main: '#15111f', card: '#1c1729', line: '#2e2640', deep: '#120f1b', acc: '#A78BFA' },
      forest:   { shell: '#0b100d', main: '#101612', card: '#151d18', line: '#24312a', deep: '#0d130f', acc: '#3FB950' },
      amber:    { shell: '#12100c', main: '#18150f', card: '#1f1b14', line: '#352e22', deep: '#14120d', acc: '#F59E0B' },
    };
    const st = Object.assign({ name: 'graphite', acc: null, density: 'compact', corners: 'round', motion: 'on' }, store.get('theme', {}));
    Object.assign(st, { density: 'compact', corners: 'round', motion: 'on' });
    const okHex = v => /^#[0-9a-fA-F]{6}$/.test(v);
    const apply = () => {
      const th = THEMES[st.name] || THEMES.graphite, acc = okHex(st.acc || '') ? st.acc : th.acc, r = document.documentElement.style;
      r.setProperty('--t-shell', th.shell); r.setProperty('--t-main', th.main); r.setProperty('--t-card', th.card);
      r.setProperty('--t-line', th.line); r.setProperty('--t-deep', th.deep);
      r.setProperty('--coral', acc); r.setProperty('--red', acc);
      document.body.classList.toggle('themed', st.name !== 'graphite' || !!st.acc);
      $$('.th-pre').forEach(b => b.classList.toggle('on', b.dataset.theme === st.name));
      $('#thColor').value = acc.toLowerCase(); $('#thHex').value = acc.toUpperCase();
      $$('.th-sw [data-acc]').forEach(b => b.classList.toggle('on', b.dataset.acc.toUpperCase() === acc.toUpperCase()));
      $$('.th-seg').forEach(g => g.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === st[g.dataset.lay])));
      document.body.classList.toggle('lay-cozy', st.density === 'cozy');
      document.body.classList.toggle('lay-square', st.corners === 'square');
      document.body.classList.toggle('lay-still', st.motion === 'off');
      window.__still = st.motion === 'off';
      store.set('theme', st);
    };
    const panel = $('#thPanel'), btn = $('#sbTheme');
    btn.addEventListener('click', e => { e.stopPropagation(); panel.hidden = !panel.hidden; btn.setAttribute('aria-expanded', String(!panel.hidden)); });
    document.addEventListener('click', e => { if (!panel.hidden && !panel.contains(e.target) && e.target !== btn) { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); } });
    $$('.th-pre').forEach(b => b.addEventListener('click', () => { st.name = b.dataset.theme; st.acc = null; apply(); }));
    $('#thColor').addEventListener('input', e => { st.acc = e.target.value.toUpperCase(); apply(); });
    $('#thHex').addEventListener('input', e => { let v = e.target.value.trim(); if (!v.startsWith('#')) v = '#' + v; if (okHex(v)) { st.acc = v.toUpperCase(); apply(); } });
    $$('.th-sw [data-acc]').forEach(b => b.addEventListener('click', () => { st.acc = b.dataset.acc; apply(); }));
    $('#thReset').addEventListener('click', e => { e.preventDefault(); st.acc = null; apply(); });
    $$('.th-tabs button').forEach(b => b.addEventListener('click', () => { $$('.th-tabs button').forEach(x => x.classList.toggle('on', x === b)); $$('.th-body').forEach(pn => { pn.hidden = pn.dataset.tabp !== b.dataset.tab; }); }));
    $$('.th-seg').forEach(g => g.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { st[g.dataset.lay] = b.dataset.v; apply(); })));
    $('#thClose').addEventListener('click', () => { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); });
    $('#thAllReset').addEventListener('click', () => { Object.assign(st, { name: 'graphite', acc: null, density: 'compact', corners: 'round', motion: 'on' }); apply(); });
    $$('#statusBar [data-scroll2]').forEach(a => a.addEventListener('click', () => setTimeout(() => document.querySelector(a.dataset.scroll2)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120)));
    apply();
    const live = $('#sbLive');
    const ping = async () => {
      if (!document.body.classList.contains('app-mode') || document.hidden) return;
      try { const n = await rpc().getBlockNumber(); live.classList.remove('down'); live.title = 'BNB Chain #' + n.toLocaleString('en-US'); setT(live.querySelector('[data-i18n]'), 'sb.live'); }
      catch { live.classList.add('down'); setT(live.querySelector('[data-i18n]'), 'sb.down'); }
    };
    ping(); setInterval(ping, 15000);
  })();

  /* status bar language button: flips between EN and 中 */
  (() => {
    const b = $('#sbLang'); if (!b) return;
    const cur = () => ($('.js-lang [data-lang="zh"]')?.classList.contains('on') ? 'zh' : 'en');
    const paint = () => { $('#sbLangTxt').textContent = cur() === 'zh' ? '中' : 'EN'; };
    b.addEventListener('click', () => { $(`.js-lang [data-lang="${cur() === 'zh' ? 'en' : 'zh'}"]`)?.click(); setTimeout(paint, 30); });
    $$('.js-lang button').forEach(x => x.addEventListener('click', () => setTimeout(paint, 30)));
    setTimeout(paint, 50);
  })();

  /* day / night mode */
  (() => {
    const set = (m, manual) => {
      document.documentElement.classList.toggle('day', m === 'day');
      if (manual) store.set('mode', m);
      $$('#thMode button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
    };
    const cur = () => document.documentElement.classList.contains('day') ? 'day' : 'night';
    $$('.mode-btn').forEach(b => b.addEventListener('click', () => set(cur() === 'day' ? 'night' : 'day', true)));
    $$('#thMode button').forEach(b => b.addEventListener('click', () => set(b.dataset.m, true)));
    const pick = () => store.get('mode', null) === 'day' ? 'day' : 'night';
    set(pick());
  })();
  initReveal();
  layoutSlides();
  setTimeout(layoutSlides, 600);
  if (launch) startFlow();
})();
