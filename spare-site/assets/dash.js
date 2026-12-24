/* Figxi dashboard (#/app/...): overview for agents, playground, catalog, 3D, outputs, GPU marketplace,
   instances, billing, settings and docs. It reads everything from window.FIGXI (app.js): the same
   catalog, prices, credits, wallet sign-in and API. With the server's features switched on, outputs
   and top-ups are real; without them the playground draws a labelled demo in the browser. GPU rental
   has no provider connected yet, so renting says so and charges nothing. */
(() => {
  'use strict';
  const F = window.FIGXI;
  const root = document.getElementById('dashView');
  if (!F || !root) return;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const L = (zh, en) => F.L(zh, en);
  const ic = (id, cls) => F.icon(id, cls);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n, d = 4) => Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const short = a => (a ? a.slice(0, 6) + '…' + a.slice(-4) : '');

  /* ---------------- pages ---------------- */
  const GROUPS = [null, ['模型', 'Models'], ['GPU', 'GPUs'], ['账户', 'Account']];
  const PAGES = [
    { id: 'overview', ico: 'l-house', t: ['概览', 'Overview'], g: 0 },
    { id: 'store', ico: 'l-shopping-bag', t: ['商店', 'Store'], g: 0 },
    { id: 'token', ico: 'i-coins', t: ['$FIGXI', '$FIGXI'], g: 0 },
    { id: 'playground', ico: 'l-sparkles', t: ['体验场', 'Playground'], g: 1 },
    { id: 'catalog', ico: 'l-layout-grid', t: ['模型目录', 'Catalog'], g: 1 },
    { id: '3d', ico: 'l-box', t: ['3D', '3D'], g: 1 },
    { id: 'outputs', ico: 'l-images', t: ['作品', 'Outputs'], g: 1 },
    { id: 'marketplace', ico: 'l-store', t: ['GPU 市场', 'Marketplace'], g: 2 },
    { id: 'instances', ico: 'l-server', t: ['我的实例', 'My instances'], g: 2 },
    { id: 'computers', ico: 'l-monitor', t: ['我的电脑', 'Computers'], g: 2 },
    { id: 'serverless', ico: 'l-boxes', t: ['无服务器', 'Serverless'], g: 2 },
    { id: 'api', ico: 'l-plug', t: ['API 与 x402', 'API & x402'], g: 3 },
    { id: 'billing', ico: 'l-wallet', t: ['账单', 'Billing'], g: 3 },
    { id: 'sshkeys', ico: 'l-key-round', t: ['SSH 密钥', 'SSH keys'], g: 3 },
    { id: 'settings', ico: 'l-settings', t: ['设置', 'Settings'], g: 3 },
    { id: 'docs', ico: 'i-file', t: ['文档', 'Docs'], g: -1 },
  ];
  const pageOf = id => PAGES.find(p => p.id === id) || PAGES[0];

  /* ---------------- model data ---------------- */
  const DESC = {
    'flux-schnell': ['几秒出图，适合草稿和灵感。', 'Fast images in seconds, for drafts and ideas.'],
    'z-image': ['中英文提示词都能出写实图像。', 'Photoreal images from prompts in English or Chinese.'],
    'qwen-image': ['图里的文字清晰可读。', 'Images with clear, readable words in them.'],
    'flux-dev': ['细节更多，人脸和文字更精细。', 'Detailed images with finer faces and text.'],
    'ltx-video': ['几秒钟生成一段 5 秒短视频。', 'Five-second clips, made in seconds.'],
    'wan-video': ['紧跟提示词的 5 秒 480p 视频。', 'Five-second 480p clips that follow the prompt closely.'],
    'minimax-speech': ['把文字读成自然的语音。', 'Natural voice from text.'],
    'chatterbox': ['富有表现力的语音。', 'Expressive speech from text.'],
    'trellis': ['用一张图片生成带贴图的 3D 资产。', 'A textured 3D asset from one image.'],
  };
  const EXTRA_DESC = {
    'Seedream 4.0': ['精致、细节丰富的各种风格图像。', 'Polished, detailed images in any style.'],
    'P-Image': ['短提示词也能自动补全成好图。', 'Fast images that fill out a short prompt on their own.'],
    'WAN 2.6 Image': ['干净、紧跟提示词的图像。', 'Clean images that follow the prompt closely.'],
    'Vidu Q3': ['带声音和音乐的 720p 片段。', 'Clips at 720p, with sound and music.'],
    'Seedance 2.5': ['自带原声的长片段。', 'Longer clips with native sound.'],
  };
  const MAXP = { image: 1000, video: 1000, voice: 5000 };
  const models = kind => F.MODELS.filter(m => !kind || m.kind === kind);
  const unitTail = m => { const u = (m.unit && m.unit[F.lang === 'en' ? 1 : 0]) || ''; return u.split(' · ').slice(1).join(' · ') || u; };
  const perText = m => `${num(m.price, m.price < 0.01 ? 4 : 3)} ${L('积分', 'credits')} ${L('/', 'per')} ${esc(unitTail(m))}`;
  const kindName = k => L(...(F.KIND_NAME[k] || [k, k]));

  /* ---------------- state ---------------- */
  const st = { page: 'overview', kind: 'image', sel: {}, cat: 'all', vram: 0, outKind: 'all', storeTab: 'browse', slTab: 'curl', agent: 'claude', setup: 'agent', making: false, img3d: null, img3dName: '', collapsed: false, navOpen: false, result: null };
  let jobs = null, deposits = null;
  const signed = () => Boolean(F.live.me);
  const needWallet = () => F.feat('accounts') && !signed();
  const DEMO_KEY = 'figxi-demo-outputs';
  const demoList = () => { try { return JSON.parse(localStorage.getItem(DEMO_KEY) || '[]'); } catch (e) { return []; } };
  const saveDemo = list => { try { localStorage.setItem(DEMO_KEY, JSON.stringify(list.slice(0, 60))); } catch (e) { F.toast(L('浏览器存储已满', 'Browser storage is full')); } };
  const liveOutputs = () => F.feat('outputs') && signed();
  function outputs() {
    if (liveOutputs()) {
      return (jobs || []).map(j => {
        const m = F.MODELS.find(x => x.id === j.model) || { name: j.model };
        return { id: j.id, model: j.model, name: m.name, kind: j.kind, prompt: j.prompt, status: j.status, url: j.output && j.output.url, cost: j.cost, free: j.free, t: Date.parse(j.createdAt) || 0 };
      });
    }
    return demoList();
  }
  async function loadLive() {
    if (!signed()) { jobs = null; deposits = null; return; }
    try { jobs = (await F.api('/jobs')).jobs || []; } catch (e) { jobs = []; }
    if (F.feat('deposits')) { try { deposits = (await F.api('/deposits')).deposits || []; } catch (e) { deposits = []; } }
  }

  /* ---------------- shell ---------------- */
  function shell() {
    const groups = GROUPS.map((g, gi) => {
      const items = PAGES.filter(p => p.g === gi).map(p => `<a class="d-nav-i${p.id === st.page ? ' on' : ''}" href="#/app/${p.id}" data-p="${p.id}">${ic(p.ico)}<span>${L(...p.t)}</span></a>`).join('');
      return (g ? `<div class="d-nav-h">${L(...g)}</div>` : '') + items;
    }).join('');
    const who = F.account;
    root.innerHTML = `
      <aside class="d-side">
        <div class="d-brand"><a href="#top" class="d-home" title="${L('返回首页', 'Back to the home page')}"><svg class="brand-mark" viewBox="0 0 100 100" aria-hidden="true"><use href="#i-mark"/></svg><span>FIGXI</span></a>
          <button class="d-iconbtn" data-d-collapse aria-label="${L('收起侧栏', 'Collapse the sidebar')}">${ic('i-panel')}</button></div>
        <div class="d-findwrap"><button class="d-find" id="dFind" data-d-pal>${ic('i-search')}<span class="d-find-ph">${L('查找…', 'Find…')}</span><kbd>Ctrl</kbd><kbd>K</kbd></button></div>
        <nav class="d-nav">${groups}</nav>
        <div class="d-sfoot"><button class="d-wallet" data-d-wallet>${ic('i-wallet')}<span class="d-w-t"><b>${who ? short(who) : L('连接钱包', 'Connect wallet')}</b>${who ? `<small>${num(F.balance)} ${L('积分', 'credits')}</small>` : ''}</span></button></div>
      </aside>
      <div class="d-main">
        <header class="d-top"><button class="d-iconbtn d-menu" data-d-menu aria-label="${L('菜单', 'Menu')}">${ic('i-menu')}</button><span class="d-crumb">${L(...pageOf(st.page).t)}</span>
          <div class="d-top-r"><button class="d-buy" data-d-buy>${L('购买积分', 'Buy credits')}</button><a class="d-docs" href="#/app/docs">${L('文档', 'Docs')}</a></div></header>
        <div class="d-body" id="dBody"></div>
      </div>
      <div class="d-scrim" data-d-menu></div>`;
    root.classList.toggle('collapsed', st.collapsed);
    root.classList.toggle('nav-open', st.navOpen);
  }
  function paint() {
    shell();
    const body = $('#dBody');
    const g = GATE[st.page];
    body.innerHTML = g && !F.account ? gate(g) : (VIEWS[st.page] || VIEWS.overview)();
    after();
  }
  const head = (t, sub) => `<div class="d-ph"><h1>${t}</h1><p>${sub}</p></div>`;
  const card = (ico, t, sub, inner, cls = '') => `<section class="d-card ${cls}"><div class="d-card-h">${ic(ico)}<div><b>${t}</b><small>${sub}</small></div></div><div class="d-card-b">${inner}</div></section>`;
  const empty = (ico, t, btn = '') => `<div class="d-empty">${ic(ico)}<p>${t}</p>${btn}</div>`;
  const seg = (name, items, cur) => `<div class="d-seg" data-seg="${name}">${items.map(([v, t]) => `<button data-v="${v}" class="${String(v) === String(cur) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  // account pages ask for a wallet first, as a sign-in card
  const GATE = {
    api: { t: ['API 与 x402', 'API & x402'], sub: ['用密钥从你的代码或智能体调用 Figxi，费用从你的 Figxi 积分扣除。', 'Call Figxi from your own code or agent with a key, and pay with your Figxi credits.'], h: ['登录后创建 API 密钥', 'Sign in to make API keys'], p: ['连接存有你积分的钱包。', 'Connect the wallet that holds your credits.'] },
    billing: { t: ['账单', 'Billing'], sub: ['你的积分余额、充值和花费。1 积分 = 1 美元。', 'Your credits, top-ups and spending. One credit is one dollar.'], h: ['登录后查看账单', 'Sign in to see your billing'], p: ['连接存有你积分的钱包。', 'Connect the wallet that holds your credits.'] },
    sshkeys: { t: ['SSH 密钥', 'SSH keys'], sub: ['新实例会使用这里的公钥，让你通过 SSH 连接。', 'New instances use the public keys here so you can connect over SSH.'], h: ['登录后添加 SSH 密钥', 'Sign in to add SSH keys'], p: ['连接你租用 GPU 时使用的钱包。', 'Connect the wallet you rent GPUs with.'] },
    computers: { t: ['我的电脑', 'Computers'], sub: ['一台为你的智能体一直开着的云电脑，一键就绪，按秒付费。', 'A cloud computer that stays on for your agents, ready in one click and paid by the second.'], h: ['登录后启动一台电脑', 'Sign in to start a computer'], p: ['连接存有你积分的钱包。', 'Connect the wallet that holds your credits.'] },
    instances: { t: ['我的实例', 'My instances'], sub: ['你正在租用的 GPU，以及最近一天内结束的。', 'The GPUs you rent now, and those that ended in the last day.'], h: ['登录后租用 GPU', 'Sign in to rent a GPU'], p: ['连接存有你积分的钱包。', 'Connect the wallet that holds your credits.'] },
  };
  const gateCard = (h, p) => `<section class="d-gate"><span class="d-gate-ic">${ic('i-wallet')}</span><b>${h}</b><p>${p}</p><button class="d-foil" data-d-wallet>${L('连接钱包', 'Connect wallet')}</button></section>`;
  const gate = g => `<div class="d-narrow">${head(L(...g.t), L(...g.sub))}${gateCard(L(...g.h), L(...g.p))}</div>`;
  const SL_CODE = {
    curl: (b, m) => `curl ${b}/chat/completions \\\n  -H "Authorization: Bearer $FIGXI_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"model":"${m}","messages":[{"role":"user","content":"Say hello in five words."}]}'`,
    py: (b, m) => `import os\nfrom openai import OpenAI\n\nclient = OpenAI(base_url="${b}", api_key=os.environ["FIGXI_KEY"])\nr = client.chat.completions.create(\n    model="${m}",\n    messages=[{"role": "user", "content": "Say hello in five words."}],\n)\nprint(r.choices[0].message.content)`,
    js: (b, m) => `import OpenAI from "openai";\n\nconst client = new OpenAI({ baseURL: "${b}", apiKey: process.env.FIGXI_KEY });\nconst r = await client.chat.completions.create({\n  model: "${m}",\n  messages: [{ role: "user", content: "Say hello in five words." }],\n});\nconsole.log(r.choices[0].message.content);`,
  };
  // models the Store offers for Serverless; each names the GPU it runs on
  const STORE = [
    { name: 'Qwen2.5 Coder 32B', by: 'Alibaba', ico: 'i-terminal', gpu: 'A100 PCIe', d: ['写代码、修代码，能完成智能体任务，支持长上下文。', 'Writes and fixes code and works through agent tasks, with a long context.'] },
    { name: 'Llama 3.1 8B Instruct', by: 'Meta', ico: 'i-bot', gpu: 'L4', d: ['快速、便宜的对话模型，适合客服、摘要和分类。', 'A fast, low-cost chat model for support, summaries and sorting text.'] },
    { name: 'Whisper Large v3', by: 'OpenAI', ico: 'i-wave', gpu: 'RTX A4000', d: ['把语音和视频转成文字，支持近百种语言。', 'Turns speech and video into text, in close to a hundred languages.'] },
  ];
  function openInstall(name) {
    const x = STORE.find(y => y.name === name); if (!x) return;
    const g = F.GPUS.find(y => y.name === x.gpu);
    $('#rentBody').innerHTML = `<div class="modal-head"><h2 id="rmTitle">${L('安装', 'Install')} ${esc(x.name)}</h2><button class="icon-btn" aria-label="Close" data-rent-close>${ic('i-x')}</button></div>
      <div class="rm-spec"><div><small>GPU</small><b>${esc(g.name)}</b></div><div><small>VRAM</small><b>${g.vram} GB</b></div><div><small>${L('每小时', 'Per hour')}</small><b>${num(g.rate, 2)} ${L('积分', 'credits')}</b></div></div>
      <p>${L('无服务器还没有开放：Figxi 还没有接入算力供应商。开放后，安装会给这个模型一个自己的接口，只在有请求时按秒扣积分。', 'Serverless is not open yet: Figxi has no compute provider connected. Once it opens, installing gives this model its own endpoint, charged by the second only while it serves requests.')}</p>
      <p class="rm-strong">${L('现在不会安装，也不会扣任何积分。', 'Nothing is installed or charged now.')}</p>
      <div class="rm-act"><button class="btn btn-ghost" data-rent-close>${L('知道了', 'Got it')}</button><a class="btn btn-primary" href="#/app/playground" data-rent-close>${L('改用体验场', 'Use the Playground')}</a></div>`;
    $('#rentModal').classList.add('on');
  }
  const walletBtn = (txt = L('连接钱包', 'Connect wallet')) => `<button class="d-foil" data-d-wallet>${txt}</button>`;

  /* ---------------- views ---------------- */
  const AGENTS = [
    { id: 'claude', name: 'Claude Code', ico: 'b-claudecode', file: 'CLAUDE.md' },
    { id: 'codex', name: 'Codex', ico: 'b-codex', file: 'AGENTS.md' },
    { id: 'cursor', name: 'Cursor', ico: 'b-cursor', file: '.cursor/rules/figxi.mdc' },
    { id: 'other', name: ['其他智能体', 'Other agents'], ico: 'i-bot', file: null },
  ];
  const agentName = a => (Array.isArray(a.name) ? L(...a.name) : a.name);
  const promptFor = a => `# Set up Figxi

Figxi (https://figxi.run) makes images, video, voice and 3D assets, and rents NVIDIA GPUs, paid in Figxi credits on BNB Chain.

1. Read my API key from the environment variable FIGXI_KEY. If it is not set, stop and ask me to create one at https://figxi.run/#/app.
2. Read https://figxi.run/#/app/docs before you make a request, and use only the models and prices listed there.
3. Before each output or rental, tell me its price in credits and wait for my yes.
4. ${a.file ? `Add these rules to ${a.file}, so you keep them in later sessions.` : 'Keep these rules in your instructions, so you keep them in later sessions.'}`;
  const VIEWS = {
    overview() {
      const a = AGENTS.find(x => x.id === st.agent) || AGENTS[0];
      const tiles = AGENTS.map(x => `<button class="d-agent${x.id === a.id ? ' on' : ''}" data-agent="${x.id}">${ic(x.ico, 'ico')}<span>${agentName(x)}</span></button>`).join('');
      const s1 = signed() || (F.account && !F.feat('accounts'))
        ? `<p class="d-ok">${ic('i-check')}${L('已连接', 'Connected')} ${short(F.account)}</p>`
        : walletBtn();
      const agentSteps = `
        <li><b>${L('用钱包登录', 'Sign in with your wallet')}</b><p>${L('连接为你的智能体付费的钱包。', 'Connect the wallet that pays for your agent.')}</p>${s1}</li>
        <li><b>${L('创建 API 密钥', 'Create an API key')}</b><p>${L('你的智能体用这个密钥调用 Figxi，就像用你的钱包一样。', 'Your agent calls Figxi with the key, as your wallet.')}</p><span class="d-soon">${L('API 密钥会随智能体 API 一起开放', 'API keys open with the agent API')}</span></li>
        <li><b>${L('给智能体发提示词', 'Prompt your agent')}</b><p>${L('把这段粘贴给你的智能体。智能体 API 开放后即可使用。', 'Paste this into your agent. It works once the agent API is open.')}</p>
          <div class="d-code"><div class="d-code-h"><span>${esc(agentName(a))} ${L('指南', 'guide')}</span><button class="d-foil d-sm" data-copy-prompt>${ic('i-copy')}${L('复制提示词', 'Copy prompt')}</button></div><pre id="dPrompt">${esc(promptFor(a))}</pre></div></li>
        <li><b>${L('等待你的智能体', 'Waiting for your agent')}</b><p>${L('带着你的密钥的请求到达时，会显示在这里。', 'Figxi shows here when a request comes with one of your keys.')}</p><p class="d-wait"><i></i>${L('还没有请求', 'No requests yet')}</p></li>`;
      const manual = `
        <li><b>${L('连接钱包', 'Connect a wallet')}</b><p>${L('BNB Smart Chain 上的任意浏览器钱包。', 'Any browser wallet on BNB Smart Chain.')}</p>${s1}</li>
        <li><b>${L('充值积分', 'Top up credits')}</b><p>${L('用 USDT、USDC、BNB 或 ZEC 充值，1 积分 = 1 美元。', 'Top up with USDT, USDC, BNB or ZEC. One credit is one dollar.')}</p><button class="d-btn" data-d-buy>${L('购买积分', 'Buy credits')}</button></li>
        <li><b>${L('生成作品', 'Make outputs')}</b><p>${L('在体验场生成图像、视频和语音，按次付费。', 'Make images, video and voice in the Playground, paid per output.')}</p><a class="d-btn" href="#/app/playground">${L('打开体验场', 'Open the Playground')}</a></li>
        <li><b>${L('租一张 GPU', 'Rent a GPU')}</b><p>${L('28 张 NVIDIA GPU，按秒计费。', '28 NVIDIA GPUs, billed by the second.')}</p><a class="d-btn" href="#/app/marketplace">${L('打开 GPU 市场', 'Open the Marketplace')}</a></li>`;
      return `<div class="d-ov"><div class="d-ov-mark d-ov-${a.id}">${ic(a.ico)}</div>
        ${head(L('把你的智能体接入 Figxi', 'Connect your agent to Figxi'), L('选择你的智能体，然后用一段提示词完成设置，或按手动步骤来。', 'Pick your agent, then set it up with one prompt or follow the manual setup guide.'))}
        <div class="d-agents">${tiles}</div>
        ${seg('setup', [['agent', L('智能体设置', 'Agent setup')], ['manual', L('手动设置', 'Manual setup')]], st.setup)}
        <ol class="d-steps">${st.setup === 'agent' ? agentSteps : manual}</ol></div>`;
    },
    playground() {
      const list = models(st.kind);
      const m = list.find(x => x.id === st.sel[st.kind]) || list[0];
      if (m) st.sel[st.kind] = m.id;
      const kinds = ['image', 'video', 'voice'].filter(k => models(k).length);
      const rows = list.map(x => `<button class="d-mrow${x.id === m.id ? ' on' : ''}" data-model="${x.id}"><span class="d-mic">${ic(F.modelIco(x))}</span><span class="d-mt"><b>${esc(x.name)}</b><small>${kindName(x.kind)} · ${perText(x)}</small></span>${x.id === m.id ? `<span class="d-tick">${ic('i-check')}</span>` : ''}</button>`).join('');
      const info = st.kind === 'image' ? [L('尺寸', 'Size'), '1024 × 1024'] : st.kind === 'video' ? [L('时长', 'Length'), unitTail(m)] : [L('计价', 'Billed'), L('按字符', 'By characters')];
      return head(L('体验场', 'Playground'), L('用一段提示词生成图像、视频和语音。', 'Make images, video, and voice from a prompt.')) +
        card('i-sparkles', L('新作品', 'New output'), L('现成的媒体模型', 'Ready media models'), `
          <div class="d-two">
            <div><div class="d-lab">${L('模型', 'Model')}</div>${seg('kind', kinds.map(k => [k, kindName(k)]), st.kind)}<div class="d-mlist">${rows}</div>
              <div class="d-kv"><b>${info[0]}</b><span>${esc(info[1])}</span></div></div>
            <div><div class="d-lab">${st.kind === 'voice' ? L('要朗读的文本', 'Text to read') : L('提示词', 'Prompt')}<span class="d-count" id="dCount">0 / ${MAXP[st.kind]}</span></div>
              <textarea id="dPromptIn" maxlength="${MAXP[st.kind]}" placeholder="${st.kind === 'voice' ? L('你好，欢迎来到 Figxi。', 'Hello, and welcome to Figxi.') : L('黄昏时的灯塔，胶片质感，柔光', 'A lighthouse at dusk, film photo, soft light')}"></textarea>
              <p class="d-hint">${L('Cmd 或 Ctrl + Enter 直接生成。', 'Cmd or Ctrl + Enter makes it.')}</p>
              ${priceRow(m, 'make')}</div>
          </div>`) + result() + outputsBlock(st.kind === 'voice' ? 'voice' : null, true);
    },
    catalog() {
      const kinds = [['all', L('全部', 'All')], ['image', kindName('image')], ['video', kindName('video')], ['voice', kindName('voice')], ['3d', '3D']];
      const live = models(st.cat === 'all' ? null : st.cat).map(m => `<article class="d-cat"><div class="d-cat-h">${ic(F.modelIco(m))}<div><b>${esc(m.name)}</b><small>${kindName(m.kind)}</small></div></div>
        <div class="d-cat-b"><p>${L(...(DESC[m.id] || ['', '']))}</p><div class="d-cat-f"><b>${perText(m)}</b><a class="d-btn d-sm" href="#/app/${m.kind === '3d' ? '3d' : 'playground'}?model=${m.id}">${L('试试', 'Try')}</a></div></div></article>`);
      const extra = F.EXTRA_MODELS.filter(m => st.cat === 'all' || m.kind === st.cat).map(m => `<article class="d-cat"><div class="d-cat-h">${ic(F.modelIco(m))}<div><b>${esc(m.name)}</b><small>${kindName(m.kind)}</small></div></div>
        <div class="d-cat-b"><p>${L(...(EXTRA_DESC[m.name] || ['', '']))}</p><div class="d-cat-f"><span class="d-soon">${L('即将上线', 'Coming soon')}</span></div></div></article>`);
      return head(L('模型目录', 'Catalog'), L('现成的媒体模型，每个都标明单次价格。', 'Ready media models, each with its price per output.')) + seg('cat', kinds, st.cat) + `<div class="d-cats">${live.concat(extra).join('')}</div>`;
    },
    '3d'() {
      const m = models('3d')[0];
      if (!m) return head('3D', L('3D 模型暂未开放。', 'No 3D model is offered right now.'));
      const imgs = outputs().filter(o => o.kind === 'image' && (o.url || o.demo)).slice(0, 8);
      const pick = imgs.length
        ? `<div class="d-picks">${imgs.map(o => `<button class="d-pick" data-pick="${esc(o.id)}">${thumb(o)}</button>`).join('')}</div>`
        : empty('i-image', L('你在体验场生成的图像会显示在这里。', 'The images you make in the Playground show up here.'), `<a class="d-btn" href="#/app/playground">${L('打开体验场', 'Open the Playground')}</a>`);
      const drop = st.img3d
        ? `<div class="d-drop has"><img alt="" src="${st.img3d}"><span>${esc(st.img3dName)}</span><button class="d-btn d-sm" data-clear-img>${L('换一张', 'Choose another')}</button></div>`
        : `<label class="d-drop" id="dDrop">${ic('i-upload')}<b>${L('拖入图片，或选择文件', 'Drop an image, or choose a file')}</b><small>${L('PNG、JPEG 或 WebP，最大 4 MB。', 'PNG, JPEG, or WebP, up to 4 MB.')}<br>${L('纯色背景上的单个物体效果最好。', 'One object on a plain background works best.')}</small><input type="file" id="dFile" accept="image/png,image/jpeg,image/webp" hidden></label>`;
      return head('3D', L('用一张图片生成带贴图的 3D 资产。', 'Make a 3D asset with textures from one image.')) +
        card('i-cube', L('新 3D 资产', 'New 3D asset'), L('来自一张图片', 'From one image'), `
          <div class="d-two">
            <div><div class="d-lab">${L('模型', 'Model')}</div><div class="d-mlist"><button class="d-mrow on"><span class="d-mic">${ic('i-cube')}</span><span class="d-mt"><b>${esc(m.name)}</b><small>3D · ${perText(m)}</small></span><span class="d-tick">${ic('i-check')}</span></button></div>
              <div class="d-lab">${L('来自你的作品', 'From your outputs')}</div>${pick}</div>
            <div><div class="d-lab">${L('图片', 'Image')}</div>${drop}${priceRow(m, 'make3d')}</div>
          </div>`) + result('3d') + outputsBlock('3d', true);
    },
    outputs() {
      const all = outputs();
      const list = all.filter(o => st.outKind === 'all' || o.kind === st.outKind);
      const where = liveOutputs() ? L('保存在你的账户里', 'saved to your account') : L('只保存在这个浏览器里', 'kept in this browser only');
      const n = all.length;
      return head(L('作品', 'Outputs'), L(`${n} 个作品，${where}。`, `${n} ${n === 1 ? 'output' : 'outputs'}, ${where}.`)) +
        (all.length ? seg('outKind', [['all', L('全部', 'All')], ['image', kindName('image')], ['video', kindName('video')], ['voice', kindName('voice')], ['3d', '3D']], st.outKind) + grid(list)
          : `<section class="d-card">${empty('i-gallery', L('还没有作品。', 'No output yet.'), `<a class="d-foil" href="#/app/playground">${L('去体验场生成一个', 'Make one in the Playground')}</a>`)}</section>`);
    },
    marketplace() {
      const steps = [[0, L('任意', 'Any')], [24, '24 GB+'], [48, '48 GB+'], [80, '80 GB+'], [141, '141 GB+']];
      const list = F.GPUS.filter(g => g.vram >= st.vram).slice().sort((a, b) => a.rate - b.rate || a.vram - b.vram);
      const rows = list.map((g, k) => `<tr><td><b>${esc(g.name)}</b>${k === 0 ? `<span class="d-tag">${L('最低价', 'Lowest price')}</span>` : ''}</td><td>${g.vram} GB</td>
        <td class="d-price"><span><s>$${g.list.toFixed(2)}</s> <b>$${g.rate.toFixed(2)}</b> /hr</span><small>$${(g.rate / 3600).toFixed(6)} ${L('每秒', 'per second')}</small></td><td><button class="d-btn d-sm" data-rent="${esc(g.name)}">${L('租用', 'Rent')}</button></td></tr>`).join('');
      const feats = [
        ['i-terminal', L('SSH 和 Jupyter', 'SSH and Jupyter'), L('添加 SSH 密钥，选一张 GPU 即可连接。每个实例也提供 Jupyter 笔记本。', 'Add your SSH key, pick a GPU, and connect. Every instance also serves Jupyter for notebooks.')],
        ['i-zap', L('按秒计费', 'Billed per second'), L('只为运行的秒数付费，从 Figxi 积分扣除。没有合约，没有最短期限。', 'Pay only for the seconds it runs, in Figxi credits. No contract and no minimum term.')],
        ['i-shield', L('GPU 被占用不收费', 'Nothing for a busy GPU'), L('租用时 GPU 正忙，不收任何费用。换一张，或租最便宜的可用 GPU。', 'A GPU that is busy when you rent it charges nothing. Pick another, or rent the cheapest available one.')],
        ['i-server', L('随租用的磁盘', 'A disk for the rental'), L('实例的磁盘随租用结束而结束，数据请另存。', 'The disk of an instance ends with the rental, so keep your data elsewhere.')],
      ].map(([i, t, d]) => `<div>${ic(i)}<b>${t}</b><p>${d}</p></div>`).join('');
      return head(L('GPU 市场', 'Marketplace'), L('租一张带 SSH 和 Jupyter 的 NVIDIA GPU，按秒用 Figxi 积分计费。', 'Rent an NVIDIA GPU with SSH and Jupyter, billed by the second in Figxi credits.')) +
        `<section class="d-card"><div class="d-card-h">${ic('i-chip')}<div><b>GPU</b><small>${F.GPUS.length} ${L('张 GPU，价格从低到高。租用时检查是否可用。', 'GPUs, lowest price first. Availability is checked when you rent.')}</small></div><span class="d-pill">${L('上线期 7 折', '30% off at launch')}</span></div>
          <div class="d-card-b d-flush"><div class="d-mk-bar"><span class="d-lab">VRAM</span>${seg('vram', steps, st.vram)}<button class="d-foil d-sm" data-rent="${list[0] ? esc(list[0].name) : ''}">${L('租用最便宜的可用 GPU', 'Rent the cheapest available')}</button></div>
          <table class="d-table"><thead><tr><th>GPU</th><th>VRAM</th><th class="d-price">${L('价格', 'Price')}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></section>
        <section class="d-feats">${feats}</section>`;
    },
    store() {
      const cards = STORE.map(x => {
        const g = F.GPUS.find(y => y.name === x.gpu);
        return `<div class="d-cat"><div class="d-cat-h">${ic(x.ico)}<div><b>${esc(x.name)}</b><small>${L('模型来自', 'Model by')} ${esc(x.by)}</small></div></div>
          <div class="d-cat-b"><p>${L(...x.d)}</p><div class="d-cat-f"><b>${L(`${esc(g.name)}，${g.vram} GB GPU，${num(g.rate, 2)} 积分/小时`, `${esc(g.name)}, ${g.vram} GB GPU, ${num(g.rate, 2)} credits/hr`)}</b><button class="d-foil d-sm" data-install="${esc(x.name)}">${L('安装', 'Install')}</button></div></div></div>`;
      }).join('');
      return `<div class="d-ph d-ph-row"><div><h1>${L('商店', 'Store')}</h1><p>${st.storeTab === 'installed' ? L('你从商店安装的模型。每个都在 Figxi 无服务器上有自己的接口，按秒用 Figxi 积分付费。', 'The models you installed from the Store. Each runs at its own endpoint on Figxi Serverless, paid by the second in Figxi credits.') : L('Figxi 在自己的 GPU 上挑选并测试过的模型。安装一个，它就会在 Figxi 无服务器上拥有自己的接口，用 Figxi 积分付费。', 'Models that Figxi picked and tested on its GPUs. Install one, and it runs at its own endpoint on Figxi Serverless, paid in Figxi credits.')}</p></div>${seg('storeTab', [['browse', L('浏览', 'Browse')], ['installed', L('已安装', 'Installed')]], st.storeTab)}</div>` +
        (st.storeTab === 'installed'
          ? !F.account ? gateCard(L('登录后查看已安装的模型', 'Sign in to see your installed models'), L('连接安装它们的钱包。', 'Connect the wallet that installed them.'))
          : `<section class="d-card">${empty('l-shopping-bag', L('还没有安装模型。', 'No model installed yet.'), `<button class="d-btn" data-v="browse" data-store-browse>${L('浏览商店', 'Browse the Store')}</button>`)}</section>`
          : `<div class="d-cats d-store">${cards}</div>`);
    },
    token() {
      const ca = F.FIGXI_CA;
      const out = h => `<svg class="ico tk-ext"><use href="#i-ext"/></svg>`;
      return `<div class="d-tk">
        <span class="d-tk-chip"><svg viewBox="0 0 100 100" aria-hidden="true"><use href="#i-mark"/></svg>${L('代币', 'Token')}</span>
        <h1 class="d-tk-title">$FIGXI</h1>
        <p class="d-tk-lede">${ca ? L('$FIGXI 已在 BNB Chain 上通过 Flap 发行。下面是它的合约地址。', '$FIGXI is live on BNB Chain, launched via Flap. Its contract address is below.') : L('$FIGXI 是 BNB Chain 上的代币，将通过 Flap 发行。合约地址会在这里公布。', 'The $FIGXI token on BNB Chain, launching via Flap. The contract address will be posted here.')}</p>
        <div class="d-tk-block"><b class="d-tk-label">${L('合约地址', 'Contract address')}</b>
          <div class="d-tk-ca"><code class="${ca ? 'set' : ''}">${ca ? esc(ca) : L('尚未发行', 'Not launched yet')}</code>${ca ? `<button class="d-ibtn" data-copy-text="${esc(ca)}" aria-label="${L('复制合约地址', 'Copy contract address')}">${ic('i-copy')}</button>` : ''}</div>
          <small class="d-tk-net">BNB Chain</small></div>
        <div class="d-tk-links">
          <a class="d-tk-pill" href="${esc(F.FLAP_URL)}" target="_blank" rel="noopener"><svg class="d-tk-flap" viewBox="0 0 32 32" aria-hidden="true"><use href="#i-flap"/></svg>Flap${out()}</a>
          ${ca ? `<a class="d-tk-pill" href="https://bscscan.com/token/${esc(ca)}" target="_blank" rel="noopener">BscScan${out()}</a>` : ''}
          <a class="d-tk-pill" href="https://x.com/Figxirun" target="_blank" rel="noopener">${L('X 上的 @Figxirun', '@Figxirun on X')}${out()}</a>
        </div>
        <div class="d-tk-block"><b class="d-tk-label">${L('购买前须知', 'Before you buy')}</b>
          <ul class="d-tk-list"><li>${L('逐个字符核对合约地址。每次发行后都会出现名字相似的仿冒代币。', 'Check the address character by character. Copies with similar names appear after every launch.')}</li>
          <li>${L('我们只在这里和 @Figxirun 公布地址。我们绝不会私信你地址，也绝不会索要你的钱包私钥或助记词。', "We post the address only here and on @Figxirun. We will never DM you an address or ask for your wallet's keys.")}</li></ul></div>
      </div>`;
    },
    computers() {
      return head(L('我的电脑', 'Computers'), L('把你自己的 GPU 电脑接入 Figxi，闲置时出租赚钱。', 'Connect your own GPU computers to Figxi and earn while they sit idle.')) +
        `<section class="d-card">${empty('i-monitor', L('还没有接入电脑。节点程序开放后，在这里查看你的电脑和收益。', 'No computer connected yet. Once the node app opens, your computers and earnings show here.'), `<a class="d-foil" href="#earn">${L('了解如何运行节点', 'How to run a node')}</a>`)}</section>`;
    },
    serverless() {
      const base = 'https://figxi.run/api/v1/serverless/figxi-brain/v1', mdl = 'figxi-brain';
      const spec = [[L('模型', 'Model'), 'Qwen3-8B'], [L('上下文', 'Context'), L('16,384 个 token', '16,384 tokens')], ['GPU', L('一直开着', 'Always on')],
        [L('输入', 'Input'), L('开放时公布', 'Set at launch')], [L('输出', 'Output'), L('开放时公布', 'Set at launch')], [L('同时', 'At once'), L('8 个请求', '8 requests')]];
      const code = SL_CODE[st.slTab](base, mdl);
      const copyBox = v => `<div class="d-sl-copy"><code>${esc(v)}</code><button class="d-ibtn" data-copy-text="${esc(v)}" aria-label="${L('复制', 'Copy')}">${ic('i-copy')}</button></div>`;
      return head(L('无服务器', 'Serverless'), L('调用 Figxi Brain——一个按 token 付费的现成 AI 模型；或者在 NVIDIA GPU 上运行你自己的模型，一直开着或按请求启动。两者都用 Figxi 积分付费。', 'Call Figxi Brain, a ready AI model paid by the token, or run your own model on NVIDIA GPUs, always on or started by its requests. Both are paid in Figxi credits.')) +
        `<section class="d-card"><div class="d-card-h">${ic('l-boxes')}<div><b>Figxi Brain</b><small>${L('Figxi 一直开着的现成 AI 模型。像调用 OpenAI API 一样调用它，只为用到的 token 付费。', 'A ready AI model that Figxi keeps on. Call it the way you call the OpenAI API, and pay only for its tokens.')}</small></div><span class="d-soon" style="margin-left:auto">${L('即将开放', 'Coming soon')}</span></div>
        <div class="d-card-b d-flush"><div class="d-sl-spec">${spec.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
          <div class="d-sl-urls"><div><b>Base URL</b>${copyBox(base)}</div><div><b>${L('模型', 'Model')}</b>${copyBox(mdl)}</div></div>
          <div class="d-sl-req"><div class="d-sl-reqh"><b>${L('第一个请求，密钥放在 FIGXI_KEY', 'First request, with your key in FIGXI_KEY')}</b>${seg('slTab', [['curl', 'curl'], ['py', 'Python'], ['js', 'JavaScript']], st.slTab)}</div>
          <div class="d-code"><div class="d-code-h"><span>${st.slTab === 'curl' ? L('终端', 'Terminal') : st.slTab === 'py' ? 'Python' : 'JavaScript'}</span><button class="d-foil d-sm" data-copy-text="${esc(code)}">${ic('i-copy')}${L('复制', 'Copy')}</button></div><pre>${esc(code)}</pre></div>
          <ul class="d-sl-notes"><li>${L('还没有开放：在 Figxi Brain 开放之前，这个地址不会回答请求，也不会扣积分。', 'Not open yet: until Figxi Brain opens, this URL answers no requests and charges nothing.')}</li>
          <li>${L('开放后，你的钱包最多同时运行 8 个请求，多出的会收到 429 和 Retry-After。', 'Once open, your wallet runs up to 8 requests at once. One more gets a 429 with Retry-After.')}</li>
          <li>${L('请求只为实际用到的 token 付费。', 'A request pays only for the tokens it used.')}</li></ul></div></div></section>` +
        (F.account ? `<section class="d-card">${empty('i-cloud', L('还没有你自己的模型。无服务器在接入算力供应商后开放。', 'No model of your own yet. Serverless opens once a compute provider is connected.'), `<a class="d-btn" href="#/app/store">${L('看看商店', 'See the Store')}</a>`)}</section>`
          : gateCard(L('登录后运行你的模型', 'Sign in to run your models'), L('连接存有你积分的钱包。', 'Connect the wallet that holds your credits.')));
    },
    api() {
      return head(L('API 与 x402', 'API & x402'), L('用 API 密钥调用 Figxi，或者用 x402 按次付款，无需账户。', 'Call Figxi with an API key, or pay per request with x402 and no account.')) +
        `<section class="d-card"><div class="d-card-h">${ic('i-key')}<div><b>${L('API 密钥', 'API keys')}</b><small>${L('你的智能体用密钥调用 Figxi，费用从你的积分扣除。', 'Your agent calls Figxi with a key, billed to your credits.')}</small></div><span class="d-soon" style="margin-left:auto">${L('随智能体 API 开放', 'Opens with the agent API')}</span></div>
          <div class="d-card-b"><div class="d-kv"><span>${L('接口地址', 'Endpoint')}</span><code>https://figxi.run/api</code></div></div></section>
        <section class="d-card"><div class="d-card-h">${ic('i-zap')}<div><b>x402</b><small>${L('收到 HTTP 402 后，用 BNB Chain 上的 USDT 为这一次请求付款，再重试。', 'On HTTP 402, pay for that one request in USDT on BNB Chain, then retry.')}</small></div><span class="d-soon" style="margin-left:auto">${L('即将开放', 'Coming soon')}</span></div></section>`;
    },
    sshkeys() {
      return head(L('SSH 密钥', 'SSH keys'), L('新实例会使用这里的公钥，让你通过 SSH 连接。', 'New instances use the public keys here so you can connect over SSH.')) +
        `<section class="d-card">${empty('i-key', L('还没有 SSH 密钥。GPU 租用开放后可以在这里添加。', 'No SSH key yet. You can add one here once GPU rental opens.'), `<a class="d-btn" href="#/app/docs">${L('阅读 GPU 文档', 'Read the GPU docs')}</a>`)}</section>`;
    },
    instances() {
      return head(L('我的实例', 'My instances'), L('你租用的 GPU 实例。', 'The GPU instances you rent.')) +
        `<section class="d-card">${empty('i-server', L('还没有实例。GPU 租用在接入算力供应商后开放。', 'No instances yet. GPU rental opens once a compute provider is connected.'), `<a class="d-foil" href="#/app/marketplace">${L('打开 GPU 市场', 'Open the Marketplace')}</a>`)}</section>`;
    },
    billing() {
      const live = F.feat('accounts');
      const deps = (deposits || []).map(d => `<tr><td>${esc(d.asset)}</td><td>${esc(d.amount)}</td><td>$${num(d.usd, 2)}</td><td>${new Date(d.createdAt).toLocaleString()}</td><td>${/^0x/.test(d.tx) ? `<a href="https://bscscan.com/tx/${esc(d.tx)}" target="_blank" rel="noopener">${short(d.tx)}</a>` : esc(short(d.tx))}</td></tr>`).join('');
      const spend = outputs().filter(o => o.cost > 0 || o.free).slice(0, 12).map(o => `<tr><td>${esc(o.name)}</td><td>${kindName(o.kind)}</td><td>${o.free ? L('持币免费', 'Free for holders') : '−' + num(o.cost)}</td><td>${o.t ? new Date(o.t).toLocaleString() : ''}</td><td>${o.demo ? L('演示', 'Demo') : ''}</td></tr>`).join('');
      return head(L('账单', 'Billing'), L('你的积分余额、充值和花费。1 积分 = 1 美元。', 'Your credits, top-ups and spending. One credit is one dollar.')) +
        `<section class="d-card"><div class="d-bal"><div><small>${L('Figxi 积分', 'Figxi credits')}${live ? '' : ' · ' + L('演示', 'demo')}</small><b>${num(F.balance)}</b></div><button class="d-foil" data-d-buy>${L('购买积分', 'Buy credits')}</button></div>
          ${live ? '' : `<p class="d-note">${L('账户和充值在服务器开启后可用。现在显示的是演示积分，只存在这个页面里。', 'Accounts and top-ups work once the server switches them on. These are demo credits that live only in this page.')}</p>`}</section>
        <h2 class="d-h2">${L('充值记录', 'Top-ups')}</h2>
        ${deps ? `<section class="d-card d-flush"><table class="d-table"><thead><tr><th>${L('资产', 'Asset')}</th><th>${L('数量', 'Amount')}</th><th>USD</th><th>${L('时间', 'Time')}</th><th>${L('交易', 'Transaction')}</th></tr></thead><tbody>${deps}</tbody></table></section>`
          : `<section class="d-card">${empty('i-coins', signed() ? L('还没有充值。', 'No top-ups yet.') : L('连接钱包后在这里查看充值。', 'Connect a wallet to see your top-ups here.'), signed() ? '' : walletBtn())}</section>`}
        <h2 class="d-h2">${L('花费', 'Spending')}</h2>
        ${spend ? `<section class="d-card d-flush"><table class="d-table"><thead><tr><th>${L('模型', 'Model')}</th><th>${L('类型', 'Kind')}</th><th>${L('积分', 'Credits')}</th><th>${L('时间', 'Time')}</th><th></th></tr></thead><tbody>${spend}</tbody></table></section>`
          : `<section class="d-card">${empty('i-tag', L('还没有花费。', 'Nothing spent yet.'))}</section>`}`;
    },
    settings() {
      const n = demoList().length;
      return head(L('设置', 'Settings'), L('语言、账户和这个浏览器里的数据。', 'Language, account, and the data in this browser.')) +
        card('i-languages', L('语言', 'Language'), L('界面语言', 'The language of the interface'), seg('lang', [['zh', '中文'], ['en', 'English']], F.lang)) +
        card('i-wallet', L('账户', 'Account'), L('登录用的钱包', 'The wallet you sign in with'), F.account
          ? `<div class="d-kv"><b>${L('地址', 'Address')}</b><code>${esc(F.account)}</code></div>${signed() ? `<button class="d-btn" data-logout>${L('退出登录', 'Sign out')}</button>` : ''}`
          : walletBtn()) +
        card('i-server', L('这个浏览器里的数据', 'Data in this browser'), L('演示作品只保存在这里', 'Demo outputs are kept only here'), `<div class="d-kv"><b>${L('演示作品', 'Demo outputs')}</b><span>${n}</span></div>${n ? `<button class="d-btn" data-clear-demo>${L('清除演示作品', 'Clear demo outputs')}</button>` : ''}`);
    },
    docs() {
      const cfg = F.live.cfg || {};
      const S = [
        ['start', L('开始使用', 'Get started'), `<ol><li>${L('打开控制台，点击“连接钱包”，选一个浏览器钱包。', 'Open the dashboard and press Connect wallet. Pick a wallet in your browser.')}</li><li>${L('钱包会切换到 BNB Smart Chain (56)，然后签一条登录消息。签名不发送交易，不花 gas。', 'Your wallet switches to BNB Smart Chain (56), then signs one message to sign in. The signature sends no transaction and costs no gas.')}</li><li>${L('在“账单”里充值积分，然后去体验场生成作品。', 'Top up credits in Billing, then make outputs in the Playground.')}</li></ol>`],
        ['credits', L('Figxi 积分', 'Figxi credits'), `<p>${L('1 积分 = 1 美元。积分用来支付作品和 GPU 租用。', 'One credit is one dollar. Credits pay for outputs and GPU rentals.')}</p><ul><li>${L('用 BNB Chain 上的 USDT、USDC 或 BNB 充值：从你登录的钱包转账到金库地址，然后粘贴交易哈希。', 'Top up with USDT, USDC or BNB on BNB Chain: send from the wallet you signed in with to the treasury address, then paste the transaction hash.')}</li><li>${L(`需要 ${cfg.confirmations || 5} 个区块确认，每笔交易只记一次。`, `It needs ${cfg.confirmations || 5} block confirmations, and each transaction is credited once.`)}</li><li>${L('用 ZEC 充值：生成一张账单，按账单上的精确金额付款到透明地址，确认后到账。', 'Top up with ZEC: make an invoice, pay its exact amount to the transparent address, and it is credited once confirmed.')}</li><li>${L('BNB 按 Chainlink 的 BNB/USD 价格换算。', 'BNB is converted at the Chainlink BNB/USD price.')}</li></ul>`],
        ['outputs', L('生成作品', 'Make outputs'), `<ol><li>${L('打开体验场，选一个模型。', 'Open the Playground and pick a model.')}</li><li>${L('写提示词（图像和视频最多 1,000 字符，语音最多 5,000）。', 'Write a prompt (up to 1,000 characters for images and video, 5,000 for voice).')}</li><li>${L('点“生成”。先扣积分，失败、超时或被安全过滤时自动退回。', 'Press Make. Credits are charged first, and refunded if the output fails, times out, or is caught by the safety filter.')}</li></ol>
          <table class="d-table"><thead><tr><th>${L('模型', 'Model')}</th><th>${L('价格', 'Price')}</th></tr></thead><tbody>${F.MODELS.map(m => `<tr><td><b>${esc(m.name)}</b><small>${kindName(m.kind)}</small></td><td>${perText(m)}</td></tr>`).join('')}</tbody></table>`],
        ['3d', L('生成 3D 资产', 'Make 3D assets'), `<ol><li>${L('打开 3D 页面，拖入一张 PNG、JPEG 或 WebP 图片（最大 4 MB），或选一张你生成过的图。', 'Open 3D and drop a PNG, JPEG or WebP image (up to 4 MB), or pick one of your images.')}</li><li>${L('点“生成 3D”。完成后可以下载 GLB 文件。', 'Press Make 3D. When it is done you can download the GLB file.')}</li></ol>`],
        ['free', L('持币免费', 'Free outputs'), `<p>${L(`持有至少 ${cfg.holderMin || 1000} 个 $FIGXI 的钱包，每天可免费生成 ${(cfg.freePerDay || {}).image || 50} 张图像和 ${(cfg.freePerDay || {}).video || 2} 段视频。`, `A wallet with at least ${cfg.holderMin || 1000} $FIGXI makes ${(cfg.freePerDay || {}).image || 50} images and ${(cfg.freePerDay || {}).video || 2} videos free each day.`)}</p><p><a href="#/figxi">${L('$FIGXI 代币页面', 'The $FIGXI token page')}</a></p>`],
        ['gpu', L('租一张 GPU', 'Rent a GPU'), `<p>${L('GPU 市场列出 28 张 NVIDIA GPU，按秒计费。租用会在接入算力供应商后开放；开放前点“租用”不会扣任何积分。', 'The Marketplace lists 28 NVIDIA GPUs, billed by the second. Renting opens once a compute provider is connected; until then, pressing Rent charges nothing.')}</p>`],
        ['agents', L('智能体', 'Agents'), `<p>${L('智能体 API 开放后，你可以创建 API 密钥，让智能体用你的积分生成作品和租用 GPU。概览页有各家智能体的设置提示词。', 'Once the agent API is open, you can create API keys so your agent makes outputs and rents GPUs with your credits. The Overview has a setup prompt for each agent.')}</p>`],
        ['security', L('安全', 'Security'), `<ul><li>${L('Figxi 不保管你的私钥，也不会替你签交易。', 'Figxi never holds your private keys and never signs transactions for you.')}</li><li>${L('登录只签一条消息，用来证明地址归你。', 'Signing in signs one message, to prove the address is yours.')}</li><li>${L('永远不要把助记词或私钥发给任何人，包括我们。', 'Never send your seed phrase or private key to anyone, us included.')}</li></ul>`],
      ];
      return `<div class="d-docs-w"><nav class="d-toc"><b>${L('本页内容', 'On this page')}</b>${S.map(([id, t]) => `<a href="#/app/docs" data-toc="${id}">${t}</a>`).join('')}</nav>
        <div class="d-doc">${head(L('一步步使用 Figxi', 'Use Figxi, step by step'), L('从连接钱包到在 GPU 上运行，Figxi 的一切。', 'Everything that runs on Figxi, from the first wallet to a GPU you rent.'))}${S.map(([id, t, h]) => `<section id="doc-${id}"><h2>${t}</h2>${h}</section>`).join('')}</div></div>`;
    },
  };

  /* ---------------- pieces ---------------- */
  function priceRow(m, act) {
    let btn, note;
    if (needWallet()) { btn = walletBtn(); note = L('连接钱包后即可生成。', act === 'make3d' ? 'Connect a wallet to make 3D assets.' : 'Connect a wallet to make outputs.'); }
    else if (F.feat('accounts') && !F.feat('outputs')) { btn = `<button class="d-foil" disabled>${L('生成', 'Make')}</button>`; note = L('模型生成还没有在服务器上开启。', 'Model outputs are not switched on on the server yet.'); }
    else {
      btn = `<button class="d-foil" data-act="${act}" ${st.making ? 'disabled' : ''}>${st.making ? ic('i-loader', 'ico spin') + L('生成中…', 'Making…') : act === 'make3d' ? L('生成 3D', 'Make 3D') : L('生成', 'Make')}</button>`;
      note = F.feat('outputs') ? L('从你的 Figxi 积分扣除，失败自动退回。', 'Paid from your Figxi credits, refunded if it fails.') : L('演示：在浏览器里绘制，扣的是演示积分。', 'Demo: drawn in your browser, paid with demo credits.');
    }
    return `<div class="d-price-row"><div><small>${L('价格', 'Price')}</small><b>${num(m.price)} <span>${L('积分', 'credits')}</span></b><small>${L('从你的 Figxi 积分支付', 'Paid from your Figxi credits')}</small></div>${btn}</div><p class="d-hint">${note}</p>`;
  }
  function thumb(o) {
    if (o.url && o.kind === 'image') return `<img alt="" loading="lazy" src="${esc(o.url)}">`;
    if (o.demo && o.kind === 'image') return `<canvas width="480" height="320" data-paint="${esc(o.prompt || '')}"></canvas>`;
    if (o.demo && o.kind === '3d' && o.img) return `<img alt="" src="${esc(o.img)}">`;
    return `<span class="d-th-ic">${ic(F.KIND_ICON[o.kind] || 'i-file')}</span>`;
  }
  function media(o) {
    if (o.url && /^https:\/\//.test(o.url)) {
      if (o.kind === 'image') return `<img alt="" src="${esc(o.url)}">`;
      if (o.kind === 'video') return `<video src="${esc(o.url)}" controls loop muted playsinline></video>`;
      if (o.kind === 'voice') return `<div class="d-audio">${ic('i-wave')}<audio src="${esc(o.url)}" controls></audio></div>`;
      return `<div class="d-audio">${ic('i-cube')}<span>GLB</span></div>`;
    }
    return thumb(o);
  }
  function tileOf(o) {
    const state = o.status && o.status !== 'done' ? `<span class="d-tag">${o.status === 'failed' ? L('失败 · 已退款', 'Failed · refunded') : L('生成中', 'Making')}</span>` : '';
    const open = o.url && /^https:\/\//.test(o.url) ? `<a href="${esc(o.url)}" target="_blank" rel="noopener" download>${o.kind === '3d' ? L('下载 GLB', 'Download GLB') : L('打开', 'Open')}${ic('i-ext', 'ico ext')}</a>` : '';
    return `<figure class="d-out"><div class="d-out-m">${media(o)}${o.demo ? `<span class="d-demo">${L('演示输出', 'Demo output')}</span>` : ''}</div>
      <figcaption><b>${esc(o.name)}</b>${state}<small>${esc((o.prompt || '').slice(0, 90))}</small><span class="d-out-f"><span>${o.free ? L('持币免费', 'Free for holders') : o.cost ? '−' + num(o.cost) : ''}</span>${open}</span></figcaption></figure>`;
  }
  const grid = list => (list.length ? `<div class="d-outs">${list.map(tileOf).join('')}</div>` : `<section class="d-card">${empty('i-gallery', L('这一类还没有作品。', 'Nothing of this kind yet.'))}</section>`);
  function outputsBlock(kind, compact) {
    const list = outputs().filter(o => (kind ? o.kind === kind : o.kind !== '3d')).slice(0, compact ? 6 : 60);
    const t = kind === '3d' ? L('你的 3D 资产', 'Your 3D assets') : L('你的作品', 'Your outputs');
    const sub = liveOutputs() ? L('保存在你的账户里。', 'Saved to your account.') : L('只保存在这个浏览器里。', 'Kept in this browser only.');
    return `<h2 class="d-h2">${t}<small>${sub}</small></h2>` + (list.length ? `<div class="d-outs">${list.map(tileOf).join('')}</div>`
      : `<section class="d-card">${empty(kind === '3d' ? 'i-cube' : 'i-image', kind === '3d' ? L('你生成的 3D 资产会显示在这里，可以下载。', 'The 3D assets you make show up here, to download.') : L('你生成的作品会显示在这里。', 'The outputs you make show up here.'))}</section>`);
  }
  function result() {
    const r = st.result;
    if (!r || r.page !== st.page) return '';
    return `<div class="d-result">${r.html}</div>`;
  }

  /* ---------------- actions ---------------- */
  async function make(m, prompt, image) {
    if (st.making) return;
    if (needWallet()) { F.openModal(); return; }
    if (m.needsImage && !image) { F.toast(F.errText('need_image')); return; }
    if (!m.needsImage && !prompt) { F.toast(F.errText('empty_prompt')); return; }
    st.making = true; st.result = { page: st.page, html: `<div class="d-out d-wait-card"><div class="shimmer"></div><p>${ic('i-loader', 'ico spin')} ${L('排队中', 'Queued')}</p></div>` }; paint();
    if (F.feat('outputs')) {
      try {
        const r = await F.api('/jobs', { method: 'POST', body: { model: m.id, prompt, image } });
        F.setBalance(r.credits);
        let j = r.job; const t0 = Date.now();
        while ((j.status === 'queued' || j.status === 'running') && Date.now() - t0 < 15 * 60 * 1000) {
          const p = $('.d-wait-card p'); if (p) p.innerHTML = `${ic('i-loader', 'ico spin')} ${L('生成中', 'Making')} · ${Math.round((Date.now() - t0) / 1000)}s`;
          await F.sleep(2000);
          const q = await F.api('/jobs/' + j.id); j = q.job; F.setBalance(q.credits);
        }
        if (j.status === 'failed') F.toast(F.errText(j.error));
        else if (j.status !== 'done') F.toast(L('还在生成，稍后在“作品”里查看', 'Still making. Check Outputs later'));
        await loadLive();
        st.result = j.status === 'done' ? { page: st.page, html: tileOf({ ...j, name: m.name, url: j.output && j.output.url, t: Date.now() }) } : null;
      } catch (e) {
        F.toast(F.errText(e.code)); st.result = null;
        if (e.code === 'insufficient_credits') F.openTopup();
        if (e.status === 401) { F.setSignedOut(); F.openModal(); }
      }
    } else {
      if (F.balance < m.price) { F.toast(L('演示积分不足', 'Not enough demo credits')); st.making = false; st.result = null; paint(); return; }
      await F.sleep(1400);
      F.setBalance(F.balance - m.price);
      const o = { id: 'd' + Date.now(), model: m.id, name: m.name, kind: m.kind, prompt: prompt || '', cost: m.price, t: Date.now(), demo: true, status: 'done' };
      if (m.kind === '3d' && image) o.img = await shrink(image);
      saveDemo([o, ...demoList()]);
      st.result = { page: st.page, html: tileOf(o) };
    }
    st.making = false; paint();
  }
  // a small JPEG of the 3D input, so the demo list fits in localStorage
  function shrink(src) {
    return new Promise(res => { const im = new Image(); im.onload = () => { const s = 240 / Math.max(im.width, im.height), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.8)); }; im.onerror = () => res(''); im.src = src; });
  }
  async function useFile(f) {
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { F.toast(L('请选 PNG、JPEG 或 WebP', 'Pick a PNG, JPEG or WebP')); return; }
    if (f.size > 4 * 1024 * 1024) { F.toast(F.errText('image_too_large')); return; }
    st.img3d = await F.readDataUrl(f); st.img3dName = f.name; paint();
  }
  async function useOutput(id) {
    const o = outputs().find(x => String(x.id) === id); if (!o) return;
    try {
      if (o.demo) { const c = document.createElement('canvas'); c.width = 640; c.height = 427; F.paint(o.prompt || '', c); st.img3d = c.toDataURL('image/png'); }
      else { const b = await (await fetch(o.url)).blob(); if (b.size > 4 * 1024 * 1024) { F.toast(F.errText('image_too_large')); return; } st.img3d = await F.readDataUrl(new File([b], 'output', { type: b.type })); }
      st.img3dName = o.name; paint();
    } catch (e) { F.toast(L('无法读取这张图片，请下载后上传', 'This image cannot be read here. Download it and upload it instead')); }
  }
  function openRent(name) {
    const g = F.GPUS.find(x => x.name === name); if (!g) return;
    const md = $('#rentModal');
    $('#rentBody').innerHTML = `<div class="modal-head"><h2 id="rmTitle">${L('租用', 'Rent')} ${esc(g.name)}</h2><button class="icon-btn" aria-label="Close" data-rent-close>${ic('i-x')}</button></div>
      <div class="rm-spec"><div><small>VRAM</small><b>${g.vram} GB</b></div><div><small>${L('每小时', 'Per hour')}</small><b>$${g.rate.toFixed(2)}</b></div><div><small>${L('每秒', 'Per second')}</small><b>$${(g.rate / 3600).toFixed(6)}</b></div></div>
      <p>${L('GPU 租用还没有开放：Figxi 还没有接入算力供应商。开放后，这里会直接给你一台带 SSH 和 Jupyter 的实例，按秒从积分扣费。', 'GPU rental is not open yet: Figxi has no compute provider connected. Once it is, this gives you an instance with SSH and Jupyter, billed by the second from your credits.')}</p>
      <p class="rm-strong">${L('现在不会扣任何积分。', 'Nothing is charged now.')}</p>
      <div class="rm-act"><button class="btn btn-ghost" data-rent-close>${L('知道了', 'Got it')}</button><a class="btn btn-primary" href="#/app/playground" data-rent-close>${L('改用模型生成', 'Use a model instead')}</a></div>`;
    md.classList.add('on');
  }
  $('#rentModal').addEventListener('click', e => { if (e.target.id === 'rentModal' || e.target.closest('[data-rent-close]')) $('#rentModal').classList.remove('on'); });

  /* ---------------- events ---------------- */
  root.addEventListener('click', async e => {
    const t = e.target;
    const segB = t.closest('.d-seg button');
    if (segB) {
      const k = segB.parentElement.dataset.seg, v = segB.dataset.v;
      if (k === 'lang') { F.setLang(v); return; }
      st[k] = k === 'vram' ? +v : v; paint(); return;
    }
    if (t.closest('[data-d-wallet]')) { if (F.account && !F.feat('accounts')) { F.toast(`${L('已连接', 'Connected')} ${short(F.account)}`); return; } F.openWallet(); return; }
    if (t.closest('[data-d-buy]')) { if (F.feat('accounts')) F.openTopup(); else F.toast(L('充值在服务器开启账户后开放。现在是演示积分。', 'Top-ups open once accounts are switched on. These are demo credits.')); return; }
    if (t.closest('[data-d-collapse]')) { st.collapsed = !st.collapsed; root.classList.toggle('collapsed', st.collapsed); return; }
    if (t.closest('[data-d-menu]')) { st.navOpen = !st.navOpen; root.classList.toggle('nav-open', st.navOpen); return; }
    const cp = t.closest('[data-copy-text]'); if (cp) { navigator.clipboard?.writeText(cp.dataset.copyText).then(() => F.toast(L('已复制', 'Copied')), () => F.toast(L('复制失败，请手动选择', 'Copy failed. Select it by hand'))); return; }
    const ins = t.closest('[data-install]'); if (ins) { openInstall(ins.dataset.install); return; }
    if (t.closest('[data-store-browse]')) { st.storeTab = 'browse'; paint(); return; }
    const mr = t.closest('.d-mrow[data-model]'); if (mr) { st.sel[st.kind] = mr.dataset.model; paint(); return; }
    const ag = t.closest('[data-agent]'); if (ag) { st.agent = ag.dataset.agent; paint(); return; }
    if (t.closest('[data-copy-prompt]')) { navigator.clipboard?.writeText($('#dPrompt').textContent).then(() => F.toast(L('提示词已复制', 'Prompt copied')), () => F.toast(L('复制失败，请手动选择', 'Copy failed. Select it by hand'))); return; }
    const rent = t.closest('[data-rent]'); if (rent) { if (rent.dataset.rent) openRent(rent.dataset.rent); return; }
    const act = t.closest('[data-act]');
    if (act) {
      if (act.dataset.act === 'make') { const m = models(st.kind).find(x => x.id === st.sel[st.kind]) || models(st.kind)[0]; make(m, ($('#dPromptIn') || {}).value?.trim() || ''); }
      else make(models('3d')[0], '', st.img3d);
      return;
    }
    const pk = t.closest('[data-pick]'); if (pk) { useOutput(pk.dataset.pick); return; }
    if (t.closest('[data-clear-img]')) { st.img3d = null; st.img3dName = ''; paint(); return; }
    if (t.closest('[data-clear-demo]')) { saveDemo([]); paint(); F.toast(L('已清除', 'Cleared')); return; }
    if (t.closest('[data-logout]')) { try { await F.api('/auth/logout', { method: 'POST' }); } catch (err) {} F.setSignedOut(); F.toast(L('已退出', 'Signed out')); return; }
    const toc = t.closest('[data-toc]'); if (toc) { e.preventDefault(); const s = document.getElementById('doc-' + toc.dataset.toc); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (t.closest('.d-nav-i') && st.navOpen) { st.navOpen = false; root.classList.remove('nav-open'); }
  });
  root.addEventListener('input', e => {
    if (e.target.id === 'dPromptIn') { const c = $('#dCount'); if (c) c.textContent = `${e.target.value.length} / ${MAXP[st.kind]}`; }
  });
  root.addEventListener('keydown', e => {
    if (e.target.id === 'dPromptIn' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('[data-act="make"]')?.click(); }
  });
  root.addEventListener('change', e => { if (e.target.id === 'dFile') useFile(e.target.files[0]); });
  root.addEventListener('dragover', e => { const d = e.target.closest('#dDrop'); if (d) { e.preventDefault(); d.classList.add('over'); } });
  root.addEventListener('dragleave', e => { const d = e.target.closest('#dDrop'); if (d) d.classList.remove('over'); });
  root.addEventListener('drop', e => { const d = e.target.closest('#dDrop'); if (d) { e.preventDefault(); useFile(e.dataTransfer.files[0]); } });
  /* ---------------- search window (Ctrl K) ---------------- */
  const pal = document.createElement('div');
  pal.className = 'd-pal-veil'; pal.hidden = true;
  pal.innerHTML = `<div class="d-pal" role="dialog" aria-modal="true"><label class="d-pal-in">${ic('i-search')}<input id="dPalIn" type="search" autocomplete="off"></label><div class="d-pal-list" id="dPalList" role="listbox"></div></div>`;
  document.body.appendChild(pal);
  const palIn = pal.querySelector('#dPalIn'), palList = pal.querySelector('#dPalList');
  let palItems = [], palSel = 0;
  function palBuild(q) {
    q = q.trim().toLowerCase();
    const grp = p => (p.g > 0 ? L(...GROUPS[p.g]) : p.g < 0 ? L('帮助', 'Help') : '');
    const items = PAGES.filter(p => !q || (p.t[0] + ' ' + p.t[1]).toLowerCase().includes(q))
      .map(p => ({ href: `#/app/${p.id}`, ico: p.ico, name: L(...p.t), side: grp(p) }));
    if (q) {
      F.MODELS.filter(m => m.name.toLowerCase().includes(q)).forEach(m => items.push({ href: `#/app/${m.kind === '3d' ? '3d' : 'playground'}?model=${m.id}`, ico: F.modelIco(m), name: m.name, side: kindName(m.kind) }));
      F.GPUS.filter(g => g.name.toLowerCase().includes(q)).forEach(g => items.push({ href: `#/app/marketplace?gpu=${encodeURIComponent(g.name)}`, ico: 'b-nvidia', name: g.name, side: `$${g.rate.toFixed(2)}/hr` }));
    }
    palItems = items; palSel = 0; palPaint();
  }
  function palPaint() {
    palList.innerHTML = palItems.length
      ? palItems.map((x, k) => `<a class="d-pal-i${k === palSel ? ' on' : ''}" href="${x.href}" data-k="${k}" role="option">${ic(x.ico)}<b>${esc(x.name)}</b><small>${esc(x.side)}</small></a>`).join('')
      : `<p class="d-pal-none">${L('没有结果', 'No results')}</p>`;
    const on = palList.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function palOpen() {
    palIn.placeholder = L('搜索页面、模型和 GPU', 'Search pages, models, and GPUs');
    palIn.value = ''; palBuild(''); pal.hidden = false; palIn.focus();
  }
  const palClose = () => { pal.hidden = true; };
  palIn.addEventListener('input', () => palBuild(palIn.value));
  palIn.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (palItems.length) { palSel = (palSel + (e.key === 'ArrowDown' ? 1 : -1) + palItems.length) % palItems.length; palPaint(); } }
    if (e.key === 'Enter') { e.preventDefault(); const x = palItems[palSel]; if (x) { palClose(); location.hash = x.href; } }
    if (e.key === 'Escape') { e.preventDefault(); palClose(); }
  });
  palList.addEventListener('mousemove', e => { const a = e.target.closest('[data-k]'); if (a && +a.dataset.k !== palSel) { palSel = +a.dataset.k; palList.querySelectorAll('.d-pal-i').forEach((n, k) => n.classList.toggle('on', k === palSel)); } });
  palList.addEventListener('click', e => { if (e.target.closest('a')) palClose(); });
  pal.addEventListener('mousedown', e => { if (e.target === pal) palClose(); });
  root.addEventListener('click', e => { if (e.target.closest('[data-d-pal]')) { e.preventDefault(); if (st.navOpen) { st.navOpen = false; root.classList.remove('nav-open'); } palOpen(); } });
  // Ctrl K opens the search window while the dashboard is open
  window.addEventListener('keydown', e => {
    if (root.hidden) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); e.stopImmediatePropagation(); if (pal.hidden) palOpen(); else palClose(); }
  }, true);

  /* ---------------- after render ---------------- */
  function after() {
    $$('canvas[data-paint]', root).forEach(c => F.paint(c.dataset.paint, c));
    const pi = $('#dPromptIn');
    if (pi && st.draft) { pi.value = st.draft; $('#dCount').textContent = `${pi.value.length} / ${MAXP[st.kind]}`; }
    if (pi) pi.addEventListener('input', () => { st.draft = pi.value; });
  }

  /* ---------------- routing ---------------- */
  const mainView = $('#top'), tokenView = $('#tokenView');
  function route() {
    const m = /^#\/app(?:\/([\w-]+))?(?:\?(.*))?$/.exec(location.hash);
    if (!m) { if (!root.hidden) leave(); return; }
    const was = root.hidden;
    const id = PAGES.some(p => p.id === m[1]) ? m[1] : 'overview';
    const q = new URLSearchParams(m[2] || '');
    if (id !== st.page) st.result = null;
    st.page = id; st.navOpen = false;
    const mid = q.get('model');
    if (mid) { const mm = F.MODELS.find(x => x.id === mid); if (mm && mm.kind !== '3d') { st.kind = mm.kind; st.sel[mm.kind] = mm.id; } }
    if (q.get('gpu')) { const g = F.GPUS.find(x => x.name === q.get('gpu')); if (g) st.vram = 0; }
    document.body.classList.add('in-dash');
    tokenView.hidden = true; mainView.hidden = false;
    root.hidden = false;
    document.title = `${L(...pageOf(id).t)} · Figxi`;
    paint();
    window.scrollTo(0, 0);
    if (q.get('gpu')) { const name = q.get('gpu'); setTimeout(() => openRent(name), 50); }
    if (was) loadLive().then(() => { if (!root.hidden) paint(); });
  }
  function leave() {
    root.hidden = true;
    document.body.classList.remove('in-dash');
    const h = location.hash;
    let t = null; try { t = h && h.length > 1 && !h.startsWith('#/') ? document.querySelector(h) : null; } catch (e) {}
    if (t) requestAnimationFrame(() => t.scrollIntoView({ behavior: 'auto' })); else if (!h.startsWith('#/')) window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  F.on(what => {
    if (root.hidden) return;
    if (what === 'me' || what === 'cfg') { clearTimeout(F._dashT); F._dashT = setTimeout(() => loadLive().then(paint), 60); return; }
    if (what === 'lang') { document.title = `${L(...pageOf(st.page).t)} · Figxi`; paint(); }
  });
  route();
})();
