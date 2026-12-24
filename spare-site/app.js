/* Figxi — page behaviour.
   Language (zh default, en on demand), menus, tabs, the demo panes, the bento animations, the
   four-step player, the idle planner, the post-quantum signature demo, the wallet modal and FAQ.
   When the server's API is configured (see server/), wallet sign-in, credits, BNB Chain top-ups and
   model outputs are real; without it they fall back to a labelled local demo. GPU rental, the node
   network, routing and agents are still simulations. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- language ---------------- */
  // Chinese by default; English when chosen (saved) or with ?lang=en.
  let lang = 'zh';
  // every new visit opens in Chinese; the language button switches it for this tab only
  try { localStorage.removeItem('figxi-lang'); lang = (new URLSearchParams(location.search).get('lang') || sessionStorage.getItem('figxi-lang') || 'zh') === 'en' ? 'en' : 'zh'; } catch (e) {}
  const L = (zh, en) => (lang === 'en' ? en : zh);
  const TITLE = { zh: 'Figxi：BNB Chain 上的链上 GPU 云', en: 'Figxi: the onchain GPU cloud on BNB Chain' };

  function applyLang() {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    document.title = (location.hash === '#/figxi' ? '$FIGXI · ' : '') + TITLE[lang];
    $$('[data-en]').forEach(el => {
      if (el.dataset.zh === undefined) el.dataset.zh = el.innerHTML;
      el.innerHTML = lang === 'en' ? el.dataset.en : el.dataset.zh;
    });
    $$('[data-en-value]').forEach(el => {
      if (el.dataset.zhValue === undefined) el.dataset.zhValue = el.value;
      el.value = lang === 'en' ? el.dataset.enValue : el.dataset.zhValue;
    });
    $$('[data-en-ph]').forEach(el => {
      if (el.dataset.zhPh === undefined) el.dataset.zhPh = el.placeholder;
      el.placeholder = lang === 'en' ? el.dataset.enPh : el.dataset.zhPh;
      el.setAttribute('aria-label', el.placeholder);
    });
    $$('.lang-now').forEach(el => (el.textContent = lang === 'en' ? '中文' : 'EN'));
    try { sessionStorage.setItem('figxi-lang', lang); } catch (e) {}
    renderAll();
    if (typeof onLang === 'function') onLang();
    window.FIGXI && window.FIGXI.emit('lang');
  }
  let onLang = null;
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-lang-toggle]');
    if (!t) return;
    e.preventDefault();
    lang = lang === 'en' ? 'zh' : 'en';
    applyLang();
  });

  /* ---------------- data ---------------- */
  // the same models and prices as server/catalog.js; the live catalog from /api/config replaces them
  const MODELS = [
    { id: 'flux-schnell', name: 'FLUX.1 [schnell]', kind: 'image', unit: ['图像 · 1 百万像素', 'Image · 1 megapixel'], list: 0.006, price: 0.0042 },
    { id: 'z-image', name: 'Z-Image Turbo', kind: 'image', unit: ['图像 · 1 张', 'Image · 1 image'], list: 0.01, price: 0.007 },
    { id: 'qwen-image', name: 'Qwen Image', kind: 'image', unit: ['图像 · 1 百万像素', 'Image · 1 megapixel'], list: 0.04, price: 0.028 },
    { id: 'flux-dev', name: 'FLUX.1 [dev]', kind: 'image', unit: ['图像 · 1 百万像素', 'Image · 1 megapixel'], list: 0.05, price: 0.035 },
    { id: 'ltx-video', name: 'LTX Video', kind: 'video', unit: ['视频 · 5 秒', 'Video · 5 seconds'], list: 0.08, price: 0.056 },
    { id: 'wan-video', name: 'WAN 2.5 Video', kind: 'video', unit: ['视频 · 5 秒 · 480p', 'Video · 5 seconds · 480p'], list: 0.5, price: 0.35 },
    { id: 'minimax-speech', name: 'MiniMax Speech', kind: 'voice', unit: ['语音 · 1,000 字符', 'Voice · 1,000 characters'], list: 0.12, price: 0.084, perChars: 1000 },
    { id: 'chatterbox', name: 'Chatterbox', kind: 'voice', unit: ['语音 · 1,000 字符', 'Voice · 1,000 characters'], list: 0.05, price: 0.035, perChars: 1000 },
    { id: 'trellis', name: 'TRELLIS', kind: '3d', unit: ['3D · 1 个资产', '3D · 1 asset'], list: 0.04, price: 0.028, needsImage: true },
  ];
  const EXTRA_MODELS = [
    { name: 'Seedream 4.0', kind: 'image' }, { name: 'P-Image', kind: 'image' }, { name: 'WAN 2.6 Image', kind: 'image' },
    { name: 'Vidu Q3', kind: 'video' }, { name: 'Seedance 2.5', kind: 'video' },
  ];
  const KIND_ICON = { image: 'i-image', video: 'i-video', voice: 'i-wave', '3d': 'i-cube' };
  const KIND_NAME = { image: ['图像', 'Image'], video: ['视频', 'Video'], voice: ['语音', 'Voice'], '3d': ['3D', '3D'] };
  const GPUS = [
    { name: 'RTX 2000 Ada', vram: 16, list: 0.17, rate: 0.12 },
    { name: 'RTX A4000', vram: 16, list: 0.19, rate: 0.13 },
    { name: 'RTX A4500', vram: 20, list: 0.25, rate: 0.17 },
    { name: 'RTX 4000 Ada', vram: 20, list: 0.26, rate: 0.18 },
    { name: 'RTX A5000', vram: 24, list: 0.29, rate: 0.2 },
    { name: 'RTX 3090', vram: 24, list: 0.5, rate: 0.35 },
    { name: 'RTX PRO 4000', vram: 24, list: 0.35, rate: 0.24 },
    { name: 'L4', vram: 24, list: 0.43, rate: 0.3 },
    { name: 'A40', vram: 48, list: 0.55, rate: 0.39 },
    { name: 'RTX A6000', vram: 48, list: 0.69, rate: 0.48 },
    { name: 'RTX PRO 4500', vram: 32, list: 0.49, rate: 0.34 },
    { name: 'L40', vram: 48, list: 0.99, rate: 0.69 },
    { name: 'RTX 4090', vram: 24, list: 0.89, rate: 0.62 },
    { name: 'RTX PRO 5000', vram: 48, list: 1.09, rate: 0.76 },
    { name: 'RTX 6000 Ada', vram: 48, list: 1.29, rate: 0.9 },
    { name: 'RTX 5090', vram: 32, list: 1.19, rate: 0.83 },
    { name: 'L40S', vram: 48, list: 1.09, rate: 0.76 },
    { name: 'A100 PCIe', vram: 80, list: 1.64, rate: 1.15 },
    { name: 'A100 SXM', vram: 80, list: 1.79, rate: 1.25 },
    { name: 'RTX PRO 6000', vram: 96, list: 1.99, rate: 1.39 },
    { name: 'RTX PRO 6000 WK', vram: 96, list: 2.09, rate: 1.46 },
    { name: 'H100 PCIe', vram: 80, list: 2.39, rate: 1.67 },
    { name: 'H100 NVL', vram: 94, list: 2.79, rate: 1.95 },
    { name: 'H200 NVL', vram: 143, list: 3.59, rate: 2.51 },
    { name: 'H100 SXM', vram: 80, list: 3.99, rate: 2.79 },
    { name: 'H200 SXM', vram: 141, list: 5.29, rate: 3.7 },
    { name: 'B200', vram: 180, list: 7.99, rate: 5.59 },
    { name: 'B300', vram: 288, list: 8.99, rate: 6.29 },
  ];
  const byName = n => GPUS.find(g => g.name === n);
  const RATE_LIST = ['RTX 4090', 'L40S', 'RTX 5090', 'A100 SXM', 'H100 SXM', 'H200 SXM', 'B200'].map(byName);
  const PAY = [
    { s: 'USDT', px: 1 }, { s: 'USDC', px: 1 }, { s: 'BNB', px: 612.4 }, { s: 'ETH', px: 3410 },
    { s: 'BTCB', px: 98200 }, { s: 'FDUSD', px: 1 }, { s: '$FIGXI', px: 0.042 },
  ];
  const fmt = (n, d = 4) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const money = n => { let t = n.toFixed(4).replace(/0+$/, ''); if (/\.\d?$/.test(t)) t = n.toFixed(2); return '$' + t; };
  const icon = (id, cls = 'ico') => `<svg class="${cls}${id.startsWith('b-') ? ' bico' : ''}"><use href="#${id}"/></svg>`;
  // the maker's mark where we have one, else the kind's icon
  const MAKER = [[/^Qwen/, 'b-qwen'], [/^WAN/, 'b-alibaba'], [/^Seed/, 'b-bytedance'], [/^MiniMax/, 'b-minimax']];
  const modelIco = m => (MAKER.find(([re]) => re.test(m.name)) || [0, KIND_ICON[m.kind]])[1];

  /* ---------------- shared credits balance ---------------- */
  let balance = 24.228;
  function setBalance(v) {
    balance = Math.max(0, v);
    $$('[data-balance]').forEach(el => (el.textContent = fmt(balance)));
    window.FIGXI && window.FIGXI.emit('me');
  }

  /* ---------------- live backend ---------------- */
  // live.cfg comes from /api/config; live.me is the signed-in wallet. Both stay null on a static host.
  const live = { cfg: null, me: null };
  const feat = f => Boolean(live.cfg && live.cfg.features && live.cfg.features[f]);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function api(path, opts = {}) {
    const r = await fetch('/api' + path, {
      method: opts.method || 'GET', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Figxi': '1' },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    let b = null;
    try { b = await r.json(); } catch (e) {}
    if (!r.ok) throw Object.assign(new Error((b && b.error) || 'http_' + r.status), { status: r.status, code: (b && b.error) || 'http_' + r.status });
    return b;
  }
  const ERRORS = {
    insufficient_credits: ['积分不足，请先充值', 'Not enough credits. Top up first'],
    empty_prompt: ['请先写提示词', 'Write a prompt first'],
    prompt_too_long: ['提示词太长了', 'That prompt is too long'],
    need_image: ['请先选一张图片', 'Pick an image first'],
    image_too_large: ['图片不能超过 4 MB', 'The image must be under 4 MB'],
    too_many_running: ['同时最多 3 个任务，请稍等', 'Up to 3 jobs at a time. Wait for one to finish'],
    provider_unavailable: ['模型服务暂时不可用，积分已退回', 'The model service is unavailable. Your credits were returned'],
    provider_error: ['生成失败，积分已退回', 'The output failed. Your credits were returned'],
    safety_filter: ['内容被安全过滤拦截，积分已退回', 'Blocked by the safety filter. Your credits were returned'],
    rejected: ['模型拒绝了这个请求，积分已退回', 'The model rejected this request. Your credits were returned'],
    no_output: ['没有生成结果，积分已退回', 'No output came back. Your credits were returned'],
    timeout: ['生成超时，积分已退回', 'The output timed out. Your credits were returned'],
    signed_out: ['请重新连接钱包', 'Connect your wallet again'],
    slow_down: ['请求太频繁，请稍后再试', 'Too many requests. Try again shortly'],
    bad_tx: ['交易哈希格式不对', 'That is not a transaction hash'],
    tx_taken: ['这笔交易已被另一个钱包领取', 'Another wallet already claimed this transaction'],
    tx_failed: ['这笔交易在链上失败了', 'That transaction failed on chain'],
    not_a_deposit: ['这笔交易不是从你的钱包转入收款地址的', 'That transaction is not a transfer from your wallet to the deposit address'],
    below_minimum: ['低于最低充值金额', 'Below the minimum top-up'],
    chain_unavailable: ['暂时读不到 BNB Chain，请稍后再试', 'BNB Chain could not be read. Try again shortly'],
    not_configured: ['这个功能还没有开放', 'This is not switched on yet'],
    price_unavailable: ['暂时拿不到 ZEC 价格，请稍后再试', 'The ZEC price is unavailable. Try again shortly'],
    too_many_invoices: ['最多同时 3 张未付账单', 'Up to 3 open invoices at a time'],
  };
  const errText = code => L(...(ERRORS[code] || ['出错了，请重试', 'Something went wrong. Try again']));

  /* ---------------- renderers ---------------- */
  function modelRow(m, as = 'div') {
    return `<${as} class="list-row" data-model="${m.id}">${icon(modelIco(m))}<div class="nm"><b>${m.name}</b><small>${L(...m.unit)}</small></div><div class="pr"><s>${money(m.list)}</s>${money(m.price)}</div></${as}>`;
  }
  function gpuRow(g, as = 'div') {
    return `<${as} class="list-row" data-gpu="${g.name}">${icon('b-nvidia')}<div class="nm"><b>${g.name}</b><small>${g.vram} GB VRAM</small></div><div class="pr"><s>${money(g.list)}</s>${money(g.rate)} <small>/ hr</small></div></${as}>`;
  }
  let selGpu = 'H100 SXM';
  let showAllGpus = false;
  function renderAll() {
    $$('[data-model-list]').forEach(el => (el.innerHTML = MODELS.map(m => modelRow(m)).join('')));
    $$('[data-gpu-list="static"]').forEach(el => (el.innerHTML = RATE_LIST.map(g => gpuRow(g)).join('')));
    $$('[data-gpu-list="pick"]').forEach(el => {
      el.innerHTML = RATE_LIST.map(g => gpuRow(g, 'button')).join('');
      $$('button', el).forEach(b => b.classList.toggle('sel', b.dataset.gpu === selGpu));
    });
    $$('[data-gpu-list="mini"]').forEach(el => (el.innerHTML = RATE_LIST.slice(0, 4).map(g => gpuRow(g)).join('')));

    // model select
    const sel = $('#modelSel');
    const cur = sel.value || 'flux-schnell';
    const pickable = MODELS.filter(m => feat('outputs') || m.kind === 'image');
    sel.innerHTML = ['image', 'video', 'voice', '3d'].map(k => {
      const ms = pickable.filter(m => m.kind === k);
      return ms.length ? `<optgroup label="${L(...KIND_NAME[k])}">${ms.map(m => `<option value="${m.id}">${m.name}</option>`).join('')}</optgroup>` : '';
    }).join('');
    sel.value = pickable.some(m => m.id === cur) ? cur : pickable[0].id;
    updatePrice();

    // jobs list in earn tab
    $('[data-job-list]').innerHTML = [
      ['Stable Diffusion 1.5', 'i-image', ['图像 · 512 × 512 · 20 步', 'Image · 512 × 512 · 20 steps'], 0.004],
      ['SDXL', 'i-image', ['图像 · 1024 × 1024 · 25 步', 'Image · 1024 × 1024 · 25 steps'], 0.012],
      ['FLUX.1 [schnell]', 'i-image', ['图像 · 1024 × 1024 · 4 步', 'Image · 1024 × 1024 · 4 steps'], 0.004],
      ['Qwen2.5 7B', 'i-terminal', ['文本 · 1,000 tokens', 'Text · 1,000 tokens'], 0.004],
      ['Qwen2.5 14B', 'i-terminal', ['文本 · 1,000 tokens', 'Text · 1,000 tokens'], 0.008],
    ].map(([n, ic, u, p], i) => `<div class="list-row" data-job="${i}">${icon(ic)}<div class="nm"><b>${n}</b><small>${L(...u)}</small></div><div class="pr"><b style="font-weight:500">${p.toFixed(3)}</b><br><small data-job-st>${L('等待节点', 'waiting for a node')}</small></div></div>`).join('');

    // pay chips
    $('[data-pay-chips]').innerHTML = PAY.map(p => `<button class="chip" aria-pressed="${p.s === payPick}" data-pay="${p.s}">${p.s}</button>`).join('');
    renderPay();
    renderRoute();

    // marquee
    const gpuItems = GPUS.map(g => `<div class="mq-item"><span class="mq-ico">${icon('b-nvidia')}</span><span><b>${g.name}</b><small>${g.vram} GB VRAM</small></span></div>`).join('');
    const mItems = [...MODELS, ...EXTRA_MODELS].map(m => `<div class="mq-item"><span class="mq-ico">${icon(modelIco(m))}</span><span><b>${m.name}</b><small>${L(...KIND_NAME[m.kind])}</small></span></div>`).join('') +
      `<div class="mq-item mq-pay"><span class="mq-ico">${icon('b-tether')}</span><b>USDT</b></div>` +
      `<div class="mq-item mq-pay"><span class="mq-ico">${icon('i-dollar')}</span><b>USDC</b></div>` +
      `<div class="mq-item mq-pay"><span class="mq-ico mq-bnb">${icon('b-bnbchain')}</span><b>BNB Chain</b></div>` +
      `<div class="mq-item mq-pay"><span class="mq-ico">${icon('b-bnb')}</span><b>BNB</b></div>` +
      `<div class="mq-item mq-pay"><span class="mq-ico">${icon('b-zcash')}</span><b>ZEC</b></div>` +
      `<div class="mq-item mq-pay"><span class="mq-402">402</span></div>`;
    $('[data-mq="gpus"]').innerHTML = gpuItems + gpuItems;
    $('[data-mq="models"]').innerHTML = mItems + mItems;

    // catalog cells
    const cellG = (showAllGpus ? GPUS : ['RTX 3090', 'RTX 4090', 'L40S', 'RTX 5090', 'A100 SXM', 'H100 SXM', 'H200 SXM', 'B200', 'B300'].map(byName));
    $('[data-gpu-cells]').innerHTML = cellG.map(g => `<div class="cell">${icon('b-nvidia')}<b>${g.name}</b><small><s>${money(g.list)}</s> <em>${money(g.rate)}</em> / hr · ${g.vram} GB</small></div>`).join('');
    $('#allGpusLbl').textContent = showAllGpus ? L('收起', 'Show fewer') : L(`全部 ${GPUS.length} 款 GPU`, `All ${GPUS.length} GPUs`);
    $('[data-model-cells]').innerHTML = MODELS.map(m => `<div class="cell">${icon(modelIco(m))}<b>${m.name}</b><small>${L(...KIND_NAME[m.kind])} · <s>${money(m.list)}</s> <em>${money(m.price)}</em></small></div>`).join('') +
      `<div class="cell">${icon('b-tether')}<b>USDT</b></div><div class="cell">${icon('b-bnbchain')}<b>BNB Chain</b></div><div class="cell">${icon('b-zcash')}<b>Zcash</b></div><div class="cell"><span class="big-mark" style="margin-bottom:14px">402</span><b>HTTP 402</b></div>`;

    renderKinds();
    renderPrompts();
    renderFeeSplit();
    renderHours();
    renderCardSel();
    renderQ();
    renderJobCard();
    $('#budgetCap').textContent = `${fmt(budgetSpent, 2)} ${L('/ 50 积分', 'of 50 credits')}`;
    renderInst();
    renderNode();
    setBalance(balance);
  }

  /* ---------------- menus ---------------- */
  const items = $$('[data-menu]');
  let closeT;
  const closeAll = except => items.forEach(i => { if (i !== except) { i.classList.remove('open'); $('.nav-btn', i).setAttribute('aria-expanded', 'false'); } });
  items.forEach(item => {
    const btn = $('.nav-btn', item);
    const open = () => { clearTimeout(closeT); closeAll(item); item.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); };
    item.addEventListener('mouseenter', () => matchMedia('(hover: hover)').matches && open());
    item.addEventListener('mouseleave', () => { closeT = setTimeout(() => closeAll(), 120); });
    btn.addEventListener('click', () => (item.classList.contains('open') ? closeAll() : open()));
  });
  document.addEventListener('click', e => { if (!e.target.closest('[data-menu]')) closeAll(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeAll(); closeSheet(); closeModal(); } });
  $$('.pop a').forEach(a => a.addEventListener('click', () => closeAll()));

  // mobile sheet
  const openSheet = () => document.body.classList.add('sheet-open');
  const closeSheet = () => document.body.classList.remove('sheet-open');
  $$('[data-sheet-open]').forEach(b => b.addEventListener('click', openSheet));
  $$('[data-sheet-close]').forEach(b => b.addEventListener('click', closeSheet));
  $$('.sheet a').forEach(a => a.addEventListener('click', closeSheet));

  /* ---------------- tabs ---------------- */
  function setTab(name) {
    $$('.tab').forEach(t => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
    $$('.pane').forEach(p => p.classList.toggle('on', p.dataset.pane === name));
    if (name === 'agents') playLog($('#agentLog'));
  }
  $$('.tab').forEach(t => t.addEventListener('click', () => setTab(t.dataset.tab)));
  $('.tabs').addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const tabs = $$('.tab'); const i = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true');
    const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length]; n.focus(); setTab(n.dataset.tab);
  });
  document.addEventListener('click', e => {
    const go = e.target.closest('[data-tab-go]');
    if (go) { setTab(go.dataset.tabGo); e.preventDefault(); $('#demo').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); }
    const k = e.target.closest('[data-kind-go]');
    if (k) setKind(k.dataset.kindGo);
  });

  /* ---------------- models pane: make an image ---------------- */
  // the make card follows the chosen model's kind
  const MAKE_TEXT = {
    image: [['生成一张图', 'Make an image'], ['提示词', 'Prompt'], ['生成图像', 'Make image']],
    video: [['生成一段视频', 'Make a video'], ['提示词', 'Prompt'], ['生成视频', 'Make video']],
    voice: [['生成语音', 'Make speech'], ['要朗读的文本', 'Text to read'], ['生成语音', 'Make speech']],
    '3d': [['生成 3D 资产', 'Make a 3D asset'], ['上传一张图片', 'Upload an image'], ['生成 3D', 'Make 3D']],
  };
  const setText = (el, zh, en) => { if (!el) return; el.dataset.zh = zh; el.dataset.en = en; el.innerHTML = L(zh, en); };
  function updatePrice() {
    const m = MODELS.find(x => x.id === $('#modelSel').value) || MODELS[0];
    $('#modelPrice').innerHTML = `<s>${money(m.list)}</s> ${money(m.price)}${m.perChars ? ` <small>/ 1k ${L('字符', 'chars')}</small>` : ''}`;
    const [t, l, b] = MAKE_TEXT[m.kind];
    setText($('#makeTitle'), ...t);
    setText($('#promptLabel'), ...l);
    if (!making) setText($('#makeBtn span'), ...b);
    $('#prompt').hidden = Boolean(m.needsImage);
    $('#imgPick').hidden = !m.needsImage;
  }
  $('#modelSel').addEventListener('change', updatePrice);
  let making = false;
  $('#makeBtn').addEventListener('click', () => {
    if (feat('outputs')) return makeLive();
    if (making) return;
    const m = MODELS.find(x => x.id === $('#modelSel').value) || MODELS[0];
    if (balance < m.price) { toast(L('积分不足', 'Not enough credits')); return; }
    making = true;
    const btn = $('#makeBtn'); btn.disabled = true;
    btn.innerHTML = `${icon('i-loader', 'ico spin')}<span>${L('生成中…', 'Making…')}</span>`;
    const out = $('#output'); out.classList.add('on');
    out.insertAdjacentHTML('beforeend', '<div class="shimmer"></div>');
    $('#outTag').textContent = '';
    setTimeout(() => {
      $('#outMedia').innerHTML = ''; out.classList.remove('media');
      paintOutput($('#prompt').value);
      $('.shimmer', out)?.remove();
      setBalance(balance - m.price);
      $$(`[data-credits-card] [data-model="${m.id}"]`).forEach(r => { r.classList.remove('flash'); void r.offsetWidth; r.classList.add('flash'); });
      $('#outTag').textContent = `${L('演示输出', 'Demo output')} · −${money(m.price)}`;
      btn.disabled = false; btn.innerHTML = `<span>${L('再生成一张', 'Make another')}</span>`; making = false;
    }, 1600);
  });
  const readDataUrl = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
  $('#imgIn').addEventListener('change', () => {
    const f = $('#imgIn').files[0];
    $('#imgName').textContent = f ? f.name : L('选择 PNG、JPG 或 WebP，最大 4 MB', 'PNG, JPG or WebP, up to 4 MB');
  });
  function showMedia(job) {
    const out = $('#output'), box = $('#outMedia'), url = job.output.url;
    const safe = /^https:\/\//.test(url) ? url : '';
    if (!safe) return;
    const kind = job.kind;
    box.innerHTML = kind === 'image' ? `<img alt="" src="${safe}">`
      : kind === 'video' ? `<video src="${safe}" controls autoplay loop muted playsinline></video>`
      : kind === 'voice' ? `<div class="out-audio">${icon('i-wave')}<audio src="${safe}" controls autoplay></audio></div>`
      : `<div class="out-audio">${icon('i-cube')}<span>${L('3D 模型已生成', '3D model ready')} · GLB</span></div>`;
    box.insertAdjacentHTML('beforeend', `<a class="out-open" href="${safe}" target="_blank" rel="noopener">${L('打开文件', 'Open file')}${icon('i-ext', 'ico ext')}</a>`);
    out.classList.add('on', 'media');
  }
  async function makeLive() {
    if (making) return;
    if (!live.me) { toast(L('先连接钱包登录', 'Connect your wallet to sign in first')); openModal(); return; }
    const m = MODELS.find(x => x.id === $('#modelSel').value) || MODELS[0];
    const prompt = $('#prompt').value.trim();
    let image;
    if (m.needsImage) {
      const f = $('#imgIn').files[0];
      if (!f) { toast(errText('need_image')); return; }
      if (f.size > 4 * 1024 * 1024) { toast(errText('image_too_large')); return; }
      image = await readDataUrl(f);
    } else if (!prompt) { toast(errText('empty_prompt')); return; }
    making = true;
    const btn = $('#makeBtn'); btn.disabled = true;
    btn.innerHTML = `${icon('i-loader', 'ico spin')}<span>${L('生成中…', 'Making…')}</span>`;
    const out = $('#output'); out.classList.add('on');
    $('#outMedia').innerHTML = '';
    out.classList.remove('media');
    out.insertAdjacentHTML('beforeend', '<div class="shimmer"></div>');
    $('#outTag').textContent = L('排队中', 'Queued');
    try {
      const r = await api('/jobs', { method: 'POST', body: { model: m.id, prompt, image } });
      setBalance(r.credits);
      let j = r.job;
      const t0 = Date.now();
      while ((j.status === 'queued' || j.status === 'running') && Date.now() - t0 < 15 * 60 * 1000) {
        $('#outTag').textContent = `${L('生成中', 'Making')} · ${Math.round((Date.now() - t0) / 1000)}s`;
        await sleep(2000);
        const p = await api('/jobs/' + j.id);
        j = p.job; setBalance(p.credits);
      }
      if (j.status === 'done') {
        showMedia(j);
        $('#outTag').textContent = `${m.name} · ${j.free ? L('持币免费', 'Free for holders') : '−' + money(j.cost)}`;
        $$(`[data-credits-card] [data-model="${m.id}"]`).forEach(x => { x.classList.remove('flash'); void x.offsetWidth; x.classList.add('flash'); });
      } else if (j.status === 'failed') {
        toast(errText(j.error)); $('#outTag').textContent = L('失败 · 已退款', 'Failed · refunded'); out.classList.remove('on');
      } else {
        toast(L('还在生成，稍后在账户里查看', 'Still making. Check it later in your account'));
      }
    } catch (e) {
      toast(errText(e.code));
      out.classList.remove('on');
      if (e.code === 'insufficient_credits') openTopup();
      if (e.status === 401) { setSignedOut(); openModal(); }
    } finally {
      $('.shimmer', out)?.remove();
      making = false; btn.disabled = false;
      btn.innerHTML = '<span></span>';
      setText($('#makeBtn span'), ...MAKE_TEXT[m.kind][2]);
    }
  }
  // a procedural "render": seeded by the prompt, in the foil palette
  function paintOutput(text, c = $('#outCanvas')) {
    const x = c.getContext('2d'), W = c.width, H = c.height;
    let s = [...text].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) || 1;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const cols = ['#e2561f', '#ffb48a', '#f1ede6', '#9fb1b8', '#c2410c'];
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#f4f2ee'); g.addColorStop(1, '#dcd8d2'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(120,115,110,${0.05 + rnd() * 0.08})`; x.beginPath(); x.moveTo(rnd() * W, rnd() * H); x.bezierCurveTo(rnd() * W, rnd() * H, rnd() * W, rnd() * H, rnd() * W, rnd() * H); x.stroke(); }
    // a card in isometric-ish perspective
    const cx = W / 2 + (rnd() - 0.5) * 60, cy = H / 2 + 20, w = 300, h = 90, d = 50;
    x.save(); x.translate(cx, cy); x.rotate(-0.18 + rnd() * 0.08);
    x.fillStyle = 'rgba(0,0,0,.18)'; x.filter = 'blur(14px)'; x.fillRect(-w / 2 + 10, h / 2, w, 20); x.filter = 'none';
    x.fillStyle = '#2f3037'; x.fillRect(-w / 2, -h / 2, w, h);
    x.fillStyle = '#212126'; x.beginPath(); x.moveTo(-w / 2, -h / 2); x.lineTo(-w / 2 + d, -h / 2 - d * .6); x.lineTo(w / 2 + d, -h / 2 - d * .6); x.lineTo(w / 2, -h / 2); x.fill();
    const fg = x.createLinearGradient(-w / 2, 0, w / 2, 0); cols.forEach((c2, i) => fg.addColorStop(i / 4, c2)); x.fillStyle = fg; x.globalAlpha = .9; x.fillRect(-w / 2 + 12, -h / 2 + 12, w - 24, 10); x.globalAlpha = 1;
    for (let f = 0; f < 2; f++) { const fx = -w / 2 + 70 + f * 140; x.strokeStyle = '#5e5f6e'; x.lineWidth = 2; x.beginPath(); x.arc(fx, 8, 30, 0, 7); x.stroke(); for (let b = 0; b < 9; b++) { x.beginPath(); x.moveTo(fx, 8); x.lineTo(fx + Math.cos(b * .7 + rnd()) * 28, 8 + Math.sin(b * .7) * 28); x.stroke(); } }
    x.restore();
    const sh = x.createRadialGradient(W * .3, H * .2, 10, W * .3, H * .2, 300); sh.addColorStop(0, 'rgba(255,255,255,.35)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = sh; x.fillRect(0, 0, W, H);
  }

  /* ---------------- rental pane: a live instance ---------------- */
  let instOn = true, instSecs = 742, instCost = 0.8224, inst2On = true, inst2Secs = 742, inst2Cost = 0.8224;
  const hms = s => [s / 3600, (s % 3600) / 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':');
  function renderInst() {
    const g = byName(selGpu);
    $('#instGpu').textContent = g.name;
    $('#instRate').innerHTML = `<s>${money(g.list)}</s> ${money(g.rate)} <small>/ hr</small>`;
    $('#instElapsed').textContent = hms(instSecs);
    $('#instCost').innerHTML = `${fmt(instCost)} ${L('积分', 'credits')}`;
    $('#instState').textContent = instOn ? L('实例运行中', 'Instance running') : L('实例已停止', 'Instance stopped');
    $('#instDot').classList.toggle('live', instOn);
    $('#instBtn').innerHTML = `<span>${instOn ? L('停止实例', 'Stop instance') : L('启动实例', 'Start instance')}</span>`;
    $('#inst2Elapsed').textContent = hms(inst2Secs);
    $('#inst2Cost').textContent = `${fmt(inst2Cost)} ${L('积分', 'credits')}`;
    $('#inst2State').textContent = inst2On ? L('实例运行中', 'Instance running') : L('实例已停止', 'Instance stopped');
    $('#inst2Btn').innerHTML = `<span>${inst2On ? L('停止实例', 'Stop instance') : L('启动实例', 'Start instance')}</span>`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-gpu-list="pick"] button');
    if (!b) return;
    selGpu = b.dataset.gpu; instSecs = 0; instCost = 0; instOn = true;
    $$('[data-gpu-list="pick"] button').forEach(x => x.classList.toggle('sel', x === b));
    renderInst();
  });
  $('#instBtn').addEventListener('click', () => { instOn = !instOn; renderInst(); });
  $('#inst2Btn').addEventListener('click', () => { inst2On = !inst2On; renderInst(); });
  setInterval(() => {
    if (instOn) { instSecs++; instCost += byName(selGpu).rate / 3600; }
    if (inst2On) { inst2Secs++; inst2Cost += 2.79 / 3600; }
    renderInst();
  }, 1000);

  /* ---------------- earn pane: a node taking jobs ---------------- */
  let nodeOn = false, nodeJobs = 1284, nodeEarn = 0, nodeT, nodeCur = -1;
  const JOB_PAY = [0.004, 0.012, 0.004, 0.004, 0.008];
  const JOB_NAME = ['Stable Diffusion 1.5', 'SDXL', 'FLUX.1 [schnell]', 'Qwen2.5 7B', 'Qwen2.5 14B'];
  function renderNode() {
    $('#nodeState').textContent = nodeOn ? L('节点在线', 'Node online') : L('节点已暂停', 'Node paused');
    $('#nodeDot').classList.toggle('live', nodeOn);
    $('#nodeJobs').textContent = nodeJobs.toLocaleString('en-US');
    $('#nodeEarn').textContent = nodeEarn.toFixed(3);
    $('#nodeBtn').innerHTML = `<span>${nodeOn ? L('暂停节点', 'Pause node') : L('启动节点', 'Start node')}</span>`;
    $('#nodeBtn').className = 'btn ' + (nodeOn ? 'btn-ghost' : 'btn-primary');
    $('#nodeNow').textContent = nodeCur < 0 ? L('暂无，等待下一个任务', 'Nothing, waiting for the next job') : `${JOB_NAME[nodeCur]} · ${L('运行中', 'running')}`;
    $$('[data-job]').forEach(r => { const st = $('[data-job-st]', r); st.textContent = !nodeOn ? L('等待节点', 'waiting for a node') : (+r.dataset.job === nodeCur ? L('在你的节点上运行', 'running on your node') : L('排队中', 'queued')); });
  }
  function nodeTick() {
    if (!nodeOn) return;
    if (nodeCur >= 0) { nodeJobs++; nodeEarn += JOB_PAY[nodeCur] * 0.8; const r = $(`[data-job="${nodeCur}"]`); r && (r.classList.remove('flash'), void r.offsetWidth, r.classList.add('flash')); }
    nodeCur = Math.floor(Math.random() * JOB_PAY.length);
    renderNode();
    nodeT = setTimeout(nodeTick, 1400 + Math.random() * 1200);
  }
  $('#nodeBtn').addEventListener('click', () => { nodeOn = !nodeOn; clearTimeout(nodeT); nodeCur = -1; renderNode(); if (nodeOn) nodeT = setTimeout(nodeTick, 500); });

  /* ---------------- routing pane ---------------- */
  let payPick = 'USDT';
  function renderPay() {
    const p = PAY.find(x => x.s === payPick);
    $('#payIn').innerHTML = `${p.s} → ${L('积分', 'credits')}`;
    $('#payNote').textContent = p.px === 1 ? L(`1 ${p.s} 购买 1 积分`, `1 ${p.s} buys 1 credit`) : L(`经 PancakeSwap 兑换成 USDT，1 ${p.s} ≈ ${p.px} 积分`, `Swapped to USDT on PancakeSwap, 1 ${p.s} ≈ ${p.px} credits`);
    $('#payRate').textContent = (p.px / 0.7).toLocaleString('en-US', { maximumFractionDigits: 4 }) + ' ×';
    $('#payRate').title = L('上线 7 折后的有效购买力', 'Effective buying power with 30% off');
  }
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-pay]'); if (!c) return;
    payPick = c.dataset.pay; $$('[data-pay]').forEach(x => x.setAttribute('aria-pressed', String(x === c))); renderPay();
  });
  const cheapestFor = gb => GPUS.filter(g => g.vram >= gb).sort((a, b) => a.rate - b.rate)[0] || GPUS[GPUS.length - 1];
  function renderRoute() {
    const v = +$('#vramRange').value, g = cheapestFor(v);
    $('#vramNeed').textContent = v + ' GB';
    $('#routePick').innerHTML = `${icon('b-nvidia')}<div class="nm"><b>${g.name}</b><small>${g.vram} GB VRAM</small></div><div class="pr"><s>${money(g.list)}</s> <b style="display:inline">${money(g.rate)}</b> <small>/ hr</small></div>`;
  }
  $('#vramRange').addEventListener('input', renderRoute);

  /* ---------------- agents pane ---------------- */
  function playLog(box) {
    if (!box) return;
    const lines = $$('.ln', box); lines.forEach(l => l.classList.remove('on'));
    lines.forEach((l, i) => setTimeout(() => l.classList.add('on'), reduce ? 0 : 250 + i * 550));
  }
  let agentOn = true, agentSpent = 12.4;
  setInterval(() => {
    if (!agentOn) return;
    agentSpent = agentSpent >= 49 ? 12.4 : agentSpent + 0.0028 * 40;
    $('#agentSpent').textContent = fmt(agentSpent, 2);
    $('#agentBar').style.width = (agentSpent / 50 * 100) + '%';
  }, 1800);
  $('#agentBtn').addEventListener('click', () => {
    agentOn = !agentOn;
    $('#agentBtn').innerHTML = `<span>${agentOn ? L('停止这个智能体', 'Stop this agent') : L('恢复这个智能体', 'Resume this agent')}</span>`;
    $('#agentBtn').classList.toggle('btn-danger', agentOn);
  });

  /* ---------------- hero art: three stacked GPUs (texel hero geometry, 1024 x 1039 canvas units) ---------------- */
  function heroArt() {
    // card frame: a along the length (0 = bracket end), b across (0 = near side), z up; units in mm-ish
    const LEN = 300, WID = 110, TH = 40;
    const AX = [420 / LEN, -200 / LEN], BX = [-230 / WID, -105 / WID], ZX = [0, -110 / TH];
    const f1 = n => n.toFixed(1);
    function card(oy, idx, foil) {
      const O = [425, oy];
      const P = (a, b, z) => [O[0] + a * AX[0] + b * BX[0] + z * ZX[0], O[1] + a * AX[1] + b * BX[1] + z * ZX[1]];
      const pts = arr => arr.map(p => P(...p).map(f1).join(',')).join(' ');
      const pl = (arr, cls, extra = '') => `<polygon class="${cls}" points="${pts(arr)}" ${extra}/>`;
      const ln = (p, q, cls = 'hl') => { const A = P(...p), B = P(...q); return `<line class="${cls}" x1="${f1(A[0])}" y1="${f1(A[1])}" x2="${f1(B[0])}" y2="${f1(B[1])}"/>`; };
      const ring = (ca, cb, z, r, n = 48) => pts(Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2; return [ca + Math.cos(t) * r, cb + Math.sin(t) * r, z]; }));
      // rounded outline in the top plane (far end chamfered like the reference)
      // round each corner of a flat outline: a short quadratic curve through the corner, sampled
      const round = (arr, r) => arr.flatMap((P, i) => {
        const A = arr[(i + arr.length - 1) % arr.length], B = arr[(i + 1) % arr.length];
        const u = (Q) => { const d = Math.hypot(Q[0] - P[0], Q[1] - P[1]); const k = Math.min(r, d / 2) / d; return [P[0] + (Q[0] - P[0]) * k, P[1] + (Q[1] - P[1]) * k, P[2]]; };
        const S = u(A), E = u(B);
        return [0, .25, .5, .75, 1].map(t => [0, 1, 2].map(j => (1 - t) * (1 - t) * S[j] + 2 * (1 - t) * t * P[j] + t * t * E[j]));
      });
      const ch = 16, CA = 33, CB = 23, top = z => round([[0, 0, z], [LEN, 0, z], [LEN, WID - CB, z], [LEN - CA, WID, z], [0, WID, z]], 7);
      let s = `<g class="slab slab-${idx}">`;
      // hidden (back) edges
      s += pl(top(0), 'hb', 'fill="none"');
      s += ln([0, WID, 0], [0, WID, TH], 'hb') + ln([LEN, WID - CB, 0], [LEN, WID - CB, TH], 'hb') + ln([LEN - CA, WID, 0], [LEN - CA, WID, TH], 'hb');
      // faces: near side, far end, bracket end, top
      s += pl([[0, 0, 0], [LEN, 0, 0], [LEN, 0, TH], [0, 0, TH]], foil ? 'face foil-face' : 'face', foil ? 'fill="url(#heroFoil)"' : '');
      if (foil) s += pl([[0, 0, 0], [LEN, 0, 0], [LEN, 0, TH], [0, 0, TH]], 'grain', 'filter="url(#heroGrain)"');
      s += pl([[LEN, 0, 0], [LEN, WID - CB, 0], [LEN, WID - CB, TH], [LEN, 0, TH]], 'face');
      s += pl([[0, 0, 0], [0, WID, 0], [0, WID, TH], [0, 0, TH]], 'face' + (foil ? ' strong' : ''));
      s += pl(top(TH), 'face top');
      // the shroud's rounded lip: a second outline just under the top edge
      s += ln([0, 0, TH - 3], [LEN, 0, TH - 3]) + ln([LEN, 0, TH - 3], [LEN, WID - CB, TH - 3]);
      // shell thickness: doubled bottom and vertical edges on the visible faces, like the reference
      s += ln([0, 0, 3], [LEN, 0, 3]) + ln([LEN, 0, 3], [LEN, WID - CB, 3]);
      s += ln([3, 0, 0], [3, 0, TH]) + ln([LEN - 3, 0, 0], [LEN - 3, 0, TH]) + ln([LEN, 3, 0], [LEN, 3, TH]);
      s += pl([[3, 3, TH], [LEN - 3, 3, TH], [LEN - 3, WID - CB - 1, TH], [LEN - CA - 1, WID - 3, TH], [3, WID - 3, TH]], 'hl soft', 'fill="none"');
      // top shroud: inset outline, panels and facets
      const tz = TH;
      s += pl(round([[8, 8, tz], [LEN - 8, 8, tz], [LEN - 8, WID - CB - 3, tz], [LEN - CA - 3, WID - 8, tz], [8, WID - 8, tz]], 6), 'hl', 'fill="none"');
      s += pl(round([[18, 16, tz], [124, 16, tz], [146, 55, tz], [124, 94, tz], [18, 94, tz]], 9), 'hl', 'fill="none"');
      s += pl(round([[148, 16, tz], [196, 16, tz], [170, 46, tz]], 6), 'hl', 'fill="none"');
      s += pl(round([[148, 94, tz], [196, 94, tz], [170, 64, tz]], 6), 'hl', 'fill="none"');
      s += pl(round([[200, 26, tz], [200, 84, tz], [178, 55, tz]], 6), 'hl', 'fill="none"');
      // fan housing: a rounded frame around the rotor
      s += pl(round([[198, 8, tz], [LEN - 10, 8, tz], [LEN - 10, WID - CB - 4, tz], [LEN - CA - 4, WID - 8, tz], [198, WID - 8, tz]], 14), 'hl soft', 'fill="none"');
      // fan
      const fa = 248, fb = 55;
      s += `<polygon class="hl" fill="none" points="${ring(fa, fb, tz, 46)}"/><polygon class="hl" fill="none" points="${ring(fa, fb, tz, 43, 64)}"/><polygon class="hl soft" fill="none" points="${ring(fa, fb, tz, 39)}"/>`;
      if (foil) s += `<polygon class="hub-glow" points="${ring(fa, fb, tz, 16)}" fill="url(#heroHub)"/>`;
      s += `<polygon class="hl" fill="none" points="${ring(fa, fb, tz, 14, 40)}"/><polygon class="hl" fill="none" points="${ring(fa, fb, tz, 11, 32)}"/><polygon class="hl soft" fill="none" points="${ring(fa, fb, tz, 6, 24)}"/>`;
      const pol = (r, t) => P(fa + Math.cos(t) * r, fb + Math.sin(t) * r, tz).map(f1);
      for (let k = 0; k < 9; k++) {
        const t = k / 9 * Math.PI * 2;
        s += `<path class="hl blade" d="M${pol(14, t)} Q${pol(29, t + .32)} ${pol(39, t + .98)} Q${pol(32, t + .78)} ${pol(14, t + .42)} Z"/>`;
      }
      // heatsink fins at the far end
      for (let k = 0; k < 14; k++) { const bb = 14 + k * 6; s += ln([LEN - 6, bb, tz], [LEN - 1, bb, tz], 'hl soft'); }
      // near side: PCIe fingers along the top edge, vent grille, end fins
      [[20, 43], [47, 132]].forEach(([a0, a1]) => {
        s += pl([[a0, 0, TH + 4], [a1, 0, TH + 4], [a1, 6, TH + 4], [a0, 6, TH + 4]], 'face pcie');
        s += pl([[a0, 0, TH], [a1, 0, TH], [a1, 0, TH + 4], [a0, 0, TH + 4]], 'face pcie');
        for (let aa = a0 + 2; aa < a1 - 1; aa += 2.6) s += ln([aa, 0, TH + .6], [aa, 0, TH + 3.4], 'hl soft');
      });
      s += pl([[168, 0, 4], [228, 0, 4], [228, 0, TH - 4], [168, 0, TH - 4]], foil ? 'hl on-foil' : 'hl', 'fill="none"');
      for (let k = 0; k < 20; k++) { const aa = 171 + k * 2.9; s += ln([aa, 0, 6], [aa, 0, TH - 6], foil ? 'hl on-foil' : 'hl soft'); }
      // bracket: thin plate proud of the end, plus the folded tab
      s += pl([[-3, -2, 0], [-3, WID + 6, 0], [-3, WID + 6, TH + 3], [-3, -2, TH + 3]], 'face bracket' + (foil ? ' strong' : ''));
      s += pl([[-3, -2, 0], [0, -2, 0], [0, -2, TH + 3], [-3, -2, TH + 3]], 'face bracket' + (foil ? ' strong' : ''));
      s += pl([[-6, WID + 2, 4], [-3, WID + 2, 4], [-3, WID + 2, TH + 1], [-6, WID + 2, TH + 1]], 'face bracket');
      s += pl([[-6, WID + 2, 4], [-6, WID + 6, 4], [-6, WID + 6, TH + 1], [-6, WID + 2, TH + 1]], 'face bracket');
      s += pl([[-3, -2, TH + 3], [-3, 10, TH + 3], [-3, 10, TH + 9], [-3, 2, TH + 9]], 'face bracket');
      s += `<polygon class="hl" fill="none" points="${pts(Array.from({ length: 20 }, (_, i) => { const t = i / 20 * Math.PI * 2; return [-3, 5 + Math.cos(t) * 1.8, TH + 6 + Math.sin(t) * 1.8]; }))}"/>`;
      // display ports and vent slots on the bracket
      [[92, 80], [72, 60], [52, 40], [32, 18]].forEach(([b1, b0], k) => {
        s += pl([[-3, b1, TH - 7], [-3, b0, TH - 7], [-3, b0, TH - 13], [-3, b1, TH - 13]], 'hl', 'fill="none"' + (k === 3 ? ' stroke-linejoin="round"' : ''));
      });
      for (let k = 0; k < 12; k++) { const bb = 20 + k * 6.4; s += ln([-3, bb, 3], [-3, bb, TH - 18], 'hl soft'); }
      return s + '</g>';
    }
    const [x0, y0] = [425, 678], [x1, y1] = [845, 478];
    $('#heroArt').innerHTML = `<svg viewBox="0 0 1024 1039" preserveAspectRatio="xMidYMid meet" role="img" aria-label="GPU stack">
      <defs>
        <linearGradient id="heroFoil" gradientUnits="userSpaceOnUse" x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"><stop offset="0" stop-color="#9fb1b8"/><stop offset=".3" stop-color="#f1ede6"/><stop offset=".52" stop-color="#ffb48a"/><stop offset=".78" stop-color="#f07a45"/><stop offset="1" stop-color="#e2561f"/></linearGradient>
        <radialGradient id="heroHub"><stop offset="0" stop-color="#e2561f" stop-opacity=".55"/><stop offset="1" stop-color="#ffb48a" stop-opacity=".25"/></radialGradient>
        <filter id="heroGrain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .8 -.15"/><feComposite in2="SourceGraphic" operator="in"/></filter>
      </defs>
      ${card(860, 1, false)}${card(678, 2, true)}${card(500, 3, false)}
    </svg>`;
  }

  /* ---------------- dark bento animations ---------------- */
  function rollDigits(el, str) {
    if (el.dataset.v === str) return;
    const prev = el.dataset.v || '';
    el.dataset.v = str;
    const fresh = el.children.length !== str.length;
    if (fresh) el.innerHTML = [...str].map(() => '<span class="digit"><span></span></span>').join('');
    [...str].forEach((ch, i) => {
      const d = el.children[i], sp = d.firstChild;
      if (fresh || prev[i] !== ch) { sp.textContent = ch; d.classList.remove('roll'); void d.offsetWidth; d.classList.add('roll'); }
      d.classList.toggle('u', /[a-z]/.test(ch));
    });
  }
  let usd = 100;
  rollDigits($('#usdDigits'), '100.00');
  setInterval(() => { usd = usd >= 999 ? 100 : usd + [25, 50, 100, 250][Math.floor(Math.random() * 4)]; rollDigits($('#usdDigits'), usd.toFixed(2).padStart(6, '0')); }, 2600);

  // idle bars: work, then a fall to zero and a stop
  const bars = $('#idleBars');
  bars.innerHTML = Array.from({ length: 16 }, () => '<i></i>').join('');
  const barSet = () => $$('i', bars).forEach((b, i) => (b.style.height = (i < 11 ? 30 + Math.random() * 60 * (1 - i / 14) : i < 12 ? 12 : 3) + '%'));
  barSet(); setInterval(barSet, 2800);

  // budget track
  let budgetSpent = 12.4;
  setInterval(() => {
    budgetSpent = budgetSpent > 46 ? 12.4 : budgetSpent + 2.7;
    $('#budgetTrack').style.width = (budgetSpent / 50 * 100) + '%';
    $('#budgetCap').textContent = `${fmt(budgetSpent, 2)} ${L('/ 50 积分', 'of 50 credits')}`;
  }, 2200);

  // failure clock
  let fs = 14 * 60 + 9;
  setInterval(() => { fs++; $('#failClock').textContent = `${String(Math.floor(fs / 60) % 24).padStart(2, '0')}:${String(fs % 60).padStart(2, '0')}`; }, 1000);

  // hex receipts
  const hex = n => Array.from({ length: n }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
  const hexFill = el => (el.textContent = hex(Math.max(200, el.clientWidth / 6.6 * 8 | 0)));
  [$('#hexwall'), ...$$('[data-hex]')].forEach(hexFill);
  setInterval(() => { $('#hashTag').textContent = `0x${hex(4)}…${hex(4)}`; hexFill($('#hexwall')); }, 3000);

  // market of GPU seconds
  let sold = 0;
  setInterval(() => {
    const rows = $$('#sellRows .srow'); sold = (sold + 1) % (rows.length + 1);
    rows.forEach((r, i) => r.classList.toggle('sold', i < sold));
    const amt = [1000, 2500, 600, 4200][sold % 4];
    $('#sellText').textContent = L(`出售 ${amt.toLocaleString()} GPU 秒`, `Selling ${amt.toLocaleString()} GPU seconds`);
  }, 2400);

  // figxi/auto + modes
  let mode = 'cheap', autoNeed = 20;
  function renderAuto() {
    const fits = GPUS.filter(g => g.vram >= autoNeed);
    const g = mode === 'fast' ? fits.sort((a, b) => b.rate - a.rate)[Math.min(2, fits.length - 1)] : mode === 'secure' ? (fits.find(x => /A100|H100|H200|B200|B300|L40S/.test(x.name)) || fits[0]) : cheapestFor(autoNeed);
    $('#autoNeed').textContent = autoNeed + ' GB';
    $('#autoPick').textContent = g.name;
    $('#autoRate').innerHTML = `<s>${money(g.list)}</s> ${money(g.rate)} / hr`;
    $('#autoRate').dataset.g = g.name;
  }
  $$('#modeSel button').forEach(b => b.addEventListener('click', () => {
    mode = b.dataset.mode; $$('#modeSel button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    $('#modeNote').textContent = { cheap: L('每次租用都选最便宜的合适 GPU。', 'Every rental takes the cheapest GPU that fits.'), fast: L('每次租用都优先选更快的 GPU。', 'Every rental takes a faster GPU first.'), secure: L('每次租用只在数据中心级 GPU 上运行。', 'Every rental runs on datacenter-grade GPUs only.') }[mode];
    renderAuto();
  }));
  setInterval(() => { autoNeed = [20, 24, 48, 16, 80, 32][(([20, 24, 48, 16, 80, 32].indexOf(autoNeed)) + 1) % 6]; renderAuto(); }, 3200);
  renderAuto();
  $('#autoBtn').addEventListener('click', () => {
    selGpu = RATE_LIST.some(g => g.name === $('#autoRate').dataset.g) ? $('#autoRate').dataset.g : selGpu;
    instSecs = 0; instCost = 0; instOn = true; renderAll(); setTab('rental');
    $('#demo').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    $('#autoFan').classList.add('on'); setTimeout(() => $('#autoFan').classList.remove('on'), 3000);
  });

  /* ---------------- models section: kinds ---------------- */
  let kind = null;
  function setKind(k) { kind = kind === k ? null : k; renderKinds(); }
  function renderKinds() {
    $('#kindList').innerHTML = MODELS.map(m => `<li class="${kind && m.kind !== kind ? 'dim' : ''}">${icon(KIND_ICON[m.kind])}${m.name}</li>`).join('');
    $$('#kindTabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kind === kind)));
  }
  $$('#kindTabs button').forEach(b => b.addEventListener('click', () => setKind(b.dataset.kind)));

  // ssh terminal types itself when it scrolls in
  const SSH = () => [
    ['cmd', '$ ssh root@203.0.113.24 -p 22041'],
    ['mute', L('已连接到你的 H100 SXM 实例。', 'Connected to your H100 SXM instance.')],
    ['cmd', 'root@figxi:~# nvidia-smi --query-gpu=name,memory.total --format=csv'],
    ['mute', 'NVIDIA H100 SXM, 80 GB'],
    ['cmd', 'root@figxi:~# jupyter lab --ip 0.0.0.0 --port 8888'],
    ['mute', L('Jupyter 正在 8888 端口运行。', 'Jupyter is running on port 8888.')],
  ];
  let sshRun = 0;
  async function typeSSH() {
    const run = ++sshRun, body = $('#sshBody'); body.innerHTML = '';
    for (const [cls, text] of SSH()) {
      const p = document.createElement('div'); p.style.marginTop = '6px'; p.className = cls === 'mute' ? 'mute' : ''; body.appendChild(p);
      if (cls === 'cmd' && !reduce) { for (let i = 0; i <= text.length; i += 2) { if (run !== sshRun) return; p.textContent = text.slice(0, i); await new Promise(r => setTimeout(r, 18)); } }
      p.textContent = text;
      await new Promise(r => setTimeout(r, reduce ? 0 : 350));
    }
    body.lastChild.classList.add('caret');
  }

  /* ---------------- four steps player ---------------- */
  const STEP_MS = 4200;
  let step = 0, stepT, stepsPaused = false, stepsSeen = false;
  const stepsEl = $('#steps');
  stepsEl.style.setProperty('--step-ms', STEP_MS + 'ms');
  function showStep(i, auto) {
    step = i;
    $$('.step', stepsEl).forEach((s, j) => { s.classList.remove('on'); if (j === i) { void s.offsetWidth; s.classList.add('on'); } });
    $$('.scene').forEach(s => s.classList.toggle('on', +s.dataset.scene === i));
    $('#stepNo').textContent = String(i + 1).padStart(2, '0');
    runScene(i);
    clearTimeout(stepT);
    if (!stepsPaused && auto !== false) stepT = setTimeout(() => showStep((step + 1) % 4), STEP_MS);
  }
  $$('.step', stepsEl).forEach(s => s.addEventListener('click', () => showStep(+s.dataset.step)));
  const pauseZone = [stepsEl, $('#screen')];
  pauseZone.forEach(z => {
    z.addEventListener('mouseenter', () => { stepsPaused = true; stepsEl.classList.add('paused'); clearTimeout(stepT); });
    z.addEventListener('mouseleave', () => { stepsPaused = false; stepsEl.classList.remove('paused'); showStep(step); });
  });
  let sceneRun = 0;
  async function runScene(i) {
    const run = ++sceneRun, wait = ms => new Promise(r => setTimeout(r, reduce ? 0 : ms)), alive = () => run === sceneRun;
    if (i === 0) {
      const log = $('#installLog'); log.innerHTML = '';
      const lines = [['cmd', '$ figxi node start'], ['', `› ${L('检测 GPU … RTX 4080 · 16 GB', 'detecting GPU … RTX 4080 · 16 GB')}`], ['', `› ${L('基准测试 … 通过', 'benchmark … ok')}`], ['ok', `› ${L('钱包已绑定 · BNB Chain', 'wallet linked · BNB Chain')}`]];
      for (const [c, t] of lines) { if (!alive()) return; const d = document.createElement('div'); d.className = c; d.textContent = t; log.appendChild(d); await wait(500); }
      const cur = document.createElement('div'); cur.className = 'caret'; cur.textContent = '›'; log.appendChild(cur);
      rollDigits($('#idleDigits'), '16h42m');
    } else if (i === 1) {
      $('#holdBar').style.width = '0'; $('#holdVal').textContent = '$0'; $('#holdState').textContent = L('检查钱包…', 'Checking wallet…');
      await wait(300); if (!alive()) return;
      $('#holdBar').style.width = '100%';
      for (let v = 0; v <= 100; v += 5) { if (!alive()) return; $('#holdVal').textContent = '$' + v; await wait(30); }
      $('#holdState').textContent = L('已满足 ✓', 'Met ✓');
    } else if (i === 2) {
      renderJobCard(0);
      for (let k = 1; k <= 3; k++) { await wait(900); if (!alive()) return; renderJobCard(k); }
    } else if (i === 3) {
      let v = 0.0124;
      $('#paidText').textContent = `+${v.toFixed(4)} USDT`;
      rollDigits($('#paidDigits'), '03.18');
      for (let k = 0; k < 3; k++) { await wait(900); if (!alive()) return; v = 0.004 + Math.random() * 0.01; $('#paidText').textContent = `+${v.toFixed(4)} USDT`; rollDigits($('#paidDigits'), (3.18 + (k + 1) * 0.01).toFixed(2).padStart(5, '0')); }
    }
  }
  let jobPhase = 0;
  function renderJobCard(p) {
    if (p !== undefined) jobPhase = p;
    const rows = [['SDXL', '1024²'], ['FLUX.1 [schnell]', '1024²'], ['Qwen2.5 7B', '1k tok']];
    $('#jobCard').innerHTML = rows.map(([n, u], i) => {
      const st = jobPhase > i + 1 || (jobPhase === 3 && i === 2) ? ['done', L('已验证', 'verified')] : jobPhase === i + 1 || (jobPhase === 0 && i === 0) ? ['run', L('运行中', 'running')] : ['', L('排队', 'queued')];
      return `<div class="rowx"><span>${n} <small>${u}</small></span><span class="stat ${st[0]}">${st[1]}</span></div>`;
    }).join('');
  }

  /* ---------------- rig tiles ---------------- */
  const HOURCAP = { night: 'Night · 23–07', work: 'Work · 09–18', always: 'Always · 24 h' };
  $$('#hourSeg button').forEach(b => b.addEventListener('click', () => { $$('#hourSeg button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); $('#hourCap').textContent = HOURCAP[b.dataset.h]; }));
  let gamePaused = true;
  setInterval(() => { gamePaused = !gamePaused; $('#gameCap').textContent = gamePaused ? 'paused' : '21:04 · running'; $('#gameKnob').style.opacity = gamePaused ? 1 : .45; }, 2600);
  const heat = $('#heat'); heat.innerHTML = Array.from({ length: 8 }, () => '<i></i>').join('');
  const heatSet = () => $$('i', heat).forEach(b => { const h = 14 + Math.random() * 30; b.style.height = h + 'px'; b.classList.toggle('hi', h > 34); });
  heatSet(); setInterval(heatSet, 1600);
  let tier = 1; setInterval(() => { tier = tier % 3 + 1; $('#tierPill').textContent = 'Tier ' + tier; }, 2400);
  setInterval(() => { $('#usdtTick').textContent = `+${(0.002 + Math.random() * 0.01).toFixed(4)} USDT`; }, 1700);

  /* ---------------- idle planner ---------------- */
  const PRESETS = { sleep: [0, 1, 2, 3, 4, 5, 6, 7], sleepwork: [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17], always: [...Array(24).keys()] };
  let idle = new Set(PRESETS.sleep), preset = 'sleep';
  const CARDS = [['RTX 3060 · 12 GB', 0.09], ['RTX 3080 · 10 GB', 0.14], ['RTX 3090 · 24 GB', 0.22], ['RTX 4070 · 12 GB', 0.13], ['RTX 4080 · 16 GB', 0.24], ['RTX 4090 · 24 GB', 0.4], ['RTX 5090 · 32 GB', 0.6]];
  let cardIx = 5;
  function renderHours() {
    const el = $('#hours');
    const cell = h => `<button class="hr ${idle.has(h) ? 'idle' : ''}" data-h="${h}" aria-pressed="${idle.has(h)}" aria-label="${String(h).padStart(2, '0')}:00">${String(h).padStart(2, '0')}</button>`;
    const wide = innerWidth > 720;
    const rows = wide ? [[0, 'AM'], [12, 'PM']] : [[0, 'AM'], [6, ''], [12, 'PM'], [18, '']];
    const per = wide ? 12 : 6;
    el.innerHTML = rows.map(([s, lab]) => `<span class="ap">${lab}</span>` + Array.from({ length: per }, (_, i) => cell(s + i)).join('')).join('');
    const d = idle.size;
    $('#idleDay').textContent = d; $('#idleWeek').textContent = d * 7; $('#idleYours').textContent = 24 - d;
    $$('#presets button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === preset)));
    const rate = CARDS[cardIx][1];
    $('#estRate').textContent = '$' + rate.toFixed(2);
    $('#estWeek').textContent = '$' + (rate * 0.7 * d * 7).toFixed(2);
  }
  function renderCardSel() {
    $('#cardSel').innerHTML = CARDS.map(([n], i) => `<option value="${i}">${n}</option>`).join('');
    $('#cardSel').value = cardIx;
  }
  $('#cardSel').addEventListener('change', e => { cardIx = +e.target.value; renderHours(); });
  let painting = null;
  $('#hours').addEventListener('pointerdown', e => {
    const b = e.target.closest('.hr'); if (!b) return;
    const h = +b.dataset.h; painting = !idle.has(h); toggleHour(h, painting);
  });
  $('#hours').addEventListener('pointerover', e => { const b = e.target.closest('.hr'); if (b && painting !== null && e.buttons) toggleHour(+b.dataset.h, painting); });
  addEventListener('pointerup', () => (painting = null));
  $('#hours').addEventListener('keydown', e => { const b = e.target.closest('.hr'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleHour(+b.dataset.h, !idle.has(+b.dataset.h)); $(`.hr[data-h="${b.dataset.h}"]`).focus(); } });
  function toggleHour(h, on) { on ? idle.add(h) : idle.delete(h); preset = 'custom'; renderHours(); }
  $$('#presets button').forEach(b => b.addEventListener('click', () => { preset = b.dataset.p; if (PRESETS[preset]) idle = new Set(PRESETS[preset]); renderHours(); }));
  let lastWide = innerWidth > 720;
  addEventListener('resize', () => { const w = innerWidth > 720; if (w !== lastWide) { lastWide = w; renderHours(); } });

  // live-ish job counters
  let jA = 13094, jB = 20057;
  setInterval(() => { jA += Math.random() < .5 ? 1 : 0; jB += Math.random() < .7 ? 1 : 0; $('#jobsA').textContent = jA.toLocaleString('en-US'); $('#jobsB').textContent = jB.toLocaleString('en-US'); $('#jobsTotal').textContent = (jA + jB).toLocaleString('en-US'); }, 2500);

  /* ---------------- agents prompts ---------------- */
  const PROMPTS = () => [
    [L('租一块 RTX 5090，用一小时', 'Rent an RTX 5090 for one hour'), L('用 FLUX.1 [schnell] 生成四张图', 'Make four images with FLUX.1 [schnell]'), L('停止所有实例', 'Stop every instance'), L('把今天的收据发给我', "Send me today's receipts")],
    [L('找最便宜的 48 GB GPU', 'Find the cheapest GPU with 48 GB'), L('把这张图变成 3D 资产', 'Turn this image into a 3D asset'), L('今天最多花 20 积分', 'Spend at most 20 credits today'), L('在 BNB Chain 上用 USDT 付款', 'Pay in USDT on BNB Chain')],
    [L('通过 SSH 连接我的实例', 'Connect to my instance over SSH'), L('在 L40S 上运行这个模型', 'Run this model on an L40S'), L('用完就停掉 GPU', 'Stop the GPU when you are done'), L('把这段文字读出来', 'Read this text out loud')],
  ];
  function renderPrompts() {
    $('#prompts').innerHTML = PROMPTS().map((row, i) => { const chips = row.map(t => `<button class="prompt-chip" data-prompt>${t}</button>`).join(''); return `<div class="prow ${i === 1 ? 'rev' : ''}" style="--dur:${44 + i * 8}s">${chips}${chips}${chips}${chips}</div>`; }).join('');
  }
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-prompt]'); if (!c) return;
    const t = c.textContent, box = $('#agentTry'), body = $('#agentTryBody');
    box.classList.add('on');
    const gpuHit = GPUS.find(g => t.includes(g.name.split(' ').pop()) && /\d/.test(g.name)) || null;
    const isRent = /租|Rent|Run|运行|Connect|SSH|48/.test(t);
    const isStop = /停|Stop/.test(t);
    const g = /48/.test(t) ? cheapestFor(48) : gpuHit || cheapestFor(24);
    const steps = isStop
      ? [['→', 'DELETE /v1/instances?state=running'], ['←', `<span class="code code-200">200</span> ${L('2 个实例已停止，计费已结束', '2 instances stopped, billing ended')}`]]
      : isRent
        ? [['→', `POST /v1/instances gpu="${g.name}"`], ['←', `<span class="code code-402">402</span> ${L('需要付款', 'Payment required')}: ${money(g.rate)} / hr · USDT · BNB Chain`], ['→', L('POST /v1/instances + 已签名的 USDT 授权', 'POST /v1/instances + signed USDT authorization')], ['←', `<span class="code code-200">200</span> ${g.name} ${L('运行中，按秒计费', 'running, billed per second')}`]]
        : [['→', 'POST /v1/outputs model=flux-schnell'], ['←', `<span class="code code-402">402</span> ${L('需要付款：0.0042 USDT', 'Payment required: 0.0042 USDT')}`], ['→', L('POST /v1/outputs + 已签名的 USDT 授权', 'POST /v1/outputs + signed USDT authorization')], ['←', `<span class="code code-200">200</span> ${L('输出就绪，付款已结算', 'Output ready, payment settled')}`]];
    body.innerHTML = `<div class="ln on"><span>›</span><span>${t}</span></div>` + steps.map(([a, s]) => `<div class="ln"><span>${a}</span><span>${s}</span></div>`).join('');
    $$('.ln', body).forEach((l, i) => setTimeout(() => l.classList.add('on'), reduce ? 0 : 200 + i * 450));
  });

  /* ---------------- fee split ---------------- */
  function renderFeeSplit() {
    const rows = [[L('节点持有者', 'Node owners'), 80], [L('$FIGXI 持有者', '$FIGXI holders'), 12], [L('网络运营', 'Network'), 8]];
    $('#feeSplit').innerHTML = rows.map(([n, v]) => `<div class="split-row"><span>${n}</span><div class="meter"><i data-w="${v}"></i></div><b>${v}%</b></div>`).join('');
    requestAnimationFrame(() => $$('#feeSplit i').forEach(i => (i.style.width = i.dataset.w + '%')));
  }

  /* ---------------- post-quantum signature demo ---------------- */
  // sizes from FIPS 186-5 / FIPS 204 / FIPS 205 (bytes)
  const QS = {
    ecdsa: { sig: 65, pk: 33, note: ['今天 BNB Smart Chain 账户使用的签名。足够小，但大型量子计算机可以从公钥推算出私钥。', 'What BNB Smart Chain accounts sign with today. Small, but a large quantum computer could derive the private key from the public key.'] },
    mldsa: { sig: 3309, pk: 1952, note: ['ML-DSA-65（FIPS 204），基于格的签名。Hooke 之后，可以在 BSC 测试网的 ERC-4337 智能账户中使用它转账 BNB。', 'ML-DSA-65 (FIPS 204), a lattice-based signature. Since Hooke it can sign BNB transfers from an ERC-4337 smart account on BSC Testnet.'] },
    slh: { sig: 7856, pk: 32, note: ['SLH-DSA-SHA2-128s（FIPS 205），只依赖哈希函数。公钥极小，签名最大。', 'SLH-DSA-SHA2-128s (FIPS 205), built on hash functions alone. The smallest public key and the largest signature.'] },
  };
  let q = 'ecdsa';
  function renderQ() {
    const s = QS[q], max = 7856, maxPk = 1952;
    $('#qSig').textContent = s.sig.toLocaleString('en-US') + ' B';
    $('#qPk').textContent = s.pk.toLocaleString('en-US') + ' B';
    $('#qSigBar').style.width = Math.max(1.2, s.sig / max * 100) + '%';
    $('#qPkBar').style.width = Math.max(1.2, s.pk / maxPk * 100) + '%';
    $('#qHex').textContent = '0x' + hex(Math.min(s.sig * 2, 900)) + (s.sig * 2 > 900 ? `… (+${(s.sig - 450).toLocaleString('en-US')} B)` : '');
    $('#qNote').textContent = L(...s.note);
    $$('#qSchemes button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.q === q)));
  }
  $$('#qSchemes button').forEach(b => b.addEventListener('click', () => { q = b.dataset.q; renderQ(); }));

  // post-quantum transfer demo (testnet, simulated)
  let pqRun = 0;
  $('#pqSend')?.addEventListener('click', async () => {
    const run = ++pqRun, log = $('#pqLog'), btn = $('#pqSend');
    const wait = ms => new Promise(r => setTimeout(r, reduce ? 0 : ms));
    const amt = parseFloat($('#pqAmt').value) || 0.01;
    btn.disabled = true; log.innerHTML = '';
    const line = (a, t) => { const d = document.createElement('div'); d.className = 'ln on'; d.innerHTML = `<span>${a}</span><span>${t}</span>`; log.appendChild(d); };
    const steps = [
      ['›', L('创建 ERC-4337 智能账户 · BSC 测试网 (97)', 'Create ERC-4337 smart account · BSC Testnet (97)')],
      ['›', L('生成 ML-DSA-65 密钥 · 公钥 1,952 B', 'Generate ML-DSA-65 key · public key 1,952 B')],
      ['→', `UserOperation: send ${amt} tBNB → 0x7e3a…c19d`],
      ['›', L('签名 · 3,309 B', 'Sign · 3,309 B')],
      ['←', `<span class="code code-200">OK</span> ${L('链上验证器已验证后量子签名', 'Onchain verifier accepted the post-quantum signature')}`],
    ];
    for (const [a, t] of steps) { if (run !== pqRun) return; line(a, t); await wait(600); }
    line('·', `<span class="mute">${L('演示：本页不会创建账户或发送交易。', 'Demo: this page creates no account and sends no transaction.')}</span>`);
    btn.disabled = false;
  });

  /* ---------------- catalog: all GPUs ---------------- */
  $('[data-show-all-gpus]').addEventListener('click', () => { showAllGpus = !showAllGpus; renderAll(); });

  /* ---------------- copy contract ---------------- */
  $('[data-copy-ca]').addEventListener('click', () => toast(L('合约尚未部署，没有可复制的地址。', 'The contract is not deployed yet, so there is no address to copy.')));

  /* ---------------- FAQ: animated details ---------------- */
  $$('#faqList details').forEach(d => {
    const ans = $('.ans', d), sum = $('summary', d);
    sum.addEventListener('click', e => {
      e.preventDefault();
      if (d.open) {
        ans.style.height = ans.scrollHeight + 'px'; requestAnimationFrame(() => (ans.style.height = '0px'));
        setTimeout(() => (d.open = false), reduce ? 0 : 280);
      } else {
        d.open = true; ans.style.height = '0px';
        requestAnimationFrame(() => (ans.style.height = ans.scrollHeight + 'px'));
        setTimeout(() => (ans.style.height = 'auto'), reduce ? 0 : 300);
      }
    });
  });
  document.addEventListener('click', e => {
    const f = e.target.closest('[data-faq-go]'); if (!f) return;
    const d = $(`[data-faq="${f.dataset.faqGo}"]`); if (d && !d.open) $('summary', d).click();
  });

  /* ---------------- wallet ---------------- */
  const modal = $('#walletModal');
  const openModal = () => { renderWallets(); modal.classList.add('on'); $('#walletMsg').classList.remove('on'); };
  function closeModal() { modal.classList.remove('on'); }
  let account = null;
  document.addEventListener('click', e => {
    const w = e.target.closest('[data-wallet]'); if (!w) return;
    e.preventDefault(); closeSheet();
    if (live.me) { openAccount(); return; }
    if (account && !feat('accounts')) { toast(`${L('已连接', 'Connected')} ${short(account)}`); return; }
    openModal();
  });
  modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('[data-modal-close]')) closeModal(); });
  const short = a => a.slice(0, 6) + '…' + a.slice(-4);
  // wallets in this browser, announced by each extension (EIP-6963); window.ethereum when none announce
  const WALLETS = new Map();
  window.addEventListener('eip6963:announceProvider', e => {
    const d = e.detail; if (!d || !d.info || !d.provider) return;
    WALLETS.set(d.info.uuid || d.info.rdns || d.info.name, d);
    if (modal.classList.contains('on')) renderWallets();
  });
  const GET = [
    { name: 'MetaMask', rdns: 'io.metamask', url: 'https://metamask.io/download/', img: 'metamask' },
    { name: 'Trust Wallet', rdns: 'com.trustwallet.app', url: 'https://trustwallet.com/download', img: 'trust' },
    { name: 'Binance Wallet', rdns: 'com.binance.wallet', url: 'https://www.binance.com/en/web3wallet', img: 'binance' },
    { name: 'OKX Wallet', rdns: 'com.okex.wallet', url: 'https://web3.okx.com/download', img: 'okx' },
    { name: 'Rabby', rdns: 'io.rabby', url: 'https://rabby.io/', img: 'rabby' },
  ];
  const escW = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tileOf = g => `<span class="wm-ic"><img alt="" src="assets/w-${g.img}.svg"></span>`;
  const KNOWN_LOGO = {
    'io.metamask': 'metamask', metamask: 'metamask', 'app.phantom': 'phantom', phantom: 'phantom',
    'com.trustwallet.app': 'trust', trust: 'trust', 'com.binance.wallet': 'binance', binance: 'binance',
    'com.okex.wallet': 'okx', okx: 'okx', 'io.rabby': 'rabby', rabby: 'rabby', 'com.coinbase.wallet': 'coinbase', coinbase: 'coinbase',
  };
  function renderWallets() {
    const box = $('#wmInstalled'); if (!box) return;
    const list = [...WALLETS.values()];
    const inst = list.map((d, k) => {
      // known wallets get their own logo from assets/; any other wallet uses the icon it announces
      const known = KNOWN_LOGO[d.info.rdns] || KNOWN_LOGO[(d.info.name || '').toLowerCase().replace(/ wallet$/, '')];
      const src = known ? `assets/w-${known}.svg` : /^(data:image\/(svg\+xml|png|webp|jpeg)[;,]|https:\/\/)/.test(d.info.icon || '') ? d.info.icon : '';
      return `<button class="wm-row" data-wk="${k}"><span class="wm-ic">${src ? `<img alt="" src="${escW(src)}">` : icon('i-wallet')}</span><span class="wm-name">${escW(d.info.name)}</span><span class="wm-pill">${L('已安装', 'Installed')}</span></button>`;
    });
    if (!list.length && window.ethereum) inst.push(`<button class="wm-row" data-wk="injected"><span class="wm-ic">${icon('i-wallet')}</span><span class="wm-name">${L('浏览器钱包', 'Browser wallet')}</span><span class="wm-pill">${L('已安装', 'Installed')}</span></button>`);
    if (!inst.length) inst.push(`<div class="wm-none">${L('这个浏览器里没有找到钱包扩展。安装下面任意一个，刷新页面后再连接。', 'No wallet extension was found in this browser. Install one below, reload the page, and connect.')}</div>`);
    box.innerHTML = inst.join('');
    const have = new Set(list.map(d => d.info.rdns));
    const get = GET.filter(g => !have.has(g.rdns));
    $('#wmGet').innerHTML = get.map(g => `<a class="wm-row" href="${g.url}" target="_blank" rel="noopener">${tileOf(g)}<span class="wm-name">${g.name}</span><span class="wm-inst">${L('安装', 'Install')}${icon('i-ext', 'ico ext')}</span></a>`).join('');
    $('#wmGetH').hidden = !get.length;
  }
  window.dispatchEvent(new Event('eip6963:requestProvider'));
  async function toBsc(eth) {
    try { await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x38' }] }); }
    catch (err) {
      if (err && err.code === 4902) {
        try { await eth.request({ method: 'wallet_addEthereumChain', params: [{ chainId: '0x38', chainName: 'BNB Smart Chain', nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 }, rpcUrls: ['https://bsc-dataseed.bnbchain.org'], blockExplorerUrls: ['https://bscscan.com'] }] }); } catch (e) {}
      }
    }
  }
  $('#walletModal').addEventListener('click', e => {
    const b = e.target.closest('.wm-row[data-wk], .wm-row[data-w="wc"]'); if (!b) return;
    const msg = $('#walletMsg'); msg.classList.add('on');
    if (b.dataset.w === 'wc') { msg.textContent = L('WalletConnect 需要项目 ID，接入后即可扫码连接。目前请使用浏览器钱包。', 'WalletConnect needs a project ID; once it is added you can scan to connect. Use a browser wallet for now.'); return; }
    const eth = b.dataset.wk === 'injected' ? window.ethereum : ([...WALLETS.values()][+b.dataset.wk] || {}).provider;
    if (!eth) { renderWallets(); return; }
    connectWith(eth, msg);
  });
  async function connectWith(eth, msg) {
    try {
      msg.textContent = L('请在钱包中确认…', 'Confirm in your wallet…');
      const [addr] = await eth.request({ method: 'eth_requestAccounts' });
      await toBsc(eth);
      const chain = await eth.request({ method: 'eth_chainId' });
      account = addr;
      window.FIGXI && window.FIGXI.emit('me');
      if (feat('accounts')) {
        msg.textContent = L('请在钱包中签名登录。这只证明地址归你，不发送交易，不花 gas。', 'Sign the message in your wallet to sign in. It only proves the address is yours: no transaction, no gas.');
        const { message } = await api('/auth/nonce', { method: 'POST', body: { address: addr } });
        const hex = '0x' + [...new TextEncoder().encode(message)].map(x => x.toString(16).padStart(2, '0')).join('');
        const signature = await eth.request({ method: 'personal_sign', params: [hex, addr] });
        const me = await api('/auth/verify', { method: 'POST', body: { address: addr, signature, message } });
        setSignedIn(me);
        msg.textContent = L(`已登录 ${short(me.address)}`, `Signed in as ${short(me.address)}`);
        setTimeout(closeModal, 900);
        return;
      }
      $$('[data-wallet]').forEach(x => { if (x.classList.contains('btn')) x.innerHTML = `<span>${short(addr)}</span>`; });
      msg.textContent = chain === '0x38' ? L(`已连接 ${short(addr)} · BNB Smart Chain`, `Connected ${short(addr)} · BNB Smart Chain`) : L(`已连接 ${short(addr)}。请在钱包中切换到 BNB Smart Chain (56)。`, `Connected ${short(addr)}. Switch your wallet to BNB Smart Chain (56).`);
      setTimeout(closeModal, 1400);
    } catch (err) {
      msg.textContent = err && err.code && ERRORS[err.code] ? errText(err.code) : L('连接已取消。', 'Connection cancelled.');
    }
  }

  /* ---------------- account, top-ups ---------------- */
  const acctModal = $('#acctModal'), topModal = $('#topupModal');
  [acctModal, topModal].forEach(md => md.addEventListener('click', e => { if (e.target === md || e.target.closest('[data-modal-close]')) md.classList.remove('on'); }));
  function setSignedIn(me) {
    live.me = me;
    setBalance(me.credits);
    $$('[data-wallet]').forEach(x => { if (x.classList.contains('btn')) x.innerHTML = `<span>${short(me.address)}</span>`; });
  }
  function setSignedOut() {
    live.me = null; account = null;
    setBalance(0);
    $$('[data-wallet]').forEach(x => { if (x.classList.contains('btn')) setText(x.firstElementChild || x, '连接钱包', 'Connect wallet'); });
  }
  const jobLabel = j => ({ queued: L('排队中', 'Queued'), running: L('生成中', 'Making'), done: L('完成', 'Done'), failed: L('失败 · 已退款', 'Failed · refunded') }[j.status] || j.status);
  async function openAccount() {
    acctModal.classList.add('on');
    $('#acAddr').textContent = short(live.me.address);
    $('#acBal').textContent = fmt(balance);
    $('#acJobs').innerHTML = `<li class="muted">${L('加载中…', 'Loading…')}</li>`;
    try {
      const [me, js] = await Promise.all([api('/me'), api('/jobs')]);
      if (!me.address) throw Object.assign(new Error('signed_out'), { status: 401, code: 'signed_out' });
      setSignedIn(me);
      $('#acBal').textContent = fmt(me.credits);
      const h = me.holder;
      $('#acHolder').hidden = !h;
      if (h) $('#acHolder').textContent = h.held >= h.min
        ? L(`持有 ${Math.floor(h.held).toLocaleString()} $FIGXI · 今日免费：图像 ${h.free.image.limit - h.free.image.used}，视频 ${h.free.video.limit - h.free.video.used}`, `${Math.floor(h.held).toLocaleString()} $FIGXI held · free today: ${h.free.image.limit - h.free.image.used} images, ${h.free.video.limit - h.free.video.used} videos`)
        : L(`持有 ${h.min.toLocaleString()} $FIGXI 即可每天免费生成`, `Hold ${h.min.toLocaleString()} $FIGXI for free outputs every day`);
      $('#acJobs').innerHTML = js.jobs.length ? js.jobs.map(j => {
        const m = MODELS.find(x => x.id === j.model);
        const link = j.output && /^https:\/\//.test(j.output.url) ? `<a href="${j.output.url}" target="_blank" rel="noopener">${L('打开', 'Open')}</a>` : '';
        return `<li>${icon(KIND_ICON[j.kind] || 'i-image')}<span class="jt"><b>${m ? m.name : j.model}</b><small>${jobLabel(j)} · ${j.free ? L('免费', 'Free') : money(j.cost)}</small></span>${link}</li>`;
      }).join('') : `<li class="muted">${L('还没有作品', 'No outputs yet')}</li>`;
    } catch (e) {
      if (e.status === 401) { acctModal.classList.remove('on'); setSignedOut(); openModal(); }
      else $('#acJobs').innerHTML = `<li class="muted">${errText(e.code)}</li>`;
    }
  }
  $('#acTopup').addEventListener('click', () => { acctModal.classList.remove('on'); openTopup(); });
  $('#acCopy').addEventListener('click', () => navigator.clipboard.writeText(live.me.address).then(() => toast(L('地址已复制', 'Address copied'))));
  $('#acLogout').addEventListener('click', async () => {
    try { await api('/auth/logout', { method: 'POST' }); } catch (e) {}
    acctModal.classList.remove('on'); setSignedOut(); toast(L('已退出', 'Signed out'));
  });

  let topAsset = 'USDT';
  function openTopup() {
    if (!live.me) { openModal(); return; }
    topModal.classList.add('on');
    const ok = feat('deposits') || feat('zec');
    $('#tuBody').hidden = !ok;
    $('#tuOff').hidden = ok;
    if (!ok) return;
    $$('#tuAssets button').forEach(b => (b.hidden = b.dataset.asset === 'ZEC' ? !feat('zec') : !feat('deposits')));
    if ($(`#tuAssets [data-asset="${topAsset}"]`).hidden) topAsset = feat('deposits') ? 'USDT' : 'ZEC';
    $('#tuAddr').textContent = live.cfg.treasury || '';
    $('#tuMin').textContent = L(`最低 ${live.cfg.minDepositUsd} 美元 · 需要 ${live.cfg.confirmations} 个区块确认`, `Minimum $${live.cfg.minDepositUsd} · ${live.cfg.confirmations} block confirmations`);
    setTopMsg('');
    updateTopup();
  }
  function setTopMsg(t) { const el = $('#tuMsg'); el.textContent = t; el.classList.toggle('on', Boolean(t)); }
  function updateTopup() {
    $$('#tuAssets button').forEach(b => b.classList.toggle('sel', b.dataset.asset === topAsset));
    const z = topAsset === 'ZEC';
    $('#tuSend').hidden = z; $('#tuEvm').hidden = z; $('#zcMake').hidden = !z;
    if (!z) { $('#zcBox').hidden = true; zcStop(); }
    $('#tuUnit').textContent = z ? 'USD' : topAsset;
    $('#tuMin').hidden = z;
    if (z) setText($('#tuIntro'), '用 Zcash 支付：我们按实时价格开一张账单，你从任意 Zcash 钱包（包括隐私地址）发送准确金额，链上确认后自动加积分。', 'Pay with Zcash: we issue an invoice at the live price, you send the exact amount from any Zcash wallet (shielded included), and credits are added once it confirms.');
    else setText($('#tuIntro'), '在 BNB Smart Chain 上，从已登录的钱包发送。链上确认后自动加积分。', 'Send from the signed-in wallet on BNB Smart Chain. Credits are added once the transfer is confirmed on chain.');
    $('#tuGet').textContent = z
      ? L(`到账 ${fmt(Number($('#tuAmt').value) || 0, 2)} 积分。按 Kraken 的 ZEC/USD 实时价格换算成 ZEC，账单 60 分钟内有效。`, `You get ${fmt(Number($('#tuAmt').value) || 0, 2)} credits, paid in ZEC at the live Kraken ZEC/USD price. The invoice is valid for 60 minutes.`)
      : topAsset === 'BNB'
      ? L('按 Chainlink 的 BNB/USD 实时价格换算成积分', 'Converted to credits at the live Chainlink BNB/USD price')
      : L(`到账 ${fmt(Number($('#tuAmt').value) || 0, 2)} 积分（1 ${topAsset} = 1 积分）`, `You get ${fmt(Number($('#tuAmt').value) || 0, 2)} credits (1 ${topAsset} = 1 credit)`);
  }
  $('#tuAssets').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { topAsset = b.dataset.asset; updateTopup(); } });
  $('#tuAmt').addEventListener('input', updateTopup);
  $('#tuCopy').addEventListener('click', () => navigator.clipboard.writeText(live.cfg.treasury).then(() => toast(L('收款地址已复制', 'Deposit address copied'))));
  // decimal string → 18-decimal integer, without floating point
  function toWei(str) {
    if (!/^\d+(\.\d{1,18})?$/.test(str)) return null;
    const [i, f = ''] = str.split('.');
    return BigInt(i) * 10n ** 18n + BigInt((f + '0'.repeat(18)).slice(0, 18));
  }
  const hex64 = v => v.toString(16).padStart(64, '0');
  $('#tuSend').addEventListener('click', async () => {
    const eth = window.ethereum;
    if (!eth) { setTopMsg(L('没有找到浏览器钱包。你也可以手动转账，然后粘贴交易哈希。', 'No browser wallet found. You can also send manually and paste the transaction hash.')); return; }
    const amt = $('#tuAmt').value.trim();
    const wei = toWei(amt);
    if (!wei || wei === 0n) { setTopMsg(L('请输入金额', 'Enter an amount')); return; }
    try {
      const [from] = await eth.request({ method: 'eth_requestAccounts' });
      if (from.toLowerCase() !== live.me.address.toLowerCase()) { setTopMsg(L(`请在钱包里切换到已登录的地址 ${short(live.me.address)}`, `Switch your wallet to the signed-in address ${short(live.me.address)}`)); return; }
      if ((await eth.request({ method: 'eth_chainId' })) !== '0x38') {
        setTopMsg(L('请在钱包中切换到 BNB Smart Chain…', 'Switch to BNB Smart Chain in your wallet…'));
        await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x38' }] });
      }
      setTopMsg(L('请在钱包中确认转账…', 'Confirm the transfer in your wallet…'));
      const treasury = live.cfg.treasury;
      const txReq = topAsset === 'BNB'
        ? { from, to: treasury, value: '0x' + wei.toString(16) }
        : { from, to: live.cfg.tokens[topAsset], data: '0xa9059cbb' + hex64(BigInt(treasury)) + hex64(wei) };
      const hash = await eth.request({ method: 'eth_sendTransaction', params: [txReq] });
      $('#tuHash').value = hash;
      await claimDeposit(hash);
    } catch (e) {
      setTopMsg(e && e.code === 4001 ? L('已取消。', 'Cancelled.') : L('钱包没有发出这笔交易。', 'The wallet did not send the transaction.'));
    }
  });
  $('#tuClaim').addEventListener('click', () => claimDeposit($('#tuHash').value.trim()));

  /* Zcash: an invoice for an exact amount to a transparent address, matched on chain by the server */
  let zcTimer = null, zcInv = null;
  function zcStop() { clearTimeout(zcTimer); zcTimer = null; }
  function zcShow(inv) {
    zcInv = inv;
    $('#zcBox').hidden = false;
    $('#zcAmt').textContent = inv.zec;
    $('#zcTo').textContent = inv.to;
    $('#zcOpen').href = inv.uri;
    const left = Math.max(0, Math.round((new Date(inv.expiresAt) - Date.now()) / 60000));
    $('#zcNote').textContent = inv.status === 'paid'
      ? L(`已到账 ${fmt(inv.usd, 2)} 积分。`, `${fmt(inv.usd, 2)} credits added.`)
      : inv.status === 'expired_waiting' || left === 0
        ? L('账单已过期。如果你在过期前已经付款，确认后仍会入账。', 'The invoice has expired. A payment sent before it expired is still credited once confirmed.')
        : L(`请发送准确金额，多一点少一点都无法自动匹配。可以从隐私（屏蔽）地址发送。还剩 ${left} 分钟 · 需要 ${inv.confirmations} 个区块确认（约 ${Math.ceil(inv.confirmations * 75 / 60)} 分钟）。`, `Send the exact amount; anything else cannot be matched automatically. You can send from a shielded address. ${left} min left · ${inv.confirmations} confirmations (about ${Math.ceil(inv.confirmations * 75 / 60)} min).`);
  }
  async function zcPoll() {
    if (!zcInv || zcInv.status === 'paid' || !topModal.classList.contains('on')) return zcStop();
    try {
      const r = await api('/zec/invoices/' + zcInv.id);
      zcShow(r.invoice);
      if (r.invoice.status === 'paid') { setBalance(r.credits); toast(L('ZEC 充值成功', 'ZEC top-up credited')); return; }
    } catch (e) {}
    zcTimer = setTimeout(zcPoll, 15000);
  }
  $('#zcMake').addEventListener('click', async () => {
    const usd = Number($('#tuAmt').value);
    if (!(usd > 0)) { setTopMsg(L('请输入金额', 'Enter an amount')); return; }
    setTopMsg('');
    try {
      const r = await api('/zec/invoices', { method: 'POST', body: { usd } });
      zcStop(); zcShow(r.invoice); zcTimer = setTimeout(zcPoll, 15000);
    } catch (e) {
      setTopMsg(e.code === 'bad_amount' ? L(`金额需在 ${live.cfg.minDepositUsd} 到 10,000 美元之间`, `The amount must be between $${live.cfg.minDepositUsd} and $10,000`) : errText(e.code));
    }
  });
  $('#zcAmtCopy').addEventListener('click', () => zcInv && navigator.clipboard.writeText(zcInv.zec).then(() => toast(L('金额已复制', 'Amount copied'))));
  $('#zcToCopy').addEventListener('click', () => zcInv && navigator.clipboard.writeText(zcInv.to).then(() => toast(L('地址已复制', 'Address copied'))));
  let claiming = false;
  async function claimDeposit(hash) {
    if (claiming) return;
    if (!/^0x[0-9a-fA-F]{64}$/.test(hash)) { setTopMsg(errText('bad_tx')); return; }
    claiming = true;
    const t0 = Date.now();
    try {
      while (Date.now() - t0 < 5 * 60 * 1000) {
        const r = await api('/deposits', { method: 'POST', body: { tx: hash } });
        if (r.status === 'credited') {
          setBalance(r.credits);
          if (live.me) live.me.credits = r.credits;
          setTopMsg(r.already ? L('这笔交易已经入账过了。', 'This transaction was already credited.') : L(`已到账 ${fmt(r.usd, 2)} 积分。`, `${fmt(r.usd, 2)} credits added.`));
          toast(L('充值成功', 'Top-up credited'));
          return;
        }
        setTopMsg(L(`交易已发出，等待 BNB Chain 确认… ${Math.round((Date.now() - t0) / 1000)}s`, `Sent. Waiting for BNB Chain confirmations… ${Math.round((Date.now() - t0) / 1000)}s`));
        await sleep(3000);
      }
      setTopMsg(L('还没确认。稍后点「确认到账」再试，同一笔交易不会重复入账。', 'Not confirmed yet. Press "Check deposit" again later; a transaction is never credited twice.'));
    } catch (e) {
      setTopMsg(errText(e.code));
    } finally { claiming = false; }
  }

  /* ---------------- toast ---------------- */
  let toastT;
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2400); }

  /* ---------------- reveal + in-view triggers ---------------- */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    if (e.target.matches('[data-replay]')) playLog(e.target);
    if (e.target.id === 'sshTerm') typeSSH();
    if (e.target.id === 'screen' && !stepsSeen) { stepsSeen = true; showStep(0); }
    io.unobserve(e.target);
  }), { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  $$('.rv, [data-replay], #sshTerm, #screen').forEach(el => io.observe(el));


  /* ---------------- theme ---------------- */
  const root = document.documentElement;
  function setTheme(dark) {
    if (dark) root.dataset.theme = 'dark'; else delete root.dataset.theme;
    try { localStorage.setItem('figxi-theme', dark ? 'dark' : 'light'); } catch (e) {}
    $('meta[name="theme-color"]').setAttribute('content', dark ? '#131316' : '#f7f7f8');
    $('#themeBtn').setAttribute('aria-label', dark ? L('切换浅色模式', 'Switch to light mode') : L('切换深色模式', 'Switch to dark mode'));
    $$('.theme-lbl').forEach(el => (el.textContent = dark ? L('浅色模式', 'Light mode') : L('深色模式', 'Dark mode')));
  }
  setTheme(root.dataset.theme === 'dark');
  onLang = () => setTheme(root.dataset.theme === 'dark');
  $('#themeBtn').addEventListener('click', () => setTheme(root.dataset.theme !== 'dark'));
  $$('[data-theme-toggle]').forEach(b => b.addEventListener('click', () => setTheme(root.dataset.theme !== 'dark')));


  /* ---------------- $FIGXI token page (#/figxi) ---------------- */
  // Paste the contract address here once $FIGXI is live on Flap. Until then the page says it is not launched.
  const FIGXI_CA = '0x16e30cc61f77b8f0b65c7ca4c339191667b07777';
  const FLAP_URL = FIGXI_CA ? `https://flap.sh/bnb/${FIGXI_CA}` : 'https://flap.sh/board';
  const mainView = $('#top'), tokenView = $('#tokenView');
  function fillToken() {
    $('#tkFlap').href = FLAP_URL;
    if (!FIGXI_CA) return;
    const code = $('#tkCaText');
    code.dataset.en = FIGXI_CA; code.dataset.zh = FIGXI_CA; code.textContent = FIGXI_CA; code.classList.add('set');
    $('#tkCopy').hidden = false;
    const lede = $('#tkLede'); lede.dataset.zh = '$FIGXI 已在 BNB Chain 上通过 Flap 发行。下面是它的合约地址。'; lede.dataset.en = '$FIGXI is live on BNB Chain, launched via Flap. Its contract address is below.'; lede.textContent = L(lede.dataset.zh, lede.dataset.en);
    const scan = $('#tkScan'); scan.href = `https://bscscan.com/token/${FIGXI_CA}`; scan.hidden = false;
    // the hero shows the address too, once it is set
    $('#heroCaText').textContent = FIGXI_CA; $('#heroCaText').title = FIGXI_CA;
    $('#heroCaFlap').href = FLAP_URL; $('#heroCa').hidden = false;
    $('#heroCaCopy').addEventListener('click', () => navigator.clipboard?.writeText(FIGXI_CA).then(() => toast(L('合约地址已复制', 'Contract address copied')), () => {}));
  }
  fillToken();
  $('#tkCopy').addEventListener('click', () => {
    navigator.clipboard?.writeText(FIGXI_CA).then(() => toast(L('合约地址已复制', 'Contract address copied')), () => {});
  });
  const isToken = () => location.hash === '#/figxi';
  function showView(token, anchor) {
    mainView.hidden = token; tokenView.hidden = !token;
    $$('[data-token-link]').forEach(x => x.classList.toggle('on', token));
    document.title = token ? `$FIGXI · ${TITLE[lang]}` : TITLE[lang];
    if (token) window.scrollTo({ top: 0, behavior: 'auto' });
    else if (anchor && !anchor.startsWith('#/')) { let t = null; try { t = document.querySelector(anchor); } catch (e) {} if (t) requestAnimationFrame(() => t.scrollIntoView({ behavior: 'auto' })); }
    document.body.classList.toggle('sheet-open', false);
  }
  // leaving the token page through any in-page link: show the main view first, so the usual handlers can scroll
  document.addEventListener('click', e => {
    if (tokenView.hidden) return;
    const link = e.target.closest('a[href^="#"]');
    if (!link || link.hasAttribute('data-token-link')) return;
    const h = link.getAttribute('href');
    showView(false, h.length > 1 ? h : '#top');
  }, true);
  window.addEventListener('hashchange', () => { if (isToken()) showView(true); else if (!tokenView.hidden) showView(false, location.hash || '#top'); });
  if (isToken()) showView(true);

  /* ---------------- search (Ctrl K) ---------------- */
  const SECTIONS = [
    ['体验场', 'Playground', 'i-sparkles', () => goTab('models')], ['GPU 租用', 'GPU rental', 'i-chip', () => goTab('rental')],
    ['运行节点', 'Run a node', 'i-gpu', () => go('#earn')], ['闲置时长', 'Idle planner', 'i-moon', () => go('#planner')],
    ['路由', 'Routing', 'i-route', () => go('#routing')], ['智能体', 'Agents', 'i-bot', () => go('#agents')],
    ['抗量子安全', 'Quantum security', 'i-lock', () => go('#quantum')], ['$FIGXI', '$FIGXI', 'i-coins', () => { location.hash = '#/figxi'; }],
    ['模型目录', 'Catalog', 'i-grid', () => go('#catalog')], ['常见问题', 'FAQ', 'i-file', () => go('#faq')],
  ];
  const go = h => $(h).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  const goTab = t => { setTab(t); $('#demo').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); };
  const search = $('#search'), sInput = $('#searchInput'), sList = $('#searchList');
  $('#searchKbd').textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
  let sItems = [], sAct = 0;
  const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hl = (t, q) => { if (!q) return esc(t); const i = t.toLowerCase().indexOf(q); return i < 0 ? esc(t) : esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length)); };
  function runSearch() {
    const q = sInput.value.trim().toLowerCase();
    const match = (...ts) => !q || ts.some(t => t.toLowerCase().includes(q));
    const groups = [
      ['GPU', GPUS.filter(g => match(g.name, g.vram + ' gb')).slice(0, q ? 8 : 4).map(g => ({ ic: 'b-nvidia', name: g.name, sub: `${g.vram} GB · ${money(g.rate)} / hr`, run: () => {
        if (RATE_LIST.some(r => r.name === g.name)) { selGpu = g.name; instSecs = 0; instCost = 0; instOn = true; renderAll(); goTab('rental'); }
        else { $('#vramRange').value = Math.min(180, Math.max(8, g.vram)); renderRoute(); goTab('routing'); }
      } }))],
      [L('模型', 'Models'), [...MODELS, ...EXTRA_MODELS].filter(m => match(m.name, ...KIND_NAME[m.kind])).slice(0, q ? 8 : 4).map(m => ({ ic: KIND_ICON[m.kind], name: m.name, sub: m.price ? `${L(...KIND_NAME[m.kind])} · ${money(m.price)}` : L(...KIND_NAME[m.kind]), run: () => {
        if (m.id && [...$('#modelSel').options].some(o => o.value === m.id)) { $('#modelSel').value = m.id; updatePrice(); goTab('models'); } else { go('#catalog'); }
      } }))],
      [L('页面', 'Pages'), SECTIONS.filter(([zh, en]) => match(zh, en)).map(([zh, en, ic, run]) => ({ ic, name: L(zh, en), sub: '', run }))],
    ].filter(([, it]) => it.length);
    sItems = groups.flatMap(([, it]) => it); sAct = 0;
    let n = 0;
    sList.innerHTML = groups.length ? groups.map(([g, it]) => `<div class="search-group">${g}</div>` + it.map(x => `<button class="search-item" role="option" data-i="${n++}">${icon(x.ic)}<b>${hl(x.name, q)}</b><small>${x.sub}</small></button>`).join('')).join('')
      : `<div class="search-empty">${L('没有找到', 'Nothing found for')} “${esc(sInput.value.trim())}”</div>`;
    markAct();
  }
  function markAct() { $$('.search-item', sList).forEach(b => b.classList.toggle('act', +b.dataset.i === sAct)); $(`.search-item[data-i="${sAct}"]`, sList)?.scrollIntoView({ block: 'nearest' }); }
  function openSearch() { search.classList.add('open'); sInput.setAttribute('aria-expanded', 'true'); runSearch(); }
  function closeSearch() { search.classList.remove('open', 'sheet-mode'); sInput.setAttribute('aria-expanded', 'false'); }
  function pick(i) { const it = sItems[i]; if (!it) return; closeSearch(); sInput.value = ''; sInput.blur(); it.run(); }
  sInput.addEventListener('focus', openSearch);
  sInput.addEventListener('input', runSearch);
  sInput.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sAct = Math.min(sItems.length - 1, sAct + 1); markAct(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sAct = Math.max(0, sAct - 1); markAct(); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(sAct); }
    else if (e.key === 'Escape') { closeSearch(); sInput.blur(); }
  });
  sList.addEventListener('mousedown', e => e.preventDefault());
  sList.addEventListener('click', e => { const b = e.target.closest('.search-item'); if (b) pick(+b.dataset.i); });
  sList.addEventListener('mousemove', e => { const b = e.target.closest('.search-item'); if (b && +b.dataset.i !== sAct) { sAct = +b.dataset.i; markAct(); } });
  document.addEventListener('click', e => { if (!e.target.closest('#search') && !e.target.closest('[data-search-open]')) closeSearch(); });
  addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (innerWidth <= 1024) search.classList.add('sheet-mode'); sInput.focus(); openSearch(); }
  });
  $$('[data-search-open]').forEach(b => b.addEventListener('click', () => { closeSheet(); search.classList.add('sheet-mode'); sInput.focus(); openSearch(); }));

  /* ---------------- bridge for the dashboard (assets/dash.js) ---------------- */
  const hooks = [];
  window.FIGXI = {
    get lang() { return lang; }, L, live, feat, FIGXI_CA, FLAP_URL, api, sleep, MODELS, EXTRA_MODELS, GPUS, KIND_ICON, KIND_NAME,
    money, fmt, icon, modelIco, toast, errText, readDataUrl, paint: paintOutput,
    get balance() { return balance; }, setBalance, get account() { return live.me ? live.me.address : account; },
    openWallet: () => (live.me ? openAccount() : openModal()), openModal, openTopup, setSignedOut, applyLang,
    setLang: l => { lang = l; applyLang(); },
    on: f => hooks.push(f), emit: what => hooks.forEach(f => { try { f(what); } catch (e) { console.error(e); } }),
  };

  /* ---------------- boot ---------------- */
  heroArt();
  applyLang();
  renderJobCard(0);

  /* ---------------- boot the live backend ---------------- */
  (async () => {
    try {
      const r = await fetch('/api/config', { credentials: 'same-origin' });
      if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return;
      live.cfg = await r.json();
    } catch (e) { return; }
    if (Array.isArray(live.cfg.catalog) && live.cfg.catalog.length) MODELS.splice(0, MODELS.length, ...live.cfg.catalog);
    document.documentElement.classList.toggle('is-live', feat('accounts'));
    if (feat('accounts')) {
      setText($('#wmNote'), '钱包会被请求切换到 BNB Smart Chain，然后签一条登录消息：只证明地址归你，不发送交易，不花 gas。', 'Your wallet is asked to switch to BNB Smart Chain, then to sign in with a message that costs no gas and sends no transaction.');
      setBalance(0);
      try { const me = await api('/me'); if (me.address) setSignedIn(me); } catch (e) {}
    }
    renderAll();
    window.FIGXI.emit('cfg');
  })();
})();
