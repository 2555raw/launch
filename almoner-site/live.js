/* Corody live: the Endowments, Endow and Console pages wired to the contracts on Elysium.
 * Reads the deployment from deployment.json (published by the site) or, for whoever just deployed from the launch
 * page, from this browser. Without a deployment the pages say so and the calculator still works.
 * Loads ethers and the contract ABIs only when a deployment exists. Everything a user signs goes through their wallet. */
(() => {
  const APP = () => window.CorodyApp || {};
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const short = a => a ? a.slice(0, 6) + '…' + a.slice(-4) : '';
  const usd = v => v == null || !isFinite(v) ? '—' : '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const day = t => new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const ELY = { id: 99901, hex: '0x1863d', rpc: 'https://rpc.elysium.kinetiq.xyz' };
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  const errText = e => e && (e.code === 'ACTION_REJECTED' || e.code === 4001) ? 'Cancelled in the wallet. Nothing was sent.'
    : (e && e.revert && e.revert.name) ? REVERTS[e.revert.name] || e.revert.name : (e && (e.shortMessage || e.reason || e.message)) || String(e);
  const REVERTS = {
    NotAgentOwner: 'Only the owner of this agent can do that.', AlreadyOpen: 'This agent already has an endowment.', NotOwner: "Only the agent's owner can do that.",
    AlreadyAccepted: 'Already accepted.', NotAccepted: 'The owner has not accepted this endowment yet.', TooEarly: 'Not yet: the date has not come.',
    NothingToReclaim: 'You have nothing to take back here.', ZeroAmount: 'Enter an amount above zero.', StalePrice: 'The HYPE price on chain is out of date. The keeper updates it every few minutes; try again shortly.',
    IsPaused: 'The mandate is paused.', NotAgent: "Only the agent's key can pay from this mandate.", OverPerPayment: 'Above the per-payment limit.', OverDay: 'Above what is left today.', OverMonth: 'Above what is left this month.',
  };

  const ERC20 = ['function approve(address,uint256) returns (bool)', 'function allowance(address,address) view returns (uint256)', 'function balanceOf(address) view returns (uint256)'];
  let cfg = null, fromBrowser = false, E = null, C = null, rp = null, ABI = null, hype = null;
  const S = { list: null, at: 0, busy: null };

  /* ---------- config ---------- */
  const config = async () => {
    try { const r = await fetch('deployment.json', { cache: 'no-store' }); if (r.ok) { const j = await r.json(); if (j && j.factory) return j; } } catch {}
    try { const j = JSON.parse(localStorage.getItem('corody.deployment') || 'null'); if (j && j.factory) { fromBrowser = true; return j; } } catch {}
    return null;
  };
  const boot = async () => {
    cfg = await config();
    if (cfg) {
      await load('vendor/ethers-6.13.4.umd.min.js'); await load('vendor/corody-contracts.js');
      E = window.ethers; C = window.CORODY_CONTRACTS.abi;
      const url = cfg.rpc || (/^https?:$/.test(location.protocol) && !fromBrowser ? location.origin + '/rpc' : ELY.rpc);
      rp = new E.JsonRpcProvider(url, ELY.id, { staticNetwork: true, batchMaxCount: 1 });
      ABI = { reg: new E.Interface(C.AgentRegistry), fac: new E.Interface(C.EndowmentFactory), end: new E.Interface(C.Endowment), man: new E.Interface(C.MandateAccount) };
    }
    paintStatic(); paint(); refresh(); hypePrice().then(calc);
    setInterval(() => { if (!document.hidden && cfg) refresh(); }, 60000);
  };
  const at = (addr, abi, run = rp) => new E.Contract(addr, abi, run);

  /* ---------- the HYPE price the contracts use: the on-chain feed, else the site's Elysium price ---------- */
  const hypePrice = async () => {
    if (cfg) { try { const [, a] = await at(cfg.feed, C.PushFeed).latestRoundData(); if (a > 0n) return hype = Number(a) / 1e8; } catch {} }
    const c = window.__elyHype; if (c && c.v) return hype = c.v;
    return hype;
  };

  /* ---------- reading the endowments ---------- */
  const logs = async (filter) => {
    const head = await rp.getBlockNumber(), out = [], STEP = 9000;
    for (let b = Number(cfg.deployBlock || 0); b <= head; b += STEP + 1) out.push(...await rp.getLogs({ ...filter, fromBlock: b, toBlock: Math.min(head, b + STEP) }));
    return out;
  };
  const readAll = async () => {
    const opened = (await logs({ address: cfg.factory, topics: [ABI.fac.getEvent('Opened').topicHash] })).map(l => { const p = ABI.fac.parseLog(l); return { id: Number(p.args.agentId), e: p.args.endowment, m: p.args.mandate, rate: Number(p.args.rateBps) }; });
    const rows = await Promise.all(opened.map(async o => {
      const e = at(o.e, C.Endowment);
      const [accepted, val, next, owner, created] = await Promise.all([e.accepted(), e.valuation().catch(() => null), e.nextDrawAt(), e.owner(), e.createdAt()]);
      return { ...o, accepted, held: val == null ? null : Number(E.formatUnits(val, 18)), next: Number(next), owner, created: Number(created) };
    }));
    let drawn = 0, fees = 0;
    if (opened.length) {
      const dl = await logs({ address: opened.map(o => o.e), topics: [ABI.end.getEvent('Draw').topicHash] });
      for (const l of dl) { const p = ABI.end.parseLog(l); drawn += Number(E.formatUnits(p.args.paid - p.args.fee, 6)); fees += Number(E.formatUnits(p.args.fee, 6)); }
    }
    rows.sort((a, b) => (b.accepted - a.accepted) || ((b.held || 0) - (a.held || 0)));
    return { rows, drawn, fees };
  };
  const refresh = async (force) => {
    if (!cfg) return;
    if (S.busy) return S.busy;
    if (!force && S.list && Date.now() - S.at < 30000) return;
    S.busy = (async () => { try { S.list = await readAll(); S.at = Date.now(); } catch (e) { S.err = errText(e); } S.busy = null; paint(); })();
    return S.busy;
  };

  /* ---------- painting ---------- */
  const paintStatic = () => {
    const b = $('[data-live-banner]');
    if (b) {
      if (!cfg) { b.hidden = false; b.innerHTML = '<b>Not live yet</b><span>The contracts are written and tested, and go live on Elysium at launch. Until then nothing here can be sent; the calculator below shows what an endowment would draw.</span>'; }
      else if (fromBrowser) { b.hidden = false; b.innerHTML = `<b>This browser</b><span>Showing the contracts you deployed from the launch page (factory ${esc(short(cfg.factory))}). Visitors see them once deployment.json is published.</span>`; }
      else b.hidden = true;
    }
    if (cfg) { const t = $('[data-live-treasury]'); if (t) t.innerHTML = `The protocol's 1% of each draw, to the treasury Safe <span class="addr">${esc(short(cfg.treasury))}</span>.`; }
  };
  const paintList = () => {
    const box = $('[data-live-list]'); if (!box) return;
    const st = k => $(`[data-live-stat="${k}"]`);
    if (!cfg) return;
    if (!S.list) { box.innerHTML = `<div class="empty"><h3>${S.err ? 'Elysium did not answer.' : 'Reading Elysium…'}</h3><p>${esc(S.err || 'Endowments are read from the factory’s events.')}</p></div>`; return; }
    const { rows, drawn, fees } = S.list;
    st('count').textContent = rows.length; st('held').textContent = usd(rows.reduce((s, r) => s + (r.held || 0), 0));
    st('drawn').textContent = usd(drawn); st('fees').textContent = usd(fees);
    if (!rows.length) { box.innerHTML = '<div class="empty"><h3>No endowments yet.</h3><p>Be the first: open one for an agent you own.</p><a class="btn" href="#endow"><span class="lbl">Endow an agent</span></a></div>'; return; }
    const now = Date.now() / 1000;
    box.innerHTML = `<div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Agent</th><th>Status</th><th class="num">Holds</th><th class="num">Draw</th><th>Next draw</th><th></th></tr></thead><tbody>${rows.map(r =>
      `<tr><td><b>#${r.id}</b></td><td>${r.accepted ? '<span class="chip ok">Accepted</span>' : '<span class="chip wait">Waiting for the owner</span>'}</td><td class="num">${usd(r.held)}</td><td class="num">${(r.rate / 100).toFixed(2).replace(/\.?0+$/, '')}% a year</td>
      <td>${r.accepted ? (r.next <= now ? 'Due now' : day(r.next)) : '—'}</td><td class="num"><button type="button" class="ghost" data-live-open="${r.id}">Open</button></td></tr>`).join('')}</tbody></table></div></div>`;
  };
  function paint() { paintList(); paintEndow(); paintConsole(); }

  /* ---------- wallet ---------- */
  const wallet = async () => {
    const W = APP().W && APP().W(); if (!W || !W.account || !W.provider) { APP().openWallet && APP().openWallet(); throw Object.assign(new Error('Connect a wallet first.'), { quiet: true }); }
    if (W.rdns === 'app.phantom') throw new Error('Phantom cannot sign on Elysium yet. Connect MetaMask or Rabby.');
    const cid = await W.provider.request({ method: 'eth_chainId' });
    if (String(cid).toLowerCase() !== ELY.hex) {
      try { await W.provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: ELY.hex }] }); }
      catch (e) { if (e && (e.code === 4902 || /unrecognized|not added|unknown/i.test(e.message || ''))) await W.provider.request({ method: 'wallet_addEthereumChain', params: [{ chainId: ELY.hex, chainName: 'Elysium', nativeCurrency: { name: 'HYPE', symbol: 'HYPE', decimals: 18 }, rpcUrls: [ELY.rpc] }] }); else throw e; }
    }
    const bp = new E.BrowserProvider(W.provider, 'any');
    return { signer: await bp.getSigner(W.account), account: W.account };
  };
  const me = () => { const W = APP().W && APP().W(); return W && W.account ? W.account.toLowerCase() : null; };
  // send one transaction and wait for it, reporting progress in a list
  const step = async (ul, label, send) => {
    const li = document.createElement('li'); li.innerHTML = `<span class="l">${esc(label)}</span><span class="r"><span class="chip wait">Confirm in wallet</span></span>`; ul.appendChild(li);
    const chip = $('.chip', li);
    try { const tx = await send(); chip.textContent = 'Pending'; const r = await tx.wait(); chip.className = 'chip ok'; chip.textContent = 'Done'; return r; }
    catch (e) { chip.className = 'chip bad'; chip.textContent = 'Not sent'; throw e; }
  };

  /* ---------- Endow an agent ---------- */
  const ev = (id) => $('#' + id);
  const paintEndow = () => {
    if (!ev('e-go')) return;
    const W = APP().W && APP().W();
    ev('e-go-l').textContent = !W || !W.account ? 'Connect wallet' : cfg ? 'Open the endowment' : 'Not live yet';
    ev('e-line').textContent = !cfg ? 'The contracts go live on Elysium at launch. Until then nothing can be sent.'
      : W && W.account ? `From ${short(W.account)} on Elysium. Your wallet shows each transaction before it is sent.` : 'Connect the wallet that owns the agent.';
    calc();
  };
  const calc = () => {
    if (!ev('e-gift')) return;
    const amt = Math.max(0, parseFloat(ev('e-gift').value) || 0), unit = ev('e-unit').value, rate = +ev('e-rate').value / 100;
    const val = unit === 'HYPE' ? (hype ? amt * hype : 0) : amt;
    ev('e-usd').textContent = usd(val); ev('e-year').textContent = usd(val * rate); ev('e-q').textContent = usd(val * rate / 4);
    ev('e-price').textContent = hype ? `HYPE at ${usd(hype)}, the price the contracts use.` : 'Gifts in HYPE are valued at the HYPE price on chain.';
  };
  let owned = null;
  const checkAgent = async () => {
    const n = ev('e-num').value.trim(), o = ev('e-owner'); owned = null;
    if (!n) { o.textContent = 'Enter a number'; o.className = 'owner'; return; }
    if (!cfg) { o.textContent = `Agent #${n}. Its owner is read from the registry once it is live.`; o.className = 'owner set'; return; }
    o.textContent = 'Reading…';
    try {
      const reg = at(cfg.registry, C.AgentRegistry), fac = at(cfg.factory, C.EndowmentFactory);
      if (!(await reg.exists(n))) { o.textContent = `No agent #${n} yet. Register one below.`; o.className = 'owner'; return; }
      const [own, e] = await Promise.all([reg.ownerOf(n), fac.endowmentOf(n)]);
      owned = { id: Number(n), owner: own, open: e !== E.ZeroAddress };
      o.innerHTML = `<span class="addr">${esc(own)}</span>${own.toLowerCase() === me() ? ' · you' : ''}${owned.open ? ` · already endowed, <button type="button" class="linkbtn" data-live-open="${n}">open it</button>` : ''}`;
      o.className = 'owner set';
    } catch (e) { o.textContent = 'Could not read the registry: ' + errText(e); }
  };
  const go = async () => {
    const m = ev('e-msg'), ul = ev('e-steps'); m.className = 'msg'; m.textContent = '';
    const bad = t => { m.className = 'msg bad'; m.textContent = t; };
    if (!cfg) return bad('The contracts are not live yet, so nothing was sent.');
    const registering = ev('e-new').checked, card = ev('e-card').value.trim();
    let id = ev('e-num').value.trim();
    if (!registering && !/^\d+$/.test(id)) return bad('Enter the agent number, or register a new agent.');
    if (registering && !/^(https?|ipfs):\/\/\S+$/.test(card)) return bad('Give the link to the agent’s card: https://… or ipfs://…');
    const key = ev('e-key').value.trim(); if (!E.isAddress(key)) return bad('Enter the address your agent signs with.');
    const P = x => E.parseUnits(String(parseFloat(x) || 0), 6);
    const lim = { perPayment: P(ev('e-pp').value), perDay: P(ev('e-pd').value), perMonth: P(ev('e-pm').value), approvalAbove: P(ev('e-ab').value) };
    if (!(lim.perPayment > 0n && lim.perDay >= lim.perPayment && lim.perMonth >= lim.perDay)) return bad('Limits must grow: per payment ≤ per day ≤ per 30 days, and above zero.');
    const rate = Math.round(+ev('e-rate').value * 100), gift = parseFloat(ev('e-gift').value) || 0, unit = ev('e-unit').value;
    let w; try { w = await wallet(); } catch (e) { if (!e.quiet) bad(errText(e)); return; }
    ul.innerHTML = ''; ev('e-go').disabled = true;
    try {
      const reg = at(cfg.registry, C.AgentRegistry, w.signer), fac = at(cfg.factory, C.EndowmentFactory, w.signer);
      if (registering) {
        const r = await step(ul, 'Register the agent', () => reg.register(card));
        id = String(r.logs.map(l => { try { return ABI.reg.parseLog(l); } catch { return null; } }).find(x => x && x.name === 'Registered').args.agentId);
        ev('e-num').value = id; ev('e-new').checked = false; toggleNew();
      } else {
        const own = await at(cfg.registry, C.AgentRegistry).ownerOf(id).catch(() => null);
        if (!own) throw new Error(`There is no agent #${id}.`);
        if (own.toLowerCase() !== w.account.toLowerCase()) throw new Error(`Only the owner of agent #${id} (${short(own)}) can open its endowment. Anyone can give to it once it is open.`);
      }
      if ((await at(cfg.factory, C.EndowmentFactory).endowmentOf(id)) !== E.ZeroAddress) throw new Error(`Agent #${id} already has an endowment. Open it from the list to give to it.`);
      await step(ul, `Open the endowment and mandate for agent #${id}`, () => fac.open(id, rate, E.getAddress(key), lim));
      const eAddr = await at(cfg.factory, C.EndowmentFactory).endowmentOf(id);
      await step(ul, 'Accept it, as the owner', () => at(eAddr, C.Endowment, w.signer).accept());
      if (gift > 0) await give(w, eAddr, gift, unit, ul);
      m.className = 'msg ok'; m.innerHTML = `Agent #${esc(id)} is endowed. <button type="button" class="linkbtn" data-live-open="${esc(id)}">Open it</button>`;
      refresh(true);
    } catch (e) { bad(errText(e)); }
    finally { ev('e-go').disabled = false; }
  };
  const give = async (w, eAddr, amount, unit, ul) => {
    const e = at(eAddr, C.Endowment, w.signer);
    if (unit === 'HYPE') return step(ul, `Give ${amount} HYPE`, () => e.giveNative({ value: E.parseEther(String(amount)) }));
    const v = E.parseUnits(String(amount), 6), u = at(cfg.usdc, ERC20, w.signer);
    if ((await u.balanceOf(w.account)) < v) throw new Error('This wallet holds less USDC than that on Elysium.');
    if ((await u.allowance(w.account, eAddr)) < v) await step(ul, `Allow the endowment to take ${amount} USDC`, () => u.approve(eAddr, v));
    return step(ul, `Give ${amount} USDC`, () => e.giveUsdc(v));
  };
  const toggleNew = () => { const on = ev('e-new').checked; ev('e-card-f').hidden = !on; ev('e-num').disabled = on; if (on) { ev('e-owner').textContent = 'You, once registered'; ev('e-owner').className = 'owner set'; } else checkAgent(); };

  /* ---------- one endowment, in the modal ---------- */
  const openDetail = async id => {
    const show = APP().show; if (!show || !cfg) return;
    show('Endowments / Agent #' + esc(id), 'Agent #' + esc(id), '<p class="ely-muted">Reading Elysium…</p>');
    try {
      const fac = at(cfg.factory, C.EndowmentFactory), eAddr = await fac.endowmentOf(id);
      if (eAddr === E.ZeroAddress) throw new Error('This agent has no endowment yet.');
      const e = at(eAddr, C.Endowment), mAddr = await e.mandate(), m = at(mAddr, C.MandateAccount);
      const [owner, accepted, rate, val, avg, quarters, next, created, preview, mBal, uri] = await Promise.all([e.owner(), e.accepted(), e.rateBps(), e.valuation().catch(() => null), e.average(), e.valuationCount(), e.nextDrawAt(), e.createdAt(), e.previewDraw().catch(() => null), m.balance(), at(cfg.registry, C.AgentRegistry).tokenURI(id).catch(() => '')]);
      const you = me(), isOwner = you && owner.toLowerCase() === you, now = Date.now() / 1000;
      let given = 0n; if (you && !accepted) { const [a, b] = await Promise.all([e.usdcGiven(you), e.principalGiven(you)]); given = a + b; }
      const canReclaim = !accepted && given > 0n && now >= Number(created) + 180 * 86400;
      const kv = (k, v) => `<div class="kv"><span>${k}</span><span>${v}</span></div>`;
      show('Endowments / Agent #' + esc(id), 'Agent #' + esc(id), `<div class="result">
        ${kv('Status', accepted ? 'Accepted by the owner' : 'Waiting for the owner to accept')}
        ${kv('Holds now', usd(val == null ? null : Number(E.formatUnits(val, 18))))}
        ${kv('Average of past quarters', Number(quarters) ? usd(Number(E.formatUnits(avg, 18))) + ` · ${quarters} recorded` : 'None yet')}
        ${kv('Draw', `${Number(rate) / 100}% a year, paid each quarter in USDC`)}
        ${kv('Next draw', accepted ? `${Number(next) <= now ? 'Due now' : day(Number(next))} · about ${usd(preview == null ? null : Number(E.formatUnits(preview, 6)))}` : 'A quarter after the owner accepts')}
        ${kv('Mandate', `<span class="addr">${esc(mAddr)}</span> · holds ${usd(Number(E.formatUnits(mBal, 6)))}`)}
        ${kv('Endowment', `<span class="addr">${esc(eAddr)}</span>`)}
        ${kv('Owner', `<span class="addr">${esc(owner)}</span>${isOwner ? ' · you' : ''}`)}
        ${uri ? kv('Agent card', /^https?:\/\//.test(uri) ? `<a href="${esc(uri)}" target="_blank" rel="noopener nofollow">${esc(uri.length > 48 ? uri.slice(0, 48) + '…' : uri)}</a>` : esc(uri)) : ''}</div>
        <h3 style="margin:24px 0 8px">Give to this endowment</h3>
        <form class="inline" data-live-give="${esc(eAddr)}" style="gap:8px"><input class="input mono" name="amt" type="number" min="0" step="0.01" placeholder="0.00" style="flex:1;min-width:0"><select class="input" name="unit" style="width:110px;flex:none"><option>USDC</option><option>HYPE</option></select><button class="btn" type="submit"><span class="lbl">Give</span></button></form>
        <p class="fine" style="margin-top:8px">${accepted ? 'Gifts are final. A gift of $1 or more earns a patron mark, which cannot be transferred.' : 'Until the owner accepts, you can take your gift back after 180 days. A gift of $1 or more earns a patron mark.'}</p>
        <div class="actions" style="margin-top:18px">${isOwner && !accepted ? `<button class="btn" data-live-act="accept" data-e="${esc(eAddr)}"><span class="lbl">Accept the endowment</span></button>` : ''}
          ${accepted && Number(next) <= now ? `<button class="btn" data-live-act="draw" data-e="${esc(eAddr)}"><span class="lbl">Pay the draw now</span></button>` : ''}
          ${canReclaim ? `<button class="ghost" data-live-act="reclaim" data-e="${esc(eAddr)}">Take my gift back</button>` : ''}
          ${isOwner ? '<a class="ghost" href="#console">Manage the mandate</a>' : ''}</div>
        <ul class="live-steps" data-live-steps style="margin-top:14px"></ul><p class="msg" data-live-msg></p>`);
    } catch (e) { show('Endowments', 'Agent #' + esc(id), `<p class="msg bad">${esc(errText(e))}</p>`); }
  };

  /* ---------- Console: the mandates this wallet owns or pays from ---------- */
  const paintConsole = async () => {
    const box = $('#live-mandates'); if (!box) return;
    if (!cfg) { box.innerHTML = ''; return; }
    const you = me();
    if (!you) { box.innerHTML = ''; return; }
    if (!S.list) { box.innerHTML = '<p class="ely-muted">Reading your mandates…</p>'; return; }
    const mine = [];
    for (const r of S.list.rows) {
      const m = at(r.m, C.MandateAccount); const key = (await m.agentKey()).toLowerCase();
      if (r.owner.toLowerCase() === you || key === you) mine.push({ ...r, key, role: r.owner.toLowerCase() === you ? 'owner' : 'agent' });
    }
    if (!mine.length) { box.innerHTML = '<div class="empty" style="margin-top:24px"><h3>No mandates for this wallet.</h3><p>A mandate opens with an endowment. Endow an agent you own and its mandate appears here.</p><a class="btn" href="#endow"><span class="lbl">Endow an agent</span></a></div>'; return; }
    const cards = await Promise.all(mine.map(async r => {
      const m = at(r.m, C.MandateAccount);
      const [bal, pp, pd, pm, ab, paused, head, n] = await Promise.all([m.balance(), m.perPayment(), m.perDay(), m.perMonth(), m.approvalAbove(), m.paused(), m.headroom(), m.pendingCount()]);
      const reqs = []; for (let i = Number(n) - 1; i >= 0 && reqs.length < 10; i--) { const q = await m.pending(i); if (!q.done) reqs.push({ i, ...q }); }
      const f = x => usd(Number(E.formatUnits(x, 6)));
      const owner = r.role === 'owner';
      return `<div class="card" style="margin-top:24px"><div class="card-h" style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:center">
        <div><h3>Agent #${r.id} · mandate <span class="addr">${esc(short(r.m))}</span></h3><p>${owner ? 'You own this agent: you set the limits and approve large payments.' : 'This wallet is the agent’s key: it can pay inside the limits.'}</p></div>
        ${paused ? '<span class="chip bad">Paused</span>' : '<span class="chip ok">Active</span>'}</div>
        <div class="stats"><div class="stat"><dt>Balance</dt><dd>${f(bal)}</dd><p>USDC from the draws.</p></div><div class="stat"><dt>Left today</dt><dd>${f(head.today)}</dd><p>Of ${f(pd)} a day.</p></div>
        <div class="stat"><dt>Left this month</dt><dd>${f(head.thisMonth)}</dd><p>Of ${f(pm)} per 30 days.</p></div><div class="stat"><dt>Per payment</dt><dd>${f(pp)}</dd><p>${ab > 0n ? 'Above ' + f(ab) + ' waits for the owner.' : 'None wait for the owner.'}</p></div></div>
        <div class="card-b">
        ${reqs.length ? `<h3 style="margin:0 0 8px">Waiting for the owner</h3><ul class="live-steps">${reqs.map(q => `<li><span class="l">${f(q.amount)} to <span class="addr">${esc(short(q.to))}</span>${q.memo !== E.ZeroHash ? ' · ' + esc((() => { try { return E.decodeBytes32String(q.memo); } catch { return ''; } })()) : ''}</span>
          <span class="r">${owner ? `<button class="ghost" data-live-act="approve" data-m="${r.m}" data-i="${q.i}">Approve</button> <button class="ghost" data-live-act="reject" data-m="${r.m}" data-i="${q.i}">Reject</button>` : '<span class="chip wait">Waiting</span>'}</span></li>`).join('')}</ul>` : ''}
        ${owner ? `<div class="actions" style="margin-top:12px"><button class="ghost" data-live-act="${paused ? 'resume' : 'pause'}" data-m="${r.m}">${paused ? 'Resume payments' : 'Pause payments'}</button>
          <button class="ghost" data-live-act="limits" data-m="${r.m}" data-l="${[pp, pd, pm, ab].map(x => E.formatUnits(x, 6)).join(',')}">Change limits</button>
          <button class="ghost" data-live-act="withdraw" data-m="${r.m}">Withdraw</button><button class="ghost" data-live-open="${r.id}">The endowment</button></div>` :
          `<form class="inline" data-live-pay="${r.m}" style="gap:8px;margin-top:12px;flex-wrap:wrap"><input class="input mono" name="to" placeholder="Pay to 0x…" style="flex:2;min-width:180px"><input class="input mono" name="amt" type="number" min="0" step="0.01" placeholder="USDC" style="flex:1;min-width:90px"><button class="btn" type="submit"><span class="lbl">Pay</span></button></form>`}
        <ul class="live-steps" data-live-steps style="margin-top:12px"></ul><p class="msg" data-live-msg></p></div></div>`;
    }));
    box.innerHTML = '<h2 class="h2">Your mandates</h2><p class="sub">Read live from Elysium. Every change is a transaction your wallet shows first.</p>' + cards.join('');
  };

  /* ---------- actions ---------- */
  // the progress list and message nearest to the button or form
  const near = el => { let n = el; while (n && n !== document.body && !$('[data-live-steps]', n)) n = n.parentElement; n = n || document.body; return { ul: $('[data-live-steps]', n), msg: $('[data-live-msg]', n) }; };
  const run = async (el, label, fn) => {
    const { ul, msg } = near(el); if (msg) { msg.className = 'msg'; msg.textContent = ''; }
    let w; try { w = await wallet(); } catch (e) { if (!e.quiet && msg) { msg.className = 'msg bad'; msg.textContent = errText(e); } return; }
    try { if (ul) ul.innerHTML = ''; await step(ul || document.createElement('ul'), label, () => fn(w)); if (msg) { msg.className = 'msg ok'; msg.textContent = 'Done.'; } refresh(true); }
    catch (e) { if (msg) { msg.className = 'msg bad'; msg.textContent = errText(e); } }
  };
  document.addEventListener('click', async e => {
    const o = e.target.closest('[data-live-open]'); if (o) { e.preventDefault(); return openDetail(o.dataset.liveOpen); }
    const b = e.target.closest('[data-live-act]'); if (!b) return;
    const k = b.dataset.liveAct, man = b.dataset.m && (w => at(b.dataset.m, C.MandateAccount, w.signer)), end = b.dataset.e && (w => at(b.dataset.e, C.Endowment, w.signer));
    if (k === 'accept') return run(b, 'Accept the endowment', w => end(w).accept());
    if (k === 'draw') return run(b, 'Pay the draw', w => end(w).draw());
    if (k === 'reclaim') return run(b, 'Take the gift back', w => end(w).reclaim());
    if (k === 'approve') return run(b, 'Approve the payment', w => man(w).approve(b.dataset.i));
    if (k === 'reject') return run(b, 'Reject the payment', w => man(w).reject(b.dataset.i));
    if (k === 'pause') return run(b, 'Pause payments', w => man(w).setPaused(true));
    if (k === 'resume') return run(b, 'Resume payments', w => man(w).setPaused(false));
    if (k === 'limits') {
      const cur = b.dataset.l.split(','), v = prompt('New limits in USDC: per payment, per day, per 30 days, ask me above (0 for never)', cur.join(', '));
      if (!v) return; const p = v.split(',').map(x => E.parseUnits(String(parseFloat(x) || 0), 6)); if (p.length !== 4) return alert('Four numbers, separated by commas.');
      return run(b, 'Change the limits', w => man(w).setLimits(...p));
    }
    if (k === 'withdraw') {
      const to = prompt('Withdraw to which address?', (APP().W() || {}).account || ''); if (!to || !E.isAddress(to)) return;
      const amt = prompt('How much USDC?'); if (!(parseFloat(amt) > 0)) return;
      return run(b, `Withdraw ${amt} USDC`, w => man(w).withdraw(E.getAddress(to), E.parseUnits(String(parseFloat(amt)), 6)));
    }
  });
  document.addEventListener('submit', async e => {
    const g = e.target.closest('[data-live-give]'), p = e.target.closest('[data-live-pay]');
    if (!g && !p) return; e.preventDefault();
    const f = e.target, amt = parseFloat(f.amt.value) || 0, { ul, msg } = near(f);
    if (!(amt > 0)) { if (msg) { msg.className = 'msg bad'; msg.textContent = 'Enter an amount above zero.'; } return; }
    let w; try { w = await wallet(); } catch (err) { if (!err.quiet && msg) { msg.className = 'msg bad'; msg.textContent = errText(err); } return; }
    try {
      if (ul) ul.innerHTML = '';
      if (g) await give(w, g.dataset.liveGive, amt, f.unit.value, ul);
      else { if (!E.isAddress(f.to.value.trim())) throw new Error('Enter the address to pay.');
        const r = await step(ul, `Pay ${amt} USDC`, () => at(p.dataset.livePay, C.MandateAccount, w.signer).pay(E.getAddress(f.to.value.trim()), E.parseUnits(String(amt), 6), E.ZeroHash));
        const req = r.logs.some(l => { try { return ABI.man.parseLog(l).name === 'Requested'; } catch { return false; } });
        if (msg) { msg.className = 'msg ok'; msg.textContent = req ? 'Above the threshold: it waits for the owner to approve.' : 'Paid.'; } refresh(true); return; }
      if (msg) { msg.className = 'msg ok'; msg.textContent = 'Thank you. The gift is in the endowment.'; } refresh(true);
    } catch (err) { if (msg) { msg.className = 'msg bad'; msg.textContent = errText(err); } }
  });

  /* ---------- the Endow form ---------- */
  const wire = () => {
    if (!ev('e-go')) return;
    ['e-gift', 'e-unit', 'e-rate'].forEach(id => ev(id).addEventListener('input', calc));
    let t; ev('e-num').addEventListener('input', () => { clearTimeout(t); t = setTimeout(checkAgent, 400); });
    ev('e-new').addEventListener('change', toggleNew);
    ev('e-go').addEventListener('click', go);
    hypePrice().then(calc);
  };

  window.CorodyLive = { paint: () => { paintEndow(); paintConsole(); }, refresh, openDetail };
  wire(); boot();
})();
