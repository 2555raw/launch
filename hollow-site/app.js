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

  let netKey = store.get('net', 'main');
  if (!NETS[netKey]) netKey = 'main';
  const net = () => NETS[netKey];
  const providers = {};
  function rpc(k = netKey) {
    if (!providers[k]) {
      const n = NETS[k];
      const list = n.rpcs.map((u, i) => ({ provider: new ethers.JsonRpcProvider(u, n.chainId, { staticNetwork: true }), priority: i + 1, weight: 1, stallTimeout: 2500 }));
      providers[k] = new ethers.FallbackProvider(list, n.chainId, { quorum: 1 });
    }
    return providers[k];
  }
  const router = (runner) => new ethers.Contract(net().router, ROUTER_ABI, runner || rpc());
  const erc20 = (a, runner) => new ethers.Contract(a, ERC20_ABI, runner || rpc());

  /* ---------------- i18n ---------------- */
  let lang = store.get('lang', 'en');
  if (!window.I18N[lang]) lang = 'en';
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
    $$('#langBtn [data-lang]').forEach(s => s.classList.toggle('on', s.dataset.lang === lang));
    renderHexPath();
    renderCards();
  }
  $('#langBtn').addEventListener('click', () => { lang = lang === 'en' ? 'zh' : 'en'; store.set('lang', lang); applyLang(); });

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
    const b = $('#connectBtn');
    if (wallet.address) { delete b.dataset.i18n; b.textContent = short(wallet.address); b.classList.remove('btn-red'); b.classList.add('btn-ghost'); }
    else { setT(b, 'wallet.connect'); b.classList.add('btn-red'); b.classList.remove('btn-ghost'); }
    updateSwapButton();
    refreshBalances();
  }
  $('#connectBtn').addEventListener('click', async () => {
    if (wallet.address) {
      if (confirm(t('wallet.disconnect') + '?')) { wallet.address = null; store.del('connected'); renderWallet(); }
      return;
    }
    connect();
  });
  if (eth()) {
    eth().on?.('accountsChanged', a => { wallet.address = a && a[0] ? ethers.getAddress(a[0]) : null; renderWallet(); });
    eth().on?.('chainChanged', c => { wallet.chainId = parseInt(c, 16); renderWallet(); });
    if (store.get('connected')) {
      eth().request({ method: 'eth_accounts' }).then(async a => {
        if (a && a[0]) { wallet.address = ethers.getAddress(a[0]); wallet.chainId = parseInt(await eth().request({ method: 'eth_chainId' }), 16); renderWallet(); }
      }).catch(() => {});
    }
  }

  /* ---------------- network pill ---------------- */
  function renderNet() {
    $('#netLabel').textContent = net().name;
    $('#netBtn').classList.toggle('testnet', netKey === 'test');
  }
  $('#netBtn').addEventListener('click', () => {
    netKey = netKey === 'main' ? 'test' : 'main';
    store.set('net', netKey);
    renderNet();
    swap.in = BNB; swap.out = net().tokens[0] || null;
    renderSwapTokens(); quote(); updateSwapButton(); refreshBalances();
    renderCards();
    toast(t('net.switched', { net: net().name }));
  });

  /* ---------------- router (hash) ---------------- */
  const VIEWS = ['home', 'swap', 'launch', 'launches', 'how'];
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [path, qs] = h.split('?');
    const v = VIEWS.includes(path) ? path : 'home';
    $$('.view').forEach(s => { s.hidden = s.dataset.view !== v; });
    $$('.nav a').forEach(a => a.classList.toggle('on', a.dataset.route === v));
    const q = new URLSearchParams(qs || '');
    if (v === 'swap' && q.get('out')) {
      const a = addrOk(q.get('out'));
      if (a) resolveToken(a).then(tk => { if (tk) { swap.in = BNB; swap.out = tk; renderSwapTokens(); quote(); refreshBalances(); } });
    }
    if (v === 'launches') renderCards();
    window.scrollTo({ top: 0 });
  }
  window.addEventListener('hashchange', route);

  /* ---------------- token registry ---------------- */
  function knownTokens() {
    const list = [BNB, ...net().tokens];
    const extra = [...store.get('launches.' + netKey, []), ...store.get('watch.' + netKey, [])];
    for (const x of extra) if (x.address && !list.find(l => l.address.toLowerCase() === x.address.toLowerCase())) list.push({ address: x.address, symbol: x.symbol, name: x.name, decimals: x.decimals ?? 18 });
    return list;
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
    const s = (tk?.symbol || '?').slice(0, 4);
    const colors = { BNB: '#F0B90B', USDT: '#26A17B', USDC: '#2775CA', CAKE: '#1FC7D4', ETH: '#627EEA', BTCB: '#F7931A' };
    return `<span class="tok-ico" style="background:${colors[tk?.symbol] || 'var(--red)'}">${s.slice(0, 3)}</span>`;
  }

  /* ---------------- swap ---------------- */
  const swap = { in: BNB, out: net().tokens[0] || null, amountIn: null, amountOut: null, path: null, slip: 1, quoting: false, balIn: null, balOut: null, allowance: null, err: null };
  function renderSwapTokens() {
    const set = (btn, tk) => { btn.innerHTML = tk ? `${tokIco(tk)}<span class="tok-sym">${tk.symbol}</span><span class="caret">▾</span>` : `<span class="tok-sym">—</span><span class="caret">▾</span>`; };
    set($('#tokInBtn'), swap.in); set($('#tokOutBtn'), swap.out);
  }
  function isBNB(tk) { return tk && tk.address === 'BNB'; }
  function pathAddr(tk) { return isBNB(tk) ? net().wbnb : tk.address; }

  let qTimer, qSeq = 0;
  function quote() { clearTimeout(qTimer); qTimer = setTimeout(doQuote, 300); }
  async function doQuote() {
    const seq = ++qSeq;
    const amt = parseAmt($('#swapIn').value, swap.in?.decimals ?? 18);
    swap.amountIn = amt; swap.amountOut = null; swap.path = null; swap.err = null;
    if (!swap.in || !swap.out || !amt || amt === 0n) { renderQuote(); updateSwapButton(); return; }
    if (pathAddr(swap.in).toLowerCase() === pathAddr(swap.out).toLowerCase()) { swap.err = 'swap.same'; renderQuote(); updateSwapButton(); return; }
    swap.quoting = true; updateSwapButton();
    const a = pathAddr(swap.in), b = pathAddr(swap.out), w = net().wbnb;
    const paths = [[a, b]];
    if (a.toLowerCase() !== w.toLowerCase() && b.toLowerCase() !== w.toLowerCase()) paths.push([a, w, b]);
    const r = router();
    const results = await Promise.all(paths.map(p => r.getAmountsOut(amt, p).then(o => ({ p, out: o[o.length - 1] })).catch(() => null)));
    if (seq !== qSeq) return;
    swap.quoting = false;
    const best = results.filter(Boolean).sort((x, y) => (y.out > x.out ? 1 : y.out < x.out ? -1 : 0))[0];
    if (!best || best.out === 0n) swap.err = 'swap.noPool';
    else { swap.amountOut = best.out; swap.path = best.p; }
    renderQuote(); updateSwapButton();
  }
  function renderQuote() {
    const out = $('#swapOut');
    if (swap.amountOut != null) {
      const o = Number(ethers.formatUnits(swap.amountOut, swap.out.decimals));
      const i = Number(ethers.formatUnits(swap.amountIn, swap.in.decimals));
      out.value = fmt(o, 8).replace(/,/g, '');
      $('#swapRate').textContent = `1 ${swap.in.symbol} = ${fmt(o / i, 8)} ${swap.out.symbol}`;
      $('#swapMin').textContent = `${fmt(o * (1 - swap.slip / 100), 8)} ${swap.out.symbol}`;
      const syms = swap.path.map(p => p.toLowerCase() === net().wbnb.toLowerCase() ? 'BNB' : (knownTokens().find(k => k.address.toLowerCase() === p.toLowerCase())?.symbol || (p === swap.out.address ? swap.out.symbol : swap.in.symbol)));
      $('#swapRoute').textContent = syms.join(' → ');
    } else {
      out.value = '';
      $('#swapRate').textContent = '—'; $('#swapMin').textContent = '—'; $('#swapRoute').textContent = '—';
    }
  }
  async function refreshBalances() {
    const show = (el, tk, bal) => { el.textContent = bal != null && tk ? `${t('swap.bal')}: ${fmt(ethers.formatUnits(bal, tk.decimals))}` : ''; };
    if (!wallet.address) { swap.balIn = swap.balOut = swap.allowance = null; show($('#balIn')); show($('#balOut')); updateSwapButton(); return; }
    const get = tk => !tk ? Promise.resolve(null) : isBNB(tk) ? rpc().getBalance(wallet.address) : erc20(tk.address).balanceOf(wallet.address);
    try {
      const [bi, bo, al] = await Promise.all([get(swap.in), get(swap.out), swap.in && !isBNB(swap.in) ? erc20(swap.in.address).allowance(wallet.address, net().router) : Promise.resolve(null)]);
      swap.balIn = bi; swap.balOut = bo; swap.allowance = al;
    } catch { /* RPC hiccup: keep the old numbers */ }
    show($('#balIn'), swap.in, swap.balIn); show($('#balOut'), swap.out, swap.balOut);
    updateSwapButton();
  }
  function updateSwapButton() {
    const b = $('#swapBtn');
    let key = 'swap.go', vars, dis = false;
    if (!wallet.address) key = 'wallet.connect';
    else if (wallet.chainId !== net().chainId) { key = 'wallet.wrong'; vars = { net: net().name }; }
    else if (swap.err) { key = swap.err; dis = true; }
    else if (!swap.amountIn || swap.amountIn === 0n) { key = 'swap.enter'; dis = true; }
    else if (swap.quoting) { key = 'swap.quoting'; dis = true; }
    else if (swap.balIn != null && swap.amountIn > swap.balIn) { key = 'swap.insufficient'; vars = { sym: swap.in.symbol }; dis = true; }
    else if (!swap.amountOut) { key = 'swap.noPool'; dis = true; }
    else if (!isBNB(swap.in) && swap.allowance != null && swap.allowance < swap.amountIn) { key = 'swap.approve'; vars = { sym: swap.in.symbol }; }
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
  $('#swapForm').addEventListener('submit', async e => {
    e.preventDefault();
    const b = $('#swapBtn'), note = $('#swapNote');
    note.textContent = '';
    try {
      if (!wallet.address) { await connect(); return; }
      if (wallet.chainId !== net().chainId) { await switchChain(); return; }
      if (!swap.amountOut || !swap.path) return;
      const s = await signer();
      const r = router(s);
      b.disabled = true;
      if (!isBNB(swap.in) && swap.allowance != null && swap.allowance < swap.amountIn) {
        const tx = await erc20(swap.in.address, s).approve(net().router, ethers.MaxUint256);
        note.textContent = t('swap.sent');
        await tx.wait();
        toast(t('swap.approved'));
        await refreshBalances();
        return;
      }
      const min = swap.amountOut * BigInt(Math.round((100 - swap.slip) * 100)) / 10000n;
      let tx;
      if (isBNB(swap.in)) tx = await r.swapExactETHForTokensSupportingFeeOnTransferTokens(min, swap.path, wallet.address, deadline(), { value: swap.amountIn });
      else if (isBNB(swap.out)) tx = await r.swapExactTokensForETHSupportingFeeOnTransferTokens(swap.amountIn, min, swap.path, wallet.address, deadline());
      else tx = await r.swapExactTokensForTokensSupportingFeeOnTransferTokens(swap.amountIn, min, swap.path, wallet.address, deadline());
      note.innerHTML = `${t('swap.sent')} <a href="${net().explorer}/tx/${tx.hash}" target="_blank" rel="noopener">${short(tx.hash)}</a>`;
      const rc = await tx.wait();
      if (rc.status !== 1) throw new Error(t('tx.failed'));
      note.innerHTML = `${t('swap.done')} <a href="${net().explorer}/tx/${tx.hash}" target="_blank" rel="noopener">${short(tx.hash)}</a>`;
      toast(t('swap.done'));
      $('#swapIn').value = ''; quote(); refreshBalances();
    } catch (err) { toast(errMsg(err), true); note.textContent = errMsg(err); }
    finally { updateSwapButton(); }
  });
  setInterval(() => { if (!$('[data-view="swap"]').hidden && swap.amountIn) doQuote(); }, 15000);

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
    let list = knownTokens().filter(tk => !ql || tk.symbol.toLowerCase().includes(ql) || (tk.name || '').toLowerCase().includes(ql) || tk.address.toLowerCase() === ql);
    const draw = l => {
      ul.innerHTML = '';
      l.forEach(tk => {
        const li = document.createElement('li');
        li.innerHTML = `<button type="button">${tokIco(tk)}<span><b></b><small></small></span></button>`;
        li.querySelector('b').textContent = tk.symbol;
        li.querySelector('small').textContent = isBNB(tk) ? 'BNB' : `${tk.name || ''} · ${short(tk.address)}`;
        li.querySelector('button').addEventListener('click', () => pick(tk));
        ul.appendChild(li);
      });
    };
    draw(list);
    const a = addrOk(q);
    if (a && !list.length) {
      ul.innerHTML = `<li class="note" style="padding:10px">${t('modal.loading')}</li>`;
      const tk = await resolveToken(a);
      if ($('#tokSearch').value.trim() !== q.trim()) return;
      if (tk) draw([tk]); else ul.innerHTML = `<li class="note err" style="padding:10px">${t('list.bad')}</li>`;
    }
  }
  function pick(tk) {
    if (pickSide === 'in') { if (swap.out && swap.out.address === tk.address) swap.out = swap.in; swap.in = tk; }
    else { if (swap.in && swap.in.address === tk.address) swap.in = swap.out; swap.out = tk; }
    $('#tokModal').hidden = true;
    renderSwapTokens(); quote(); refreshBalances();
  }
  $('#tokInBtn').addEventListener('click', () => openPicker('in'));
  $('#tokOutBtn').addEventListener('click', () => openPicker('out'));
  $('#tokClose').addEventListener('click', () => { $('#tokModal').hidden = true; });
  $('#tokModal').addEventListener('click', e => { if (e.target.id === 'tokModal') $('#tokModal').hidden = true; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#tokModal').hidden = true; });
  $('#tokSearch').addEventListener('input', e => renderPicker(e.target.value));

  /* ---------------- launch ---------------- */
  // Gas units budgeted per launch: deploy, approve, addLiquidityETH (creates the pair), first buy, two sweeps.
  const GAS_BUDGET = 900000n + 60000n + 4600000n + 250000n + 80000n + 30000n;
  let launch = store.get('pending', null);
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
    return { name, symbol, supply: supplyS, liq: liq.toString(), pool, buy: buy.toString(), to: to || null, burn: $('#lBurn').checked };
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
    launch = { pk: w.privateKey, address: w.address, net: netKey, params: p, need: need.toString(), stage: 'fund', hashes: {}, done: {}, createdAt: Date.now() };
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
  $('#fundWallet').addEventListener('click', async () => {
    if (!launch) return;
    if (!confirm(t('fund.linkWarn'))) return;
    try {
      if (launch.net !== netKey) { netKey = launch.net; store.set('net', netKey); renderNet(); }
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
    const blob = new Blob([JSON.stringify({ address: launch.address, privateKey: launch.pk, network: NETS[launch.net].name, chainId: NETS[launch.net].chainId, token: launch.token || null, params: launch.params, note: 'One-time launch key from Hollow. Import the private key into any EVM wallet to reach whatever it still holds.' }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `hollow-key-${launch.address.slice(2, 8)}.json`;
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
    const tx = await send();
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
        return c.deploymentTransaction();
      });
      flowSet('deploy', 'ok', null, null, `<code>${short(launch.token)}</code> · ${txLink(launch.net, launch.done.deploy)}`);
      const tok = new ethers.Contract(launch.token, ERC20_ABI, w);
      // 2. approve + liquidity
      flowSet('pool', 'active', 'flow.approving');
      const poolAmt = supplyWei * BigInt(p.pool) / 100n;
      await step('approve', () => tok.approve(N.router, poolAmt));
      flowSet('pool', 'active', 'flow.adding');
      await step('liq', () => r.addLiquidityETH(launch.token, poolAmt, 0, 0, p.burn ? DEAD : w.address, deadline(), { value: BigInt(p.liq) }));
      try { launch.pair = await new ethers.Contract(await r.factory(), FACTORY_ABI, rpc(launch.net)).getPair(launch.token, N.wbnb); saveLaunch(); } catch {}
      // 3. optional first buy
      if (BigInt(p.buy) > 0n) {
        flowSet('pool', 'active', 'flow.buying');
        await step('buy', async () => {
          const path = [N.wbnb, launch.token];
          let min = 0n;
          try { const o = await r.getAmountsOut(BigInt(p.buy), path); min = o[1] * 90n / 100n; } catch {}
          return r.swapExactETHForTokensSupportingFeeOnTransferTokens(min, path, p.to || w.address, deadline(), { value: BigInt(p.buy) });
        });
      }
      flowSet('pool', 'ok', null, null, `${txLink(launch.net, launch.done.liq)}${launch.done.buy ? ' · ' + txLink(launch.net, launch.done.buy) : ''}`);
      // 4. leftovers to the chosen address
      if (p.to) {
        flowSet('done', 'active', 'flow.sweeping');
        const left = await tok.balanceOf(w.address);
        if (left > 0n) await step('sweepTok', () => tok.transfer(p.to, left));
        await step('sweepBnb', async () => {
          const fee = await w.provider.getFeeData();
          const gp = fee.gasPrice || ethers.parseUnits('1', 'gwei');
          const bal = await w.provider.getBalance(w.address);
          const cost = gp * 21000n * 12n / 10n;
          if (bal <= cost) return { hash: null, wait: async () => ({ status: 1 }) };
          return w.sendTransaction({ to: p.to, value: bal - cost, gasLimit: 21000n, gasPrice: gp, type: 0 });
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
        <a class="btn btn-red btn-sm" href="#/swap?out=${launch.token}" data-i18n="done.trade">${t('done.trade')}</a>
        <a class="btn btn-ghost btn-sm" href="${N.explorer}/token/${launch.token}" target="_blank" rel="noopener">BscScan</a>
        ${launch.net === 'main' ? `<a class="btn btn-ghost btn-sm" href="https://dexscreener.com/bsc/${launch.token}" target="_blank" rel="noopener" data-i18n="done.chart">${t('done.chart')}</a>` : ''}
        <button type="button" class="btn btn-ghost btn-sm" id="doneDl" data-i18n="fund.dl">${t('fund.dl')}</button>
        <button type="button" class="btn btn-ghost btn-sm" id="doneNew" data-i18n="done.new">${t('done.new')}</button>
      </div>`;
    box.querySelector('p').textContent = t('done.p', { sym: launch.params.symbol });
    $('#doneDl').addEventListener('click', downloadKey);
    $('#doneNew').addEventListener('click', () => {
      if (!confirm(t('done.forgetWarn'))) return;
      launch = null; store.del('pending'); resetFlow(); $('#launchForm').reset();
    });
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
      nodes.map(n => `<div class="hp-node ${n.k === 'ghost' ? 'hp-ghost' : ''}" style="left:${n.x}%;top:${n.y}%">${n.k === 'solid' ? A.cube() : n.k === 'striped' ? A.striped() : A.wire(n.k)}${n.l ? `<span style="color:${n.c}">${t(n.l)}</span>` : ''}</div>`).join('');
  }
  function initArt() {
    const A = window.Art;
    $$('[data-mark]').forEach(el => { el.innerHTML = el.dataset.mark === 'white' ? A.mark('#fff', '#F21414') : A.mark('#F21414', '#140003'); });
    $('#bandCube').innerHTML = A.cube({ colors: { inTop: '#FFD9D9' } });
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

  /* ---------------- boot ---------------- */
  $('#lTo').dataset.i18nPh = 'launch.toPh';
  $('#watchIn').dataset.i18nPh = 'list.addPh';
  $('#tokSearch').dataset.i18nPh = 'modal.ph';
  renderNet();
  renderSwapTokens();
  initArt();
  applyLang();
  renderWallet();
  route();
  if (launch) startFlow();
})();
