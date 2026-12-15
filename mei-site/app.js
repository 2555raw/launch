/* SHAO 芍 — the whole front end.
   Views (plain #names): '' home · indexes · index-<id> · markets · trade · calls · launch · create ·
   revenue · holdings · watchlist · mycalls · docs-<page>.
   Data: the SHAO server (/api/*) when it is there; otherwise the sample figures in data.js. */
(() => {
'use strict';

const CONFIG = window.SHAO_CONFIG;
const X_URL = 'https://x.com/' + CONFIG.xHandle;
const T = window.SHAO_T, DOCS = window.SHAO_DOCS;
const { STOCKS, SB, INDEXES, LAUNCH_IDS, CHAIN_STOCKS, TICKS } = window.SHAO_DATA;

/* ------------------------------------------------------------------ i18n */
let lang = 'zh';
try { lang = localStorage.getItem('shao.lang') || 'zh'; } catch {}
if (!T[lang]) lang = 'zh';
// Another tab (e.g. the docs) changed the language: follow it.
addEventListener('storage', e => { if (e.key === 'shao.lang' && T[e.newValue] && e.newValue !== lang) { lang = e.newValue; applyStatic(); render(); } });
const t = (k, ...a) => { const v = T[lang][k] ?? T.en[k] ?? k; return typeof v === 'function' ? v(...a) : v; };
const L = o => (o && typeof o === 'object') ? (o[lang] ?? o.en) : o;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MKT_LABEL = { SH: { en: 'Shanghai', zh: '上海' }, SZ: { en: 'Shenzhen', zh: '深圳' }, HK: { en: 'Hong Kong', zh: '香港' }, US: { en: 'US-listed', zh: '美股上市' } };
const codeLabel = s => s.mkt === 'HK' ? s.code + '.HK' : s.code;

/* ------------------------------------------------------------------ helpers */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmt = (n, d = 2) => n == null || isNaN(n) ? '—' : (+n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (n, d = 2) => n == null || isNaN(n) ? '—' : (n > 0 ? '+' : '') + (+n).toFixed(d) + '%';
const cls = n => n == null ? '' : n >= 0 ? 'up' : 'down';
const hash = str => { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
const gauss = r => { const u = r() || 1e-9, v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const shortAddr = a => a ? a.slice(0, 6) + '…' + a.slice(-4) : '';
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const CUR = { SH: '¥', SZ: '¥', HK: 'HK$', US: '$' };
const ago = iso => { const d = (Date.now() - Date.parse(iso)) / 864e5; return d < 1 ? (lang === 'zh' ? '今天' : 'today') : lang === 'zh' ? `${Math.floor(d)} 天前` : `${Math.floor(d)}d ago`; };
const day = iso => iso ? iso.slice(0, 10) : '—';
// All clock times on the site are shown in China time (Beijing, UTC+8), 24-hour.
const CN_TZ = 'Asia/Shanghai';
const cnTime = ms => new Date(ms).toLocaleTimeString('en-GB', { timeZone: CN_TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/* ------------------------------------------------------------------ state + data */
const S = { api: false, quotes: {}, ticks: null, fx: { CNY: 7.1, HKD: 7.8 }, universe: null, indexes: [], calls: [], updated: 0, chain: null };
const q = id => S.quotes[id] || { p: SB[id].price, c: SB[id].chg };
const usd = (id, p) => { const m = SB[id].mkt; return m === 'US' ? p : p / (m === 'HK' ? S.fx.HKD : S.fx.CNY); };
const ixById = id => S.indexes.find(i => i.id === id);

async function api(path, opt = {}) {
  const r = await fetch(CONFIG.api + path, { ...opt, headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(opt.timeout || 15000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || r.status), { status: r.status });
  return j;
}

function series(seed, ret, n = 72, vol = 0.035) {          // sample walk that lands on `ret`
  const r = rng(hash(String(seed))), steps = []; let acc = 0;
  for (let i = 0; i < n; i++) { acc += gauss(r) * vol; steps.push(acc); }
  const target = Math.log(1 + ret / 100);
  return [1, ...steps.map((v, i) => Math.exp(v + (target - acc) * (i + 1) / n))];
}
function demoIndexes() {
  return INDEXES.map(ix => ({ ...ix, n: ix.n || ix.m.length, inv: ix.m.every(id => SB[id].chain), spark: series(ix.id, ix.ret), sparkLive: ix.per === '3M' ? 0 : .75, r1y: ix.ret, r3m: ix.ret / 3 }));
}
async function loadState() {
  try {
    const st = await api('/api/state', { timeout: 8000 });
    Object.assign(S, { api: true, quotes: st.quotes, ticks: st.ticks, fx: st.fx, universe: st.universe, updated: st.updated, chain: st.chain || null });
  } catch { S.api = false; }
  S.loaded = true;
  if (S.api && !S.geo) api('/api/geo').then(g => { S.geo = g; if (g.blocked) geoBar(); }).catch(() => {});
  $('#demo').hidden = S.api;
  sbLeft();
}
async function loadIndexes() {
  if (S.api) { try { S.indexes = await api('/api/indexes'); return; } catch {} }
  S.indexes = demoIndexes();
}
async function loadCalls() { if (S.api) { try { S.calls = await api('/api/calls'); } catch {} } }

/* ------------------------------------------------------------------ visuals */
function logo(s) {
  return `<span class="lg img" title="${esc(L(s.name))}" style="background:${s.color}"><img src="assets/tiles/${s.id}.png" alt="${esc(L(s.name))}" loading="lazy"></span>`;
}
function logos(ids, total, show = 6) {
  const more = total - Math.min(show, ids.length);
  return `<div class="logos">${ids.slice(0, show).map(id => logo(SB[id])).join('')}${more > 0 ? `<span class="lg more">+${more}</span>` : ''}</div>`;
}
function spark(vals, up, h = 56, split = 0) {
  if (!vals || vals.length < 2) return `<div style="height:${h}px"></div>`;
  const w = 400, min = Math.min(...vals), max = Math.max(...vals), pad = 4;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1) * w).toFixed(1)},${(pad + (1 - (v - min) / ((max - min) || 1)) * (h - pad * 2)).toFixed(1)}`);
  const col = up ? 'var(--up)' : 'var(--down)', fill = up ? 'var(--up-fill)' : 'var(--down-fill)';
  const k = Math.round((vals.length - 1) * split);
  const lines = split > 0 ? `<path d="M${pts.slice(0, k + 1).join('L')}" fill="none" stroke="${col}" stroke-width="1.6" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/><path d="M${pts.slice(k).join('L')}" fill="none" stroke="${col}" stroke-width="1.6" vector-effect="non-scaling-stroke"/>`
    : `<path d="M${pts.join('L')}" fill="none" stroke="${col}" stroke-width="1.6" vector-effect="non-scaling-stroke"/>`;
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="height:${h}px"><path d="M${pts.join('L')}L${w},${h}L0,${h}Z" fill="${fill}"/>${lines}</svg>`;
}
const qp = (id, cur = true) => `<span data-qp="${id}" data-cur="${cur ? 1 : 0}">${(cur ? CUR[SB[id].mkt] : '') + fmt(q(id).p)}</span>`;
const qc = id => `<span data-qc="${id}" class="${cls(q(id).c)}">${pct(q(id).c)}</span>`;
function paintQuotes() {
  $$('[data-qp]').forEach(el => { const id = el.dataset.qp; el.textContent = (el.dataset.cur === '1' ? CUR[SB[id].mkt] : '') + fmt(q(id).p); });
  $$('[data-qu]').forEach(el => { el.textContent = '$' + fmt(usd(el.dataset.qu, q(el.dataset.qu).p)); });
  $$('[data-qc]').forEach(el => { const c = q(el.dataset.qc).c; el.textContent = pct(c); el.className = cls(c); });
}

/* pixel art in the brand colours */
/* Pixel butterfly: fore and hind wings, dark margin with white spots, veins, an eyespot, body and antennae. */
// Peony (芍药, the 芍 of SHAO) as a soft pixel mosaic: a pink-to-blue gradient that dissolves at the edges and shimmers.
const PM_N = 26;
const PM_SETS = [
  [[255, 214, 228], [240, 120, 156], [110, 168, 226]],
  [[255, 222, 212], [232, 110, 128], [128, 150, 228]],
  [[248, 220, 255], [210, 130, 210], [104, 176, 222]],
];
function pmHash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 2246822519) >>> 0; h = (h ^ (h >>> 13)) * 1274126177 >>> 0; return (h >>> 8) / 16777216; }
function pmMask(seed) {                                   // per cell: {a: base alpha, e: edge 0..1, ring} or null
  const N = PM_N, c = N / 2, out = [], rot = pmHash(1, 2, seed) * 6;
  const LAY = [{ n: 7, b: 10.5 }, { n: 6, b: 7.6 }, { n: 5, b: 5 }];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x + .5 - c, dy = y + .5 - (c - 2.5), r = Math.hypot(dx, dy * 1.12), th = Math.atan2(dy, dx);
    let inside = -1, edge = 9;
    LAY.forEach((L, k) => { const R = L.b * (.8 + .2 * Math.pow(Math.abs(Math.cos(L.n * (th + rot + k) / 2)), .6)); if (r < R) { inside = k; edge = Math.min(edge, R - r); } else if (k === 0) edge = Math.min(edge, r - R); });
    let leaf = false;
    for (const s of [-1, 1]) {                            // two leaves below the bloom
      const lx = dx - s * 6.5, ly = dy - 10.5, an = s * .5, u = lx * Math.cos(an) + ly * Math.sin(an), v = -lx * Math.sin(an) + ly * Math.cos(an);
      if ((u * u) / 20 + (v * v) / 3.2 < 1) leaf = true;
    }
    const h = pmHash(x, y, seed);
    if (inside >= 0 || leaf) out.push({ x, y, a: edge < 1 && inside === 0 ? .35 + h * .5 : .78 + h * .22, ring: inside >= 0 && edge < .9 && inside > 0, ctr: r < 1.8, k: inside, h });
    else if (inside < 0 && edge < 1.8 && h < .3) out.push({ x, y, a: .12 + h * .6, h, dust: 1 });   // loose pixels around the edge
  }
  return out;
}
const pmMix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function peony(cv, seed, px, time = 0) {
  const N = PM_N;
  if (!cv._pm) { cv._pm = pmMask(seed); cv.width = N * px; cv.height = N * px; }
  const g = cv.getContext('2d'), set = PM_SETS[seed % PM_SETS.length];
  g.clearRect(0, 0, cv.width, cv.height);
  for (const q of cv._pm) {
    const t = q.y / (N - 1);
    let col = t < .55 ? pmMix(set[0], set[1], t / .55) : pmMix(set[1], set[2], (t - .55) / .45);
    if (q.ctr) col = pmMix(col, [255, 226, 170], .7);
    if (q.k === 0) col = pmMix(col, [255, 255, 255], .18); else if (q.k === 2) col = col.map(v => v * .88);
    if (q.ring) col = col.map(v => v * .8);
    const hl = Math.max(0, 1 - Math.hypot(q.x / N - .32, q.y / N - .28) * 2.6);  // light from the upper left
    col = pmMix(col, [255, 255, 255], hl * .45);
    const tw = .82 + .18 * Math.sin(time * 1.7 + q.h * 40);
    g.globalAlpha = Math.min(1, q.a * tw);
    g.fillStyle = `rgb(${col.map(Math.round)})`;
    g.fillRect(q.x * px, q.y * px, px, px);
  }
  g.globalAlpha = 1;
}
function pmPaint() { $$('canvas[data-bf]').forEach(c => peony(c, +c.dataset.bf, +c.dataset.px)); }   // drawn once, no animation
const bfly = (seed, px, style) => `<canvas class="bf pix pm" data-bf="${seed}" data-px="${px}" style="${style}"></canvas>`;
const PIX_PAL = [
  [[120, 186, 240], [176, 170, 236], [255, 186, 210], [244, 132, 172], [226, 96, 146]],
  [[150, 214, 232], [200, 184, 240], [255, 176, 204], [240, 120, 164], [214, 88, 140]],
  [[255, 206, 168], [250, 160, 150], [236, 120, 158], [190, 110, 190], [130, 96, 186]],
];
function pixelSoft(cv) {
  const box = cv.getBoundingClientRect(); if (!box.width) return;
  const k = +cv.dataset.pix, s = 18, cw = Math.ceil(box.width / s), ch = Math.ceil(box.height / s);
  cv.width = cw * s; cv.height = ch * s;
  const g = cv.getContext('2d'), r = rng(31 + k * 17), stops = PIX_PAL[k % PIX_PAL.length];
  const mix = v => { v = Math.max(0, Math.min(.999, v)); const f = v * (stops.length - 1), i = Math.floor(f), q = f - i, a = stops[i], b = stops[i + 1]; return `rgb(${a.map((x, j) => Math.round(x + (b[j] - x) * q)).join(',')})`; };
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { g.fillStyle = mix(x / cw * .7 + y / ch * .3 + (r() - .5) * .18); g.fillRect(x * s, y * s, s, s); }
}
function pixelPanel(cv) {
  const box = cv.getBoundingClientRect(); if (!box.width) return;
  const s = 14, cw = Math.ceil(box.width / s), ch = Math.ceil(box.height / s);
  cv.width = cw * s; cv.height = ch * s;
  const g = cv.getContext('2d'), r = rng(77), stops = [[150, 196, 242], [184, 176, 238], [236, 176, 222], [246, 150, 186], [250, 178, 160], [255, 206, 168]];
  const mix = v => { v = Math.max(0, Math.min(.999, v)); const f = v * (stops.length - 1), i = Math.floor(f), k = f - i, a = stops[i], b = stops[i + 1]; return `rgb(${a.map((x, j) => Math.round(x + (b[j] - x) * k)).join(',')})`; };
  for (let y = 0; y < ch; y++) { const st = Math.floor(r() * 3); for (let x = st; x < cw; x++) { g.fillStyle = mix(x / cw * .55 + y / ch * .45 + (r() - .5) * .22); g.fillRect(x * s, y * s, s, s); } }
}
const GLYPH = {
  SH: ['........R........', '........X........', '........X........', '.......XXX.......', '.......XRX.......', '.......XXX.......', '........X........', '........X........', '......XXXXX......', '.....XXXXXXX.....', '.....XXXRXXX.....', '.....XXXXXXX.....', '......XXXXX......', '....X...X...X....', '...X....X....X...', '..X.....X.....X..', 'XXXXXXXXXXXXXXXXX'],
  SZ: ['........R.......', '........X.......', '.......XXX......', '.......XXX......', '.......X.X......', '......XXXXX.....', '......X.X.X.....', '......XXXXX..XX.', '.XX...X.X.X..XX.', '.XX...XXXXX.XXXX', 'XXXX..X.X.X.X..X', 'X..X..XXXXX.XXXX', 'XXXX.XX.X.X.X..X', 'X..X.XXXXXX.XXXX', 'XXXXXXXXXXXXXXXX'],
  HK: ['......R.........', '......X...X.....', '.....XX...XX....', '....XXX...XXX...', '...X......X..X..', '..XXXXX..XXXXX..', '.X...XX..X....X.', 'XXXXXXX..XXXXXX.', '......X...X.....', 'XXXXXXXXXXXXXXXX', '.XXXXXXXXXXXXXX.', '..XXXXXXXXXXXX..', '................', '.RR...RR...RR...', 'R..RRR..RRR..RRR'],
  US: ['..R.............', '.RRR............', '.XXX............', '..X....X.X.X....', '..X.....XXX.....', '..X....XXXXX....', '..XX....XXX.....', '...XXXXXXXXX....', '......XXXXXX....', '......XXXXXXX...', '......XXXXX.XX..', '......XXXXXXX...', '......XXXXXX....', '.....XXXXXXXX...', '....XXXXXXXXXX..', '....X.XXXXXX.X..', '...XXXXXXXXXXXX.'],
};
function glyph(k, size = 46) {
  const g = GLYPH[k], h = g.length, w = g[0].length; let r = '';
  g.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') r += `<rect x="${x}" y="${y}" width="1" height="1" fill="${c === 'R' ? '#e9acd2' : '#1d1d1d'}"/>`; }));
  return `<svg width="${size}" height="${size}" viewBox="-1 -1 ${w + 2} ${h + 2}" shape-rendering="crispEdges">${r}</svg>`;
}
const brandMark = `<span class="logo-mark"><span class="br">[</span><i>芍</i><span class="br">]</span></span>`;
const watch = () => store.get('shao.watch', []);
const starBtn = key => { const on = watch().includes(key); return `<button class="star ${on ? 'on' : ''}" data-star="${key}" title="${t(on ? 'unstar' : 'star')}" aria-label="${t(on ? 'unstar' : 'star')}">${on ? '★' : '☆'}</button>`; };

/* ------------------------------------------------------------------ shared blocks */
/* how many constituents can be bought on-chain right now, and the recent move used for "Trending" */
const buyN = ix => ix.m.filter(id => hasMkt(chainOf(id))).length;
const trend = ix => { const sp = ix.spark || []; if (sp.length < 4) return 0; const a = sp[Math.max(0, sp.length - 1 - Math.ceil(sp.length / 12))]; return a ? sp[sp.length - 1] / a - 1 : 0; };
function indexCard(ix) {
  const issuer = ix.official ? t('official') : shortAddr(ix.creator);
  const per = t('per')[ix.per || '1Y'] + (ix.bt ? ' · ' + t('backtest') : '');
  return `<a class="icard" href="#index-${ix.id}">
    <div class="top">
      <div><h3>${esc(L(ix.name))}</h3><div class="tk">$${esc(ix.tk)} · ${esc(issuer)}</div></div>
      <div><div class="pct ${cls(ix.ret)}">${pct(ix.ret)}</div><div class="per">${per}</div></div>
    </div>
    <div class="desc">${esc(L(ix.desc))}</div>
    <div class="ch">${spark(ix.spark, ix.ret >= 0, 56, ix.bt ? ix.sparkLive : 0)}</div>
    <div class="row">${logos(ix.m, ix.n)}${(() => { const b = buyN(ix); return b ? `<button class="badge buyb" data-basket="${ix.id}" title="${esc(t('ix.buyT', b, ix.m.length))}">${t('ix.buy', b, ix.m.length)}</button>` : `<span class="badge">${t('tracking')}</span>`; })()}</div>
    <div class="ft"><span>${ix.mk.map(m => L(MKT_LABEL[m])).join(' · ')}<span class="cnt">${t('constituents', ix.n)}</span></span><span class="v">${t('view')} →</span></div>
  </a>`;
}
const pageHead = (title, lead, right = '') => `<div class="page-h"><div><h1>${title}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}</div>${right}</div>`;
const needServer = () => S.api ? '' : `<p class="srvnote">${t('srv.fail')}</p>`;
function assetLabel(a) {
  const [k, id] = a.split(':');
  if (k === 'stock') return SB[id] ? `${logo(SB[id])}<span>${esc(L(SB[id].name))}</span>` : esc(id);
  const ix = ixById(id); return ix ? `<span class="lbl2 idx">${esc(L(ix.name))}</span>` : esc(id);
}
function callsTable(list, withWho = true) {
  if (!list.length) return `<div class="empty">${t('c.none')}</div>`;
  return `<div class="scroll"><table class="tbl"><thead><tr>${withWho ? `<th>${t('c.who')}</th>` : ''}<th>${t('c.asset')}</th><th>${t('c.dir')}</th><th class="r">${t('c.entry')}</th><th class="r">${t('c.now')}</th><th class="r">${t('c.ret')}</th><th>${t('c.ends')}</th></tr></thead><tbody>
    ${list.map(c => `<tr>${withWho ? `<td class="mono">${shortAddr(c.address)}<div class="sub">${ago(c.at)}</div></td>` : ''}
      <td><div class="as">${assetLabel(c.asset)}</div>${c.note ? `<div class="sub">“${esc(c.note)}”</div>` : ''}</td>
      <td><span class="lbl2 ${c.dir}">${t(c.dir)}</span>${c.target ? `<div class="sub">${t('c.target')} ${fmt(c.target)}${c.settled ? ' · ' + t(c.hit ? 'c.hit' : 'c.miss') : ''}</div>` : ''}</td>
      <td class="r">${fmt(c.entry)}</td><td class="r">${fmt(c.exit)}</td><td class="r ${cls(c.ret)}">${pct(c.ret)}</td>
      <td><a href="#call-${c.id}" class="clink">${c.settled ? `<span class="badge">${t('c.settled')}</span>` : day(c.settleAt)} →</a></td></tr>`).join('')}
  </tbody></table></div>`;
}

/* ------------------------------------------------------------------ home */
function viewHome() {
  const ticks = S.ticks || TICKS.map(x => ({ k: x.k, p: x.fb[0], c: x.fb[1] }));
  const chip = s => `<a class="chip" href="#stock-${s.id}">${logo(s)}<div><span class="n">${esc(L(s.name))}</span><span class="c">${codeLabel(s)} · ${L(MKT_LABEL[s.mkt])}</span></div><span class="p">${qc(s.id)}</span></a>`;
  const count = m => STOCKS.filter(s => m.includes(s.mkt)).length;
  const u = S.universe || { ashare: count(['SH', 'SZ']), hk: count(['HK']), us: count(['US']), chain: STOCKS.filter(s => s.chain).length };
  const off = ['cnai', 'cnev', 'cnbot', 'cnchip', 'cnopt', 'hktech6'].map(ixById).filter(Boolean);
  const adr = INDEXES.find(i => i.id === 'adr6');
  const lastCall = S.calls[0];
  const board = lastCall ? `
          <div class="br2">
            <canvas class="pix" data-bf="${hash(lastCall.address) % 97}" data-px="2" style="width:34px"></canvas>
            <div><div class="who">${shortAddr(lastCall.address)} · ${ago(lastCall.at)} · ${lang === 'zh' ? '钱包已签名' : 'wallet-signed'}</div>
              <div class="what"><span class="lbl2 ${lastCall.dir}">${t(lastCall.dir)}</span><span class="as">${assetLabel(lastCall.asset)}</span><span class="who">${t('term.entry')} ${fmt(lastCall.entry)}</span></div>
              <div class="tgt">${lastCall.target ? t('c.target') + ' ' + fmt(lastCall.target) + ' · ' : ''}${t('days', lastCall.days)}</div></div>
            <div class="res ${cls(lastCall.ret)}">${pct(lastCall.ret)}<small>${t('board.cur')}</small></div>
          </div>${lastCall.note ? `<div class="cm">${esc(lastCall.note)}</div>` : ''}` : `
          <div class="br2">
            <canvas class="pix" data-bf="91" data-px="2" style="width:34px"></canvas>
            <div><div class="who">0x3e1b…7d2a · ${t('board.who')}</div>
              <div class="what"><span class="lbl2 long">${t('term.long')}</span><span class="lbl2 idx">${esc(L(INDEXES[0].name))}</span><span class="lbl2 ty">${t('nav.indexes')}</span><span class="who">${t('term.entry')} 3,882.74</span></div>
              <div class="tgt">${t('board.tgt')}</div></div>
            <div class="res down">-1.95%<small>${t('board.cur')}</small></div>
          </div>
          <div class="cm">${t('board.cm')}</div>`;
  const P = (S.chain && S.chain.params) || {};
  const fee = P.launchFee != null ? fmt(+P.launchFee, 3) : '0.005';
  return `
  <section class="hero noise">
    <div class="grid-v"></div>
    <div class="wrap hero-in">
      <div>
        <a class="pill" href="${X_URL}" target="_blank" rel="noopener"><svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M18.9 2H22l-7.2 8.2L23 22h-6.6l-5.1-6.7L5.4 22H2.3l7.7-8.8L1.6 2h6.8l4.6 6.1L18.9 2Z"/></svg>${esc(t('follow'))} <span class="arr">↗</span></a>
        <h1>${t('hl.t')}</h1>
        <p class="sub">${t('hl.s')}</p>
        ${/^0x[0-9a-fA-F]{40}$/.test(CONFIG.ca || '') ? `<div class="caro"><span class="lb">CA</span><code class="full">${CONFIG.ca}</code><code class="sh">${CONFIG.ca.slice(0, 8)}…${CONFIG.ca.slice(-6)}</code><button data-copy="${CONFIG.ca}">${L({ zh: '复制', en: 'Copy' })}</button></div>` : ''}
        <div class="ctas"><a class="btn btn-light" href="#launch">${t('st.launch')} <span class="arr">↗</span></a><a class="btn btn-ghost" href="#launch" data-scroll="tkList">${t('hl.browse')}</a></div>
        <div class="hstats">
          <div><b id="hlCount">—</b><span>${t('hl.n1')}</span></div>
          <div><b>${fee} BNB</b><span>${t('hl.n2')}</span></div>
          <div><b>50%</b><span>${t('hl.n3')}</span></div>
          <div><b>${t('hl.v4')}</b><span>${t('hl.n4')}</span></div>
        </div>
      </div>
      <div class="hero-cards" id="heroCards"></div>
    </div>
    <div class="tick-row"><div class="wrap">${ticks.map(x => `<span>${t(x.k)}<b>${fmt(x.p, x.p < 10 ? 4 : 2)}</b><span class="${cls(x.c)}">${pct(x.c)}</span></span>`).join('')}</div></div>
  </section>

  <section class="sec live">
    <div class="wrap">
      <div class="sec-h"><h2>${t('live.t')}</h2><div class="r"><p>${t('live.s')}</p><a class="allbtn" href="#launch">${t('live.all')} ↗</a></div></div>
      <div id="homeLaunches"><div class="grid3">${'<div class="tkcard sk"></div>'.repeat(3)}</div></div>
      <div class="steps">
        ${[1, 2, 3].map(n => `<div class="step"><span class="no">0${n}</span><h3>${t('step.' + n + 't')}</h3><p>${t('step.' + n + 's')}</p></div>`).join('')}
      </div>
      <div class="center" style="margin-top:34px"><a class="btn btn-light" href="#launch">${t('st.launch')} <span class="arr">↗</span></a></div>
    </div>
  </section>

  <section class="strip" id="strip">
    <div class="wrap"><div class="lbl">${lang === 'zh' ? `${STOCKS.length} 家中国公司与 ETF · 实时涨跌` : `${STOCKS.length} CHINESE COMPANIES & ETFS · LIVE MOVES`}</div></div>
    <div class="wrap">
      <p class="strip-ctx">${L({ zh: `SHAO 收录的全部股票与 ETF，按交易所分组。涨跌为今日变动，来自 Yahoo Finance 公开行情，可能延迟 15 分钟以上。`, en: `Every stock and ETF SHAO covers, grouped by exchange. Moves are today's change, from Yahoo Finance public quotes, and can be 15+ minutes delayed.` })}</p>
      <div class="sboard">${['SH', 'SZ', 'HK', 'US'].map(m => { const ls = STOCKS.filter(x => x.mkt === m); return `<div class="scol"><h4>${t('mk.' + m)}<small>${t('stocks', ls.length)}</small></h4>${ls.slice(0, 8).map(chip).join('')}<a class="more3" href="#markets" data-mk="${m}">${L({ zh: `查看全部 ${ls.length} 只`, en: `All ${ls.length}` })} →</a></div>`; }).join('')}</div>
    </div>
  </section>

  <section class="band band-1 noise">
    <div class="place-card">
      ${bfly(31, 10, 'right:60px;top:30px;width:150px;transform:rotate(16deg)')}
      ${bfly(47, 8, 'right:150px;top:170px;width:110px;transform:rotate(-12deg)')}
      ${bfly(5, 9, 'right:40px;top:300px;width:130px;transform:rotate(8deg)')}
      <h2>${t('place.t')}</h2>
      <div class="stats">
        <div><b>${u.ashare}</b><span>${t('place.s1')}</span></div>
        <div><b>${u.hk}</b><span>${t('place.s2')}</span></div>
        <div><b>${u.us}</b><span>${t('place.s3')}</span></div>
        <div><b>${u.chain}</b><span>${t('place.s4')}</span></div>
      </div>
      <p>${t('place.p1')}</p>
      <p>${t('place.p2')}</p>
    </div>
  </section>

  <section class="sec">
    <div class="wrap">
      <div class="sec-h"><h2>${t('tri.t')}</h2><p>${t('tri.s')}</p></div>
      <div class="tri">
        <a class="tcard" href="#indexes"><h3>${t('tri.1')}</h3><p>${t('tri.1s')}</p>
          <div class="tvis"><canvas class="tpix" data-pix="0"></canvas>
            <div class="win"><div class="wh"><span>◇ cn-ai.index</span><span class="x">×</span></div>
              <div class="wb">
                <div class="ln"><i>1</i><span class="kw">index</span> <span class="fn">ChinaAI</span>(<span class="st">"CNAI"</span>) {</div>
                ${INDEXES[1].m.slice(0, 4).map((id, i) => `<div class="ln${i === 2 ? ' hl' : ''}"><i>${i + 2}</i>&nbsp; <b>${esc(L(SB[id].name))}</b> <span class="nu">${(100 / INDEXES[1].m.length).toFixed(1)}%</span> <span class="cm">// ${L(MKT_LABEL[SB[id].mkt])}</span></div>`).join('')}
                <div class="ln"><i>6</i>} <span class="cm">// Σ = 100%</span></div>
                <div class="wn"><b>${L({ zh: '以美元计价', en: 'Level in USD' })} · ${fmt(ixById('cnai')?.lvl)}</b><small>${t('term.1n')}</small></div>
              </div></div></div>
          <div class="tfoot"><span class="logo">${brandMark} SHAO</span><span>${t('tri.f1')}</span></div></a>
        <a class="tcard" href="#trade"><h3>${t('tri.2')}</h3><p>${t('tri.2s')}</p>
          <div class="tvis"><canvas class="tpix" data-pix="1"></canvas>
            <div class="win"><div class="wh"><span>◇ ${t('term.buy')}</span><span class="tg g">BSC</span></div>
              <div class="wb">
                ${adr.m.slice(0, 4).map((id, i) => `<div class="ln${i === 0 ? ' hl g' : ''}"><i>${i + 1}</i><b>USDT</b> <span class="cm">⟶</span> <span class="fn">${SB[id].chain.split(' ')[0]}</span> <span class="nu">${(100 / adr.m.length).toFixed(1)}%</span> <span class="cm">≈$${fmt(q(id).p)}</span></div>`).join('')}
                <div class="wn"><b>${t('term.2n')}</b><small>${t('term.2s')}</small></div>
              </div></div></div>
          <div class="tfoot"><span class="logo">${brandMark} SHAO</span><span>${t('tri.f2')}</span></div></a>
        <a class="tcard" href="#calls"><h3>${t('tri.3')}</h3><p>${t('tri.3s')}</p>
          <div class="tvis"><canvas class="tpix" data-pix="2"></canvas>
            <div class="win"><div class="wh"><span>✓ ${t('term.rec')}</span><span class="tg">⊕ ${t('term.lock')}</span></div>
              <div class="wb">
                <div class="ln"><i>›</i><b>${t('term.long')}</b> <span class="fn">${esc(L(INDEXES[0].name))}</span> · 30d</div>
                <div class="ln"><i>›</i><b>${t('term.entry')}</b> <span class="nu">${fmt(ixById('sci6900')?.lvl)}</span></div>
                <div class="ln hl r"><i>›</i><b>${t('term.now')}</b> <span class="rd">${t('days', 30)}</span></div>
                <div class="wn"><b>${t('term.3n')}</b><small>${t('term.3s')}</small></div>
              </div></div></div>
          <div class="tfoot"><span class="logo">${brandMark} SHAO</span><span>${t('tri.f3')}</span></div></a>
      </div>
    </div>
  </section>

  <section class="band band-2 noise">
    <div class="grid-v"></div>
    <div class="wrap">
      <h2>${t('mk.t')}</h2>
      <div class="mkts">
        ${['SH', 'SZ', 'HK', 'US'].map(m => `<a class="mkt" href="#markets" data-mk="${m}"><span class="ic">${glyph(m)}</span><div><div class="nm">${t('mk.' + m)}<small>${t('stocks', count([m]))}</small></div><div class="ds">${t('mk.' + m + 'd')}</div></div></a>`).join('')}
      </div>
    </div>
  </section>

  <section class="sec home-idx">
    <div class="wrap">
      <div class="sec-h"><h2>${t('off.t')}</h2><div class="r"><p>${t('off.s')}</p><a class="allbtn" href="#indexes">${t('allIdx')} ↗</a></div></div>
      <div class="grid3">${off.map(indexCard).join('')}</div>
    </div>
  </section>

  <section class="wrap" id="callsec" style="padding-bottom:60px">
    <div class="calls">
      <div class="l">
        <h2>${t('calls.t')}</h2>
        <p>${t('calls.s')}</p>
        <div class="b"><button class="btn btn-dark" data-makecall>${t('makeCall')}</button><a class="btn btn-out" href="#calls">${t('leaderboard')}</a></div>
      </div>
      <div class="r"><canvas class="pix" id="callsPix"></canvas>
        <a class="board" href="#calls"><div class="bh"><span>${t('board.t')}</span><span>${t('board.f')}</span></div>${board}</a>
      </div>
    </div>
  </section>

  <section class="wrap" style="padding:60px 0 100px">
    <div class="cta">
      ${bfly(61, 10, 'left:60px;top:40px;width:170px;transform:rotate(-12deg)')}
      ${bfly(73, 9, 'right:60px;bottom:40px;width:150px;transform:rotate(14deg)')}
      <div class="k">${brandMark} ${t('cta.k')}</div>
      <h2>${t('cta2.t')}</h2>
      <a class="btn btn-dark" href="#launch">${t('st.launch')} <span class="arr">↗</span></a>
    </div>
  </section>`;
}

/* ------------------------------------------------------------------ explorer */
const ex = { tab: 'trending', sector: 'all', mkt: 'all', q: '' };
function viewExplorer() {
  const tabs = ['trending', 'followed', 'returns', 'investable', 'newest'];
  return `<section class="page"><div class="wrap">
    ${pageHead(t('ex.t'), t('ex.s'), `<a class="btn btn-light" href="#create">${t('createIndex')} <span class="arr">↗</span></a>`)}
    <div class="tools">
      <div class="tabs">${tabs.map(k => `<button data-tab="${k}" class="${ex.tab === k ? 'on' : ''}">${t('tab.' + k)}</button>`).join('')}</div>
      <select class="sel" id="exSector" style="width:150px"><option value="all">${t('sec.all')}</option>${Object.entries(t('sectors')).map(([k, v]) => `<option value="${k}" ${ex.sector === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <select class="sel" id="exMkt"><option value="all">${t('mkt.all')}</option>${['SH', 'SZ', 'HK', 'US'].map(m => `<option value="${m}" ${ex.mkt === m ? 'selected' : ''}>${L(MKT_LABEL[m])}</option>`).join('')}</select>
      <label class="isearch"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="exQ" placeholder="${esc(t('ex.q'))}" value="${esc(ex.q)}"></label>
    </div>
    <div class="grid3" id="exGrid"></div>
  </div></section>`;
}
function renderExplorerGrid() {
  const qq = ex.q.trim().toLowerCase();
  let list = S.indexes.filter(ix =>
    (ex.sector === 'all' || ix.sector === ex.sector) && (ex.mkt === 'all' || ix.mk.includes(ex.mkt)) &&
    (!qq || [ix.name.en, ix.name.zh, ix.tk, ix.desc.en, ix.desc.zh].some(v => (v || '').toLowerCase().includes(qq)) || ix.m.some(id => [SB[id].name.en, SB[id].name.zh, SB[id].code].some(v => v.toLowerCase().includes(qq)))));
  // trending: biggest move over roughly the last month, either way; follows and calls break ties
  if (ex.tab === 'trending') list = [...list].sort((a, b) => Math.abs(trend(b)) - Math.abs(trend(a)) || b.fol - a.fol);
  if (ex.tab === 'followed') list = [...list].sort((a, b) => b.fol - a.fol || Math.abs(trend(b)) - Math.abs(trend(a)));
  if (ex.tab === 'returns') list = [...list].sort((a, b) => b.ret - a.ret);
  if (ex.tab === 'investable') list = list.filter(i => buyN(i) > 0).sort((a, b) => buyN(b) / b.m.length - buyN(a) / a.m.length);
  if (ex.tab === 'newest') list = [...list].sort((a, b) => b.made - a.made || (a.official ? 1 : 0) - (b.official ? 1 : 0));
  $('#exGrid').innerHTML = list.length ? list.map(indexCard).join('') : `<div class="empty">${t('ex.none')}</div>`;
}

/* ------------------------------------------------------------------ index detail */
const det = { range: '1Y', data: null, tf: '1d' };
const viewIndex = () => `<section class="page"><div class="wrap"><a class="back" href="#indexes">${t('id.back')}</a><div id="ixBody"><div class="empty">${t('loading')}</div></div></div></section>`;
async function loadIndexDetail(id) {
  let d = null;
  if (S.api) { try { d = await api('/api/index/' + encodeURIComponent(id)); } catch {} }
  if (!d) {
    const ix = ixById(id);
    if (ix) {
      const vals = series(ix.id + 'd', ix.ret, 260, .02), k = ix.lvl / vals[vals.length - 1], start = Date.parse('2025-12-01');
      d = { ...ix, series: vals.map((v, i) => [new Date(start + i * 1.4 * 864e5).toISOString().slice(0, 10), v * k]), cons: ix.m.map((m, i) => ({ id: m, w: ix.w?.[i] ?? 100 / ix.m.length, since: null })), calls: [] };
    }
  }
  if (decodeURIComponent(location.hash.slice(1)) !== 'index-' + id) return;
  const body = $('#ixBody'); if (!body) return;
  if (!d) { body.innerHTML = `<div class="empty">${t('id.none')}</div>`; return; }
  det.data = d;
  const following = watch().includes('index:' + d.id);
  body.innerHTML = `
    <div class="ixh">
      <div><h1>${esc(L(d.name))}</h1><div class="tk mono">$${esc(d.tk)} · ${d.official ? t('official') : shortAddr(d.creator)} · ${d.mk.map(m => L(MKT_LABEL[m])).join(' · ')}</div>
        <p class="lead">${esc(L(d.desc))}</p></div>
      <div class="ixv"><div class="lv">${fmt(d.lvl)}</div><div class="${cls(d.ret)}">${pct(d.ret)} <span class="dim2">${t('per')[d.per || '1Y']}</span></div>
        <div class="ixb"><button class="btn btn-out" data-follow="${d.id}">${t(following ? 'id.following' : 'id.follow')}</button><button class="btn btn-dark" data-makecall="index:${d.id}">${t('id.call')}</button>${buyN(d) ? `<button class="btn btn-dark" data-basket="${d.id}">${d.inv ? t('buyBasket') : t('ix.buy', buyN(d), d.m.length)}</button>` : ''}</div>
        <div class="ixb">${shareBtns('index', d.id, `${L(d.name)} $${d.tk} · ${pct(d.ret)} · SHAO`)}</div></div>
    </div>
    <div class="panel kpanel">
      <div class="ph kph"><h2>${t('id.level')}</h2>${kbar(det.tf, [['1d', '日线', '1D'], ['1w', '周线', '1W']], 'itf')}</div>
      <div class="fig kline" id="ixChart"></div>
      <div class="legend">${d.official ? `<span>${t('id.bt2')}</span>` : ''}<span>${t('id.live')} ${day(d.live)}</span><span>3M <b class="${cls(d.r3m)}">${pct(d.r3m)}</b></span><span>1Y <b class="${cls(d.r1y)}">${pct(d.r1y)}</b></span><span>${t('followers', d.fol || 0)}</span></div>
    </div>
    <div class="two" style="grid-template-columns:1fr 360px">
      <div class="panel"><div class="ph"><h2>${t('id.cons')}</h2><span class="hint">${t('constituents', d.cons.length)}</span></div>
        <div class="scroll"><table class="tbl"><thead><tr><th>${t('col.name')}</th><th class="r">${t('col.w')}</th><th class="r">${t('col.price')}</th><th class="r">${t('col.chg')}</th><th class="r">${t('col.since')}</th></tr></thead><tbody>
        ${d.cons.map(c => { const s = SB[c.id]; return `<tr><td><div class="as">${logo(s)}<div><div><a href="#stock-${s.id}">${esc(L(s.name))}</a></div><div class="sub">${codeLabel(s)} · ${L(MKT_LABEL[s.mkt])}${s.chain ? ` · <span class="ch2">${esc(s.chain.split(' ')[0])}</span>` : ''}</div></div></div></td>
          <td class="r">${fmt(c.w, 1)}%</td><td class="r">${qp(c.id)}</td><td class="r">${qc(c.id)}</td><td class="r ${cls(c.since)}">${pct(c.since)}</td></tr>`; }).join('')}
        </tbody></table></div></div>
      <div>
        <div class="panel"><h2>${t('id.thesis')}</h2><p class="note2" style="white-space:pre-wrap;margin:12px 0 0;font-size:13px;line-height:1.7">${esc(d.thesis || L(d.desc))}</p>
          <div class="kv" style="margin-top:16px"><div><span>${t('id.creator')}</span><b class="mono" style="font-size:13px">${d.official ? 'SHAO' : shortAddr(d.creator)}</b></div><div><span>${t('id.live')}</span><b style="font-size:13px">${day(d.live)}</b></div></div></div>
        <div class="panel"><h2>${t('id.calls')}</h2>${(d.calls || []).length ? d.calls.map(c => `<div class="mini"><span class="mono">${shortAddr(c.address)}</span><span class="lbl2 ${c.dir}">${t(c.dir)}</span><span class="${cls(c.ret)}">${pct(c.ret)}</span></div>`).join('') : `<p class="note2">${t('c.none')}</p>`}</div>
      </div>
    </div>`;
  drawIxChart();
}
async function drawIxChart() {
  const el = $('#ixChart'), d = det.data; if (!el || !d) return;
  const id = d.id, tf = det.tf, fv = v => fmt(v, 2);
  $$('[data-itf]').forEach(b => b.classList.toggle('on', b.dataset.itf === tf));
  let c = null;
  if (S.api) { try { c = await api(`/api/index-candles/${encodeURIComponent(id)}?tf=${tf}`); } catch {} }
  if (det.data !== d || det.tf !== tf || !$('#ixChart')) return;
  const live = d.official && d.live ? Date.parse(d.live + 'T00:00:00Z') / 1000 : 0;
  if (!c || c.bars.length < 2) {   // offline: the level line, backtest dashed
    const pts = d.series, k = d.official ? pts.findIndex(p => p[0] >= d.live) : 0; el.classList.remove('kline'); return lineChart(el, pts, { split: k, fv }); }
  try { const LW = await loadLwc(); if (det.data !== d || det.tf !== tf) return; kChart(LW, el, c, { fv, fadeBefore: live, wm: '$' + d.tk }); }
  catch { lineChart(el, d.series, { fv }); }
}

/* ------------------------------------------------------------------ markets */
const mk = { tab: 'all', q: '' };
function viewMarkets() {
  const tabs = [['all', t('all')], ['SH', L(MKT_LABEL.SH)], ['SZ', L(MKT_LABEL.SZ)], ['HK', L(MKT_LABEL.HK)], ['US', L(MKT_LABEL.US)], ['chain', t('cr.tradable')]];
  return `<section class="page"><div class="wrap">
    ${pageHead(t('mk.page'), t('mk.lead'), `<div class="hlinks"><span class="upd" id="upd">${S.api ? t('updated', cnTime(S.updated) + ' ' + t('sb.bj')) : ''}</span><a class="btn btn-out sm" href="#calendar">${t('cal.t')}</a><a class="btn btn-out sm" href="#alerts">${t('al.page')}</a></div>`)}
    <div class="tools"><div class="tabs">${tabs.map(([k, v]) => `<button data-mtab="${k}" class="${mk.tab === k ? 'on' : ''}">${v}</button>`).join('')}</div>
      <label class="isearch"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="mkQ" placeholder="${esc(t('cr.q'))}" value="${esc(mk.q)}"></label></div>
    <div class="panel flush" id="mkTable"></div>
  </div></section>`;
}
function renderMarkets() {
  const qq = mk.q.trim().toLowerCase();
  const list = STOCKS.filter(s => (mk.tab === 'all' || (mk.tab === 'chain' ? s.chain : s.mkt === mk.tab)) && (!qq || [s.name.en, s.name.zh, s.code].some(v => v.toLowerCase().includes(qq))));
  $('#mkTable').innerHTML = list.length ? `<div class="scroll"><table class="tbl"><thead><tr><th></th><th>${t('col.name')}</th><th>${t('col.mkt')}</th><th class="r">${t('col.price')}</th><th class="r">${t('col.usd')}</th><th class="r">${t('col.chg')}</th><th>${t('col.chain')}</th><th></th></tr></thead><tbody>
    ${list.map(s => `<tr><td class="st">${starBtn('stock:' + s.id)}</td><td><a class="as" href="#stock-${s.id}">${logo(s)}<div><div>${esc(L(s.name))}</div><div class="sub">${codeLabel(s)}</div></div></a></td><td>${L(MKT_LABEL[s.mkt])}</td>
      <td class="r">${qp(s.id)}</td><td class="r dim3" data-qu="${s.id}">$${fmt(usd(s.id, q(s.id).p))}</td><td class="r">${qc(s.id)}</td><td>${s.chain ? `<span class="ch2">${esc(s.chain)}</span>` : '—'}</td><td class="r"><button class="bell" data-alert="${s.id}" title="${t('al.btn')}" aria-label="${t('al.btn')}">🔔</button></td></tr>`).join('')}
  </tbody></table></div>` : `<div class="empty">—</div>`;
}

/* ------------------------------------------------------------------ trade */
function viewTrade() {
  const inv = S.indexes.filter(i => i.inv), toks = STOCKS.filter(s => s.chain);
  return `<section class="page"><div class="wrap">
    ${pageHead(t('tr.t'), t('tr.lead'))}
    <h2 class="h2">${t('tr.idx')}</h2>
    <div class="grid3">${inv.map(indexCard).join('') || `<div class="empty">—</div>`}</div>
    <h2 class="h2">${t('tr.tok')}</h2>
    <div class="panel flush"><div class="scroll"><table class="tbl"><thead><tr><th>${t('col.name')}</th><th>${t('col.chain')}</th><th>${t('issuer')}</th><th class="r">${t('col.price')}</th><th class="r">${t('col.usd')}</th><th class="r">${t('col.chg')}</th><th></th></tr></thead><tbody>
    ${toks.map(s => `<tr><td><div class="as">${logo(s)}<div><div><a href="#stock-${s.id}">${esc(L(s.name))}</a></div><div class="sub">${codeLabel(s)} · ${L(MKT_LABEL[s.mkt])}</div></div></div></td><td class="mono">${esc(s.chain.split(' ')[0])}</td><td>${esc(s.chain.split(' ')[1].replace(/[()]/g, ''))}</td>
      <td class="r">${qp(s.id)}</td><td class="r dim3" data-qu="${s.id}">$${fmt(usd(s.id, q(s.id).p))}</td><td class="r">${qc(s.id)}</td><td class="r">${chainOf(s.id) && bnbBuyable(chainOf(s.id).id) ? `<button class="btn btn-dark sm" data-swap="${chainOf(s.id).id}">${t('tr.btn')}</button>` : `<span class="dim3" style="font-size:12px">${t('tr.noMkt')}</span>`}</td></tr>`).join('')}
    </tbody></table></div></div>
  </div></section>`;
}

/* ------------------------------------------------------------------ calls */
const cl = { tab: 'all' };
function viewCalls() {
  return `<section class="page"><div class="wrap">
    ${pageHead(t('c.t'), t('c.lead'), `<button class="btn btn-light big2" data-makecall>${t('makeCall')}</button>`)}
    ${needServer()}
    <div class="two" style="grid-template-columns:1fr 380px">
      <div><div class="tools"><div class="tabs">${['all', 'open', 'settled'].map(k => `<button data-ctab2="${k}" class="${cl.tab === k ? 'on' : ''}">${t('c.' + k)}</button>`).join('')}</div></div>
        <div class="panel flush" id="callList"><div class="empty">${t('loading')}</div></div></div>
      <div class="panel"><h2>${t('c.board')}</h2><div id="lb"><p class="note2">${t('loading')}</p></div></div>
    </div>
  </div></section>`;
}
async function renderCalls() {
  await loadCalls();
  const list = S.calls.filter(c => cl.tab === 'all' || (cl.tab === 'open' ? !c.settled : c.settled));
  if ($('#callList')) $('#callList').innerHTML = callsTable(list);
  let lb = [];
  if (S.api) { try { lb = await api('/api/leaderboard'); } catch {} }
  if ($('#lb')) $('#lb').innerHTML = lb.length ? `<table class="tbl compact"><thead><tr><th>#</th><th>${t('c.who')}</th><th class="r">${t('lb.settled')}</th><th class="r">${t('lb.win')}</th><th class="r">${t('lb.avg')}</th></tr></thead><tbody>
    ${lb.map((a, i) => `<tr><td>${i + 1}</td><td class="mono">${shortAddr(a.address)}</td><td class="r">${a.settled}/${a.calls}</td><td class="r">${a.win == null ? '—' : a.win.toFixed(0) + '%'}</td><td class="r ${cls(a.avg)}">${pct(a.avg)}</td></tr>`).join('')}</tbody></table>` : `<p class="note2">${t('lb.none')}</p>`;
}
function callModal(preset) {
  const opts = `<optgroup label="${t('indexesG')}">${S.indexes.map(i => `<option value="index:${i.id}">${esc(L(i.name))} ($${esc(i.tk)})</option>`).join('')}</optgroup>
    <optgroup label="${t('stocksG')}">${STOCKS.map(s => `<option value="stock:${s.id}">${esc(L(s.name))} · ${codeLabel(s)}</option>`).join('')}</optgroup>`;
  modal(`<h2>${t('mc.t')}</h2>${needServer()}
    <form id="callForm" class="mform">
      <label>${t('mc.asset')}<select class="fld" name="asset">${opts}</select></label><div class="note2" id="mcNow"></div>
      <div class="seg" role="radiogroup" aria-label="${t('mc.dir')}"><label><input type="radio" name="dir" value="long" checked><span>${t('long')}</span></label><label><input type="radio" name="dir" value="short"><span>${t('short')}</span></label></div>
      <div class="seg" role="radiogroup" aria-label="${t('mc.days')}">${[7, 30, 90].map(n => `<label><input type="radio" name="days" value="${n}" ${n === 30 ? 'checked' : ''}><span>${t('days', n)}</span></label>`).join('')}</div>
      <label>${t('mc.target')}<input class="fld" name="target" inputmode="decimal" autocomplete="off"></label>
      <label>${t('mc.note')}<input class="fld" name="note" maxlength="140" autocomplete="off"></label>
      <button class="big" type="submit">${t('mc.sign')} <span class="arr">↗</span></button>
    </form>`);
  const f = $('#callForm'); if (preset) f.asset.value = preset;
  const now = () => { const [k, id] = f.asset.value.split(':'); const p = k === 'stock' ? CUR[SB[id].mkt] + fmt(q(id).p) : fmt(ixById(id)?.lvl); $('#mcNow').textContent = t('mc.now', p); };
  f.asset.onchange = now; now();
  f.onsubmit = async e => {
    e.preventDefault();
    const payload = { asset: f.asset.value, dir: f.dir.value, days: +f.days.value, target: f.target.value ? +f.target.value : null, note: f.note.value.trim() };
    const res = await signedPost('/api/calls', 'make-call', payload, f.querySelector('button[type=submit]'));
    if (res) { closeModal(); toast(t('mc.ok')); S.calls.unshift(res); if (['calls', 'mycalls', ''].includes(route) || route.startsWith('index-')) render(); }
  };
}

/* ------------------------------------------------------------------ launch */
const la = { sel: '', name: '', tk: '', desc: '', x: '', tg: '', web: '', img: '', buy: '' };
const tokOf = s => s.chain.split(' ')[0];
function viewLaunch() {
  return `<section class="page"><div class="wrap">
    ${pageHead(t('la.t'), t('la.s'), `<a class="btn btn-light big2" href="#launch" data-jump="tkSec">${t('lp.browse')} ↓</a>`)}
    ${needServer()}
    <a class="vf-strip" href="#verify"><span class="vf-dot"></span>${L({ zh: '流动性永久锁定、合约地址与开放的股票代币，都可以在链上核对', en: 'Locked liquidity, contract addresses and open stock tokens, all checkable on chain' })} <b>${L({ zh: '链上验证 →', en: 'Verify on chain →' })}</b></a>
    <div class="two">
      <div>
        <div class="panel"><div class="ph"><h2>${t('la.1')}</h2><span class="hint">${t('la.1h')}</span></div>
          <div id="laList">${LIDS().map(id => { const s = SB[id], cs = CHAIN_STOCKS[id], on = stockOpen(id); return `<button class="srow ${la.sel === id ? 'on' : ''} ${on ? '' : 'off'}" data-pick="${id}" ${on ? '' : 'disabled'}>${logo(s)}<div><div class="nm">${esc(L(s.name))}</div><div class="cd">${codeLabel(s)} · <span class="mono">${esc(cs.sym)}</span> <span class="dim3">${esc(cs.issuer)}</span>${on ? '' : ` · <span class="dim3">${t('la.closed')}</span>`}</div></div><div class="pr"><div>${qp(id)}</div><div>${qc(id)}</div></div></button>`; }).join('')}</div>
        </div>
        <div class="panel"><div class="ph"><h2>${t('la.2')}</h2></div>
          <div class="tokrow">
            <label class="upl" id="upl">${la.img ? `<img src="${la.img}" alt="">` : ''}<span>${t('upload')}<small>${t('uploadS')}</small></span><input type="file" accept="image/*" id="laImg" hidden></label>
            <div style="flex:1">
              <div class="f-row g2">
                <div><div class="f-lbl">${t('name')}<span id="laNameC">${la.name.length}/32</span></div> <input class="fld" id="laName" maxlength="32" placeholder="${esc(t('la.nameph'))}" value="${esc(la.name)}"></div>
                <div><div class="f-lbl">${t('ticker')}</div> <input class="fld mono" id="laTk" maxlength="12" placeholder="ALIYUN" value="${esc(la.tk)}"></div>
              </div>
              <div class="f-row"><div><div class="f-lbl">${t('desc')}<span id="laDescC">${la.desc.length}/280</span></div><textarea class="fld" id="laDesc" maxlength="280">${esc(la.desc)}</textarea></div></div>
            </div>
          </div>
          <div class="f-row g3e" style="margin:4px 0 0">
            <div><div class="f-lbl">X<span>${t('optional')}</span></div><input class="fld" data-la="x" placeholder="https://x.com/…" value="${esc(la.x)}"></div>
            <div><div class="f-lbl">Telegram<span>${t('optional')}</span></div><input class="fld" data-la="tg" placeholder="https://t.me/…" value="${esc(la.tg)}"></div>
            <div><div class="f-lbl">Website<span>${t('optional')}</span></div><input class="fld" data-la="web" placeholder="https://…" value="${esc(la.web)}"></div>
          </div>
        </div>
        <div class="panel"><div class="ph"><h2>${t('la.3')} <small>${t('la.3o')}</small></h2><span class="hint">${t('la.3h')}</span></div>
          <div class="f-lbl"><span style="color:var(--ink)" id="laPay"></span><span id="laBal"></span></div>
          <input class="fld" id="laBuy" inputmode="decimal" placeholder="0" style="font-size:20px;padding:14px" value="${esc(la.buy)}">
          <p class="note2" id="laGet" style="margin:14px 0 0"></p>
        </div>
      </div>
      <aside class="panel prev" id="laPrev"></aside>
    </div>
    <div id="tkSec" class="tksec"><div class="page-h" style="margin-top:56px"><div><h1 style="font-size:40px">${t('lp.list')}</h1><p class="lead">${t('lp.listS')}</p></div></div>
      <div class="tkstk" id="tkStk"></div>
      <div class="tools"><div class="tabs">${['new', 'active', 'mcap', 'vol'].map(k => `<button data-ltab="${k}" class="${lt.tab === k ? 'on' : ''}">${t('lp.tab.' + k)}</button>`).join('')}</div></div>
      <div id="tkList"><div class="empty">${t('loading')}</div></div></div>
  </div></section>`;
}
function renderLaunchDyn() {
  const s = la.sel && SB[la.sel], cs = la.sel ? cstock(la.sel) : null, sym2 = la.sel ? CHAIN_STOCKS[la.sel].sym : '—';
  $('#laPay').textContent = `${t('pay')} BNB`;
  const est = la.buy && +la.buy > 0 && cs && cs.perBnb ? freshOut(+la.buy * cs.perBnb, cs.floor) : null;
  $('#laGet').innerHTML = est != null ? t('lp.firstBuy', fmt(est, 0), (est / 1e7).toFixed(2)) : (cs && !cs.route ? t('la.noRoute', esc(sym2)) : t('la.get2'));
  const nm = la.name.trim() || t('untitled'), sym = la.tk.trim() || 'SYMBOL';
  const mcUsd = cs && cs.usd && cs.floor ? cs.floor * 1e9 * cs.usd : null;
  $('#laPrev').innerHTML = `<h2>${t('pv.t')}</h2>
    <div class="pt"><div class="q ${la.img ? 'has' : ''}">${la.img ? `<img src="${la.img}" alt="">` : '?'}</div><div><div style="font-size:15px">${esc(nm)}</div><div class="mono" style="font-size:11px;color:var(--ink-2)">$${esc(sym)} / ${esc(sym2)}${s ? ` · ${esc(L(s.name))}` : ''}</div></div></div>
    <div class="kv"><div><span>${t('supply')}</span><b>1B</b></div><div><span>${t('mcap')}</span><b>${mcUsd ? usdShort(mcUsd) : '—'}</b></div><div><span>${t('fee')}</span><b>${launchFee()} BNB</b></div><div><span>${t('share')}</span><b>50%</b></div></div>
    <ul><li>${t('lp.b1', esc(sym2))}</li><li>${t('lp.b2')}</li><li>${t('lp.b3')}</li><li>${t('lp.b4')}</li></ul>
    <button class="big" id="laGo" ${wallet && !la.sel ? 'disabled' : ''}>${!wallet ? t('connect') : la.sel ? t('launchBtn') : t('la.pick')} <span class="arr">↗</span></button>`;
}

/* ------------------------------------------------------------------ create index */
const cr = { name: '', tk: '', sector: 'mixed', sum: '', th: '', tab: 'all', q: '', picks: [] };
function viewCreate() {
  const tabs = [['all', t('all')], ['SH', 'SH'], ['SZ', 'SZ'], ['HK', 'HK'], ['US', lang === 'zh' ? '美股' : 'US-listed'], ['chain', t('cr.tradable')]];
  return `<section class="page"><div class="wrap">
    ${pageHead(t('cr.t'), t('cr.s'))}
    <div class="two" style="grid-template-columns:1fr 420px">
      <div>
        <div class="panel"><div class="ph"><h2>${t('cr.1')}</h2></div>
          <div class="f-row g3">
            <div><div class="f-lbl">${t('name')}<span id="crNameC">${cr.name.length}/24</span></div><input class="fld" id="crName" maxlength="24" placeholder="${esc(t('cr.nameph'))}" value="${esc(cr.name)}"></div>
            <div><div class="f-lbl">${t('ticker')}</div><input class="fld mono" id="crTk" maxlength="8" placeholder="CNAPP" value="${esc(cr.tk)}"></div>
            <div><div class="f-lbl">${t('sector')}</div><select class="fld" id="crSector">${Object.entries(t('sectors')).map(([k, v]) => `<option value="${k}" ${cr.sector === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
          </div>
          <div class="f-row"><div><div class="f-lbl">${t('summary')}<span id="crSumC">${cr.sum.length}/80</span></div><input class="fld" id="crSum" maxlength="80" value="${esc(cr.sum)}"></div></div>
          <div class="f-row" style="margin:0"><div><div class="f-lbl">${t('thesis')}<span id="crThC">${cr.th.length}/1200</span></div><textarea class="fld" id="crTh" maxlength="1200" style="min-height:110px" placeholder="${esc(t('cr.thph'))}">${esc(cr.th)}</textarea></div></div>
        </div>
        <div class="panel"><div class="ph"><h2>${t('cr.2')}</h2><span class="hint" id="crCount">${t('cr.2h', cr.picks.length)}</span></div>
          <div class="ph wrapx" style="margin-bottom:12px">
            <div class="ctabs">${tabs.map(([k, v]) => `<button data-ctab="${k}" class="${cr.tab === k ? 'on' : ''}">${v}</button>`).join('')}</div>
            <label class="isearch" style="background:#fafafa;border-color:#e4e4e4;width:220px"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="crQ" style="color:var(--ink)" placeholder="${esc(t('cr.q'))}" value="${esc(cr.q)}"></label>
          </div>
          <div class="pick" id="crPick"></div>
        </div>
        <div class="panel"><div class="ph"><h2>${t('cr.3')}</h2><div class="wbtns"><button id="crEq">${t('equal')}</button><button id="crNorm">${t('normalize')}</button></div></div>
          <div id="crW"></div>
        </div>
      </div>
      <aside class="panel" id="crPrev"></aside>
    </div>
  </div></section>`;
}
function renderPick() {
  const qq = cr.q.trim().toLowerCase();
  const list = STOCKS.filter(s => (cr.tab === 'all' || (cr.tab === 'chain' ? !!s.chain : s.mkt === cr.tab)) && (!qq || [s.name.en, s.name.zh, s.code].some(v => v.toLowerCase().includes(qq))));
  $('#crPick').innerHTML = list.map(s => { const on = cr.picks.some(p => p.id === s.id); return `<button class="pk ${on ? 'on' : ''}" data-add="${s.id}">${logo(s)}<div style="min-width:0"><div class="nm">${esc(L(s.name))}</div><div class="cd">${s.code} · ${L(MKT_LABEL[s.mkt])}${s.chain ? `<span class="ch2">${t('onchain')}</span>` : ''}</div></div><span class="pl">${on ? '✓' : '+'}</span></button>`; }).join('') || `<div class="empty" style="color:#999">—</div>`;
}
function renderWeights() {
  const n = cr.picks.length, ok = n >= 2;
  $('#crCount').textContent = t('cr.2h', n);
  $('#crEq').disabled = !ok; $('#crNorm').disabled = !ok;
  $('#crW').innerHTML = (n < 2 ? `<p class="note2" style="margin:0 0 8px">${t('cr.3e')}</p>` : '') +
    cr.picks.map(p => { const s = SB[p.id]; return `<div class="wl" data-w="${p.id}">${logo(s)}<div><div>${esc(L(s.name))}</div><div class="note2">${s.code} · ${L(MKT_LABEL[s.mkt])}</div></div><input type="range" min="0" max="100" step="1" value="${p.w}" aria-label="${t('col.w')}"><input type="number" min="0" max="100" step="1" value="${p.w}" aria-label="${t('col.w')}"><button class="x" data-del="${p.id}" aria-label="remove">×</button></div>`; }).join('');
}
function renderCreatePrev() {
  const n = cr.picks.length, total = Math.round(cr.picks.reduce((a, p) => a + (+p.w || 0), 0) * 100) / 100, short = Math.round((100 - total) * 100) / 100;
  const tradable = cr.picks.filter(p => SB[p.id].chain).length, inv = n >= 2 && tradable === n;
  const pal = ['#cbb6ef', '#f0b2c8', '#e6b2da', '#9b5a96', '#b7d3f2', '#f6c7a8', '#a993e0', '#e58fb7', '#8fc6d9', '#d7a6e8'];
  let a0 = -Math.PI / 2, segs = '';
  const R = 60, cx = 71, cy = 71;
  cr.picks.forEach((p, i) => {
    const frac = Math.max(0, +p.w || 0) / Math.max(100, total); if (!frac) return;
    const a1 = a0 + frac * Math.PI * 2, large = a1 - a0 > Math.PI ? 1 : 0;
    segs += frac >= .9999 ? `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${pal[i % pal.length]}" stroke-width="20"/>`
      : `<path d="M${cx + R * Math.cos(a0)},${cy + R * Math.sin(a0)}A${R},${R} 0 ${large} 1 ${cx + R * Math.cos(a1)},${cy + R * Math.sin(a1)}" fill="none" stroke="${pal[i % pal.length]}" stroke-width="20"/>`;
    a0 = a1;
  });
  const ready = n >= 2 && n <= 20 && short === 0 && cr.name.trim() && /^[A-Z0-9]{2,8}$/.test(cr.tk);
  $('#crPrev').innerHTML = `<div class="ph"><h2>${t('preview')}</h2><span class="hint">${esc(cr.name.trim() || t('untitled'))}</span></div>
    <div class="donut"><div class="ring"><svg width="142" height="142"><circle cx="71" cy="71" r="60" fill="none" stroke="#f0f0f0" stroke-width="20"/>${segs}</svg><div class="c"><div><b class="${short === 0 ? '' : 'up'}">${total}%</b><small>${t('total')}</small></div></div></div>
      <div class="info"><div class="${short === 0 ? 'ok' : 'warn'}">${t('pv.w', total, short)}</div><div>${t('pv.n', n)}</div><div>${t('pv.c', tradable, n, inv)}</div></div></div>
    <div class="bt">${t('bt.t')}<div id="btArea"><div class="area">${t('bt.e')}</div></div><div class="bstats"><div>3M<b id="bt3">—</b></div><div>1Y<b id="bt1">—</b></div><div>${t('vol')}<b id="btv">—</b></div></div></div>
    <div class="pub"><button class="big" id="crPub" ${ready ? '' : 'disabled'}>${t('publish')} <span class="arr">↗</span></button>${ready ? needServer() : `<p class="note2" style="margin:8px 0 0;text-align:center">${t('pub.need')}</p>`}</div>`;
  scheduleBacktest();
}
const btCache = {};
let btTimer;
function scheduleBacktest() { clearTimeout(btTimer); btTimer = setTimeout(runBacktest, 300); }
async function runBacktest() {
  const picks = cr.picks.filter(p => +p.w > 0); if (!$('#btArea') || picks.length < 2) return;
  let pts = null;
  if (S.api) {
    const key = picks.map(p => p.id + ':' + p.w).join(',');
    try { pts = btCache[key] ||= (await api('/api/backtest?' + new URLSearchParams({ m: picks.map(p => p.id).join(','), w: picks.map(p => p.w).join(',') }))).series; } catch {}
  }
  if (!pts) {     // sample mode
    const N = 250, comp = new Array(N + 1).fill(0), tot = picks.reduce((a, p) => a + +p.w, 0);
    picks.forEach(p => series('bt' + p.id, SB[p.id].chg * 6 + (hash(p.id) % 40) - 18, N, 0.02).forEach((x, i) => comp[i] += x * p.w / tot));
    pts = comp.map(v => ['', v * 1000]);
  }
  if (!$('#btArea') || pts.length < 3) return;
  const vals = pts.map(p => p[1]), N = vals.length - 1, r1 = (vals[N] / vals[Math.max(0, N - 250)] - 1) * 100, r3 = (vals[N] / vals[Math.max(0, N - 63)] - 1) * 100;
  let sq = 0; for (let i = 1; i <= N; i++) { const d = Math.log(vals[i] / vals[i - 1]); sq += d * d; }
  $('#btArea').innerHTML = `<div style="height:180px;display:flex;align-items:center">${spark(vals, r1 >= 0, 170)}</div>`;
  $('#bt3').innerHTML = `<span class="${cls(r3)}">${pct(r3)}</span>`; $('#bt1').innerHTML = `<span class="${cls(r1)}">${pct(r1)}</span>`;
  $('#btv').textContent = (Math.sqrt(sq / N * 252) * 100).toFixed(1) + '%';
}

/* ------------------------------------------------------------------ revenue, account, docs */
function viewRevenue() {
  const p = P();
  return `<section class="page"><div class="wrap">${pageHead(t('rv.t'), t('rv.lead'))}${needServer()}
    <div class="statgrid">${['rv.indexes', 'rv.calls', 'rv.addrs', 'rv.launches', 'rv.vol', 'rv.collected'].map(k => `<div class="panel"><span>${t(k)}</span><b data-st="${k}">—</b></div>`).join('')}</div>
    <div class="panel flush"><div class="ph pad"><h2>${t('rv.fees')}</h2></div><div class="scroll"><table class="tbl"><thead><tr><th>${t('rv.item')}</th><th>${t('rv.fee')}</th><th>${t('rv.who')}</th></tr></thead><tbody>
      <tr><td>${t('rv.f1')}</td><td>${launchFee()} BNB</td><td>${t('rv.w1')}</td></tr>
      <tr><td>${t('rv.f6')}</td><td>1%</td><td>${t('rv.w2')}</td></tr>
      <tr><td>${t('rv.f2')}</td><td>0.3%</td><td>${t('rv.w1')}</td></tr>
      <tr><td>${t('rv.f3')}</td><td>${t('free')}</td><td>${t('rv.w3')}</td></tr>
      <tr><td>${t('rv.f4')}</td><td>${t('free')}</td><td>${t('rv.w3')}</td></tr>
    </tbody></table></div></div></div></section>`;
}
async function fillRevenue() {
  if (!S.api) return;
  try {
    const s = await api('/api/stats'), u = v => s.bnbUsd ? ` <small class="dim2">${usdShort(v * s.bnbUsd)}</small>` : '';
    const v = { 'rv.indexes': s.indexes, 'rv.calls': s.calls, 'rv.addrs': s.addresses, 'rv.launches': s.launches, 'rv.vol': usdShort(s.volUsd || 0), 'rv.collected': fmt(s.launchFeesBNB || 0, 3) + ' BNB' + u(s.launchFeesBNB || 0) };
    $$('[data-st]').forEach(el => el.innerHTML = v[el.dataset.st]);
  } catch {}
}
const viewHoldings = () => `<section class="page"><div class="wrap">${pageHead(t('h.t'), t('h.lead'))}<div id="hBody"></div></div></section>`;
const connectPanel = () => `<div class="panel center"><p class="note2">${t('h.need')}</p><button class="big" data-connect style="max-width:320px;margin:10px auto 0">${t('connect')} <span class="arr">↗</span></button></div>`;
async function fillHoldings() {
  const b = $('#hBody'); if (!b) return;
  if (!wallet) { b.innerHTML = connectPanel(); return; }
  const C = CH(), want = C.id ? '0x' + C.id.toString(16) : '0x38', netName = C.name || 'BNB Smart Chain';
  let chain = null, bal = null, toks = [];
  try { chain = await eth().request({ method: 'eth_chainId' }); } catch {}
  try { if (C.rpc) { const pr = await readProvider(), E = await loadEthers(); bal = +E.formatEther(await pr.getBalance(wallet)); } else if (chain === want) bal = parseInt(await eth().request({ method: 'eth_getBalance', params: [wallet, 'latest'] }), 16) / 1e18; } catch {}
  let mine = [];
  if (S.api) { try { mine = await api('/api/calls?address=' + wallet); } catch {} }
  if (S.api && C.launchpad) {
    try {
      const list = await api('/api/launches?trader=' + wallet), E = await loadEthers(), pr = await readProvider();
      const bals = await Promise.all(list.map(k => new E.Contract(k.token, window.SHAO_ABI.erc20, pr).balanceOf(wallet).then(v => +E.formatEther(v)).catch(() => 0)));
      toks = list.map((k, i) => ({ ...k, bal: bals[i] })).filter(k => k.bal > 0 || k.creator === wallet.toLowerCase());
    } catch {}
  }
  const myIx = S.indexes.filter(i => i.creator === wallet.toLowerCase());
  if (!$('#hBody')) return;
  $('#hBody').innerHTML = `
    <div class="statgrid">
      <div class="panel"><span>${t('h.bnb')}</span><b>${bal == null ? '—' : fmt(bal, 4)}</b></div>
      <div class="panel"><span>${t('h.net')}</span><b style="font-size:16px">${chain === want ? esc(netName) : `<span class="warn2">${t('h.wrong')}</span>`}</b>${chain !== want ? `<button class="btn btn-dark sm" data-switch style="margin-top:8px">${t('h.switch2', esc(netName))}</button>` : ''}</div>
      <div class="panel"><span>${t('h.myidx')}</span><b>${myIx.length}</b></div>
      <div class="panel"><span>${t('h.mycalls')}</span><b>${mine.length}</b></div>
    </div>
    <h2 class="h2">${t('h.toks')}</h2>${toks.length ? `<div class="panel flush"><div class="scroll"><table class="tbl"><thead><tr><th>${t('col.name')}</th><th class="r">${t('h.amount')}</th><th class="r">${t('h.value')}</th><th class="r">${t('lp.aboveK')}</th></tr></thead><tbody>
      ${toks.map(k => `<tr><td><a class="as" href="#token-${k.token}"><span class="tkimg sm">${k.img ? `<img src="${esc(k.img)}" alt="">` : `<span>${esc(k.symbol.slice(0, 2))}</span>`}</span><div><div>${esc(k.name)}</div><div class="sub mono">$${esc(k.symbol)}${k.creator === wallet.toLowerCase() ? ' · ' + t('h.created') : ''}</div></div></a></td>
        <td class="r">${fmt(k.bal, 0)}</td><td class="r">${k.priceUsd ? usdShort(k.bal * k.priceUsd) : fmt(k.bal * k.price, 4) + ' ' + esc(k.stockSym)}</td><td class="r"><span class="${cls(k.aboveFloor)}">${pct(k.aboveFloor)}</span></td></tr>`).join('')}
      </tbody></table></div></div>` : `<div class="empty">${C.launchpad ? t('h.noToks') : t('lp.off')}</div>`}
    <h2 class="h2">${t('h.myidx')}</h2><div class="grid3">${myIx.map(indexCard).join('') || `<div class="empty">${t('h.none')}</div>`}</div>
    <h2 class="h2">${t('h.mycalls')}</h2><div class="panel flush">${callsTable(mine, false)}</div>`;
}
function viewWatch() {
  const w = watch(), st = w.filter(k => k.startsWith('stock:')).map(k => SB[k.slice(6)]).filter(Boolean), ix = w.filter(k => k.startsWith('index:')).map(k => ixById(k.slice(6))).filter(Boolean);
  return `<section class="page"><div class="wrap">${pageHead(t('w.t'), t('w.lead'))}
    ${!st.length && !ix.length ? `<div class="panel center"><p class="note2">${t('w.none')}</p><a class="btn btn-dark" href="#markets">${t('mk.page')}</a></div>` : ''}
    ${ix.length ? `<div class="grid3" style="margin-bottom:24px">${ix.map(indexCard).join('')}</div>` : ''}
    ${st.length ? `<div class="panel flush"><div class="scroll"><table class="tbl"><tbody>${st.map(s => `<tr><td class="st">${starBtn('stock:' + s.id)}</td><td><a class="as" href="#stock-${s.id}">${logo(s)}<div><div>${esc(L(s.name))}</div><div class="sub">${codeLabel(s)} · ${L(MKT_LABEL[s.mkt])}</div></div></a></td><td class="r">${qp(s.id)}</td><td class="r dim3" data-qu="${s.id}">$${fmt(usd(s.id, q(s.id).p))}</td><td class="r">${qc(s.id)}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
  </div></section>`;
}
const viewMyCalls = () => `<section class="page"><div class="wrap">${pageHead(t('my.t'), t('my.lead'), `<button class="btn btn-light big2" data-makecall>${t('makeCall')}</button>`)}<div id="myBody"></div></div></section>`;
async function fillMyCalls() {
  const b = $('#myBody'); if (!b) return;
  if (!wallet) { b.innerHTML = connectPanel(); return; }
  let mine = []; if (S.api) { try { mine = await api('/api/calls?address=' + wallet); } catch {} }
  if ($('#myBody')) $('#myBody').innerHTML = needServer() + `<div class="panel flush">${callsTable(mine, false)}</div>`;
}
function viewDocs(k) {
  const doc = DOCS[k]; if (!doc) return viewHome();
  const [title, secs] = doc[lang] || doc.en;
  return `<section class="page"><div class="wrap docs">
    <nav class="docnav">${Object.keys(DOCS).map(d => `<a href="#docs-${d}" class="${d === k ? 'on' : ''}">${(DOCS[d][lang] || DOCS[d].en)[0]}</a>`).join('')}</nav>
    <article class="panel doc"><h1>${title}</h1>${secs.map(([h, p]) => `<h2>${h}</h2><p>${p}</p>`).join('')}
      ${k === 'contracts' ? `<div class="kv" style="margin-top:16px"><div><span>${t('dc.net')}</span><b>${esc(CH().name || '—')}</b></div><div><span>${t('dc.lp')}</span><b class="mono" style="font-size:12px">${CH().launchpad ? linkOr(explorerAddr(CH().launchpad), CH().launchpad) : t('dc.none')}</b></div><div><span>${t('dc.br')}</span><b class="mono" style="font-size:12px">${CH().basketRouter ? linkOr(explorerAddr(CH().basketRouter), CH().basketRouter) : t('dc.none')}</b></div></div>` : ''}</article>
  </div></section>`;
}

/* ------------------------------------------------------------------ generic line chart */
// pts: [[label, value]]; split: index where the solid line starts (0 = all solid, -1 = all dashed)
/* Charts use TradingView Lightweight Charts (Apache-2.0, vendor/lightweight-charts.js), loaded on first use;
   the plain SVG chart below stays as the fallback if the library can't load. */
let lwcP = null;
const loadLwc = () => lwcP ||= new Promise((ok, bad) => {
  if (window.LightweightCharts) return ok(window.LightweightCharts);
  const s = document.createElement('script'); s.src = 'vendor/lightweight-charts.js';
  s.onload = () => ok(window.LightweightCharts); s.onerror = () => { lwcP = null; bad(new Error('lwc')); };
  document.head.appendChild(s);
});
function lineChart(el, pts, o = {}) {
  if (pts.length < 2) { if (el._lwc) { el._lwc.remove(); el._lwc = null; } return svgChart(el, pts, o); }
  const n = (el._n = (el._n || 0) + 1);
  loadLwc().then(LW => { if (n === el._n && el.isConnected) tvChart(LW, el, pts, o); }, () => svgChart(el, pts, o));
}
function tvChart(LW, el, pts, { split = 0, fv = v => fmt(v), fx = x => x } = {}) {
  if (el._ro) { el._ro.disconnect(); el._ro = null; }
  if (el._lwc) { el._lwc.remove(); el._lwc = null; }
  el.innerHTML = '';
  const cs = getComputedStyle(el), css = k => cs.getPropertyValue(k).trim();
  const ms = typeof pts[0][0] === 'number';
  // times must be unique and increasing: ms timestamps become seconds, nudged forward when two trades share one
  let last = -Infinity;
  const data = pts.map(([x, v]) => { let tm = x; if (ms) { tm = Math.max(Math.floor(x / 1000), last + 1); last = tm; } return { time: tm, value: v }; });
  const back = new Map(data.map((d, i) => [String(d.time), pts[i][0]]));
  const key = tm => typeof tm === 'object' ? `${tm.year}-${String(tm.month).padStart(2, '0')}-${String(tm.day).padStart(2, '0')}` : String(tm);
  const label = (tm, full) => { const x = back.get(key(tm)); return x != null ? fx(x, full) : ms ? fx(tm * 1000, full) : key(tm); };
  const vals = pts.map(p => p[1]), up = vals[vals.length - 1] >= vals[0];
  const col = css(up ? '--up' : '--down') || (up ? '#e0464e' : '#1a7f4b'), txt = cs.color || '#555', grid = 'rgba(128,128,128,.13)';
  const chart = LW.createChart(el, {
    autoSize: true,
    layout: { background: { type: 'solid', color: 'rgba(0,0,0,0)' }, textColor: txt, fontSize: 11, fontFamily: cs.fontFamily, attributionLogo: true },
    grid: { vertLines: { color: grid }, horzLines: { color: grid } },
    rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.12, bottom: 0.08 } },
    timeScale: { borderVisible: false, fixLeftEdge: true, fixRightEdge: true, timeVisible: ms, secondsVisible: false, tickMarkFormatter: tm => label(tm, false) },
    crosshair: { mode: 0, vertLine: { labelBackgroundColor: '#2b1d33' }, horzLine: { labelBackgroundColor: '#2b1d33' } },
    localization: { timeFormatter: tm => label(tm, true), priceFormatter: fv },
    handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true }, handleScroll: true,
  });
  const pf = { type: 'custom', formatter: fv, minMove: 10 ** Math.min(-2, Math.floor(Math.log10(Math.min(...vals.filter(v => v > 0)) || 1)) - 3) };   // must be a power of ten
  const fill = (a) => col.startsWith('#') && col.length === 7 ? col + a : col;
  chart.addSeries(LW.AreaSeries, { lineVisible: false, topColor: fill('40'), bottomColor: fill('05'), lineColor: col, priceFormat: pf,
    crosshairMarkerVisible: false, lastValueVisible: false, priceLineVisible: false }).setData(data);
  const lo = Math.min(...vals), hi = Math.max(...vals);     // flat line (no trades yet): give the axis room so labels differ
  const flatAs = hi - lo < hi * 1e-6 ? { autoscaleInfoProvider: () => ({ priceRange: { minValue: hi * 0.5, maxValue: hi * 1.5 } }) } : {};
  let main = null;
  const line = (d, dashed) => { main = chart.addSeries(LW.LineSeries, { color: col, lineWidth: 2, lineStyle: dashed ? 2 : 0, priceFormat: pf,
    crosshairMarkerRadius: 4, lastValueVisible: !dashed || split < 0, priceLineVisible: !dashed || split < 0, priceLineStyle: 2, ...flatAs }); main.setData(d); };
  if (split > 0) { line(data.slice(0, split + 1), true); line(data.slice(split), false); }
  else line(data, split < 0);
  chart.timeScale().fitContent();
  el._lwc = chart;
  drawTools(LW, el, chart, main);
}
function svgChart(el, pts, { split = 0, fv = v => fmt(v), fx = x => x } = {}) {
  const draw = () => {
    const W = el.clientWidth, H = el.clientHeight; if (!W) return;
    if (pts.length < 2) { el.innerHTML = `<div class="empty" style="height:100%;display:grid;place-items:center">${t('chart.none')}</div>`; return; }
    const vals = pts.map(p => p[1]), min = Math.min(...vals), max = Math.max(...vals), pl = 8, pr = 64, pt = 14, pb = 26;
    const x = i => pl + i / (pts.length - 1) * (W - pl - pr), y = v => pt + (1 - (v - min) / ((max - min) || 1)) * (H - pt - pb);
    const up = vals[vals.length - 1] >= vals[0], col = up ? 'var(--up)' : 'var(--down)';
    const path = arr => 'M' + arr.map(([i, v]) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('L');
    const idx = vals.map((v, i) => [i, v]);
    const yt = [0, .25, .5, .75, 1].map(f => min + (max - min) * f);
    const xt = W < 520 ? [0, pts.length - 1] : [0, Math.floor(pts.length / 3), Math.floor(pts.length * 2 / 3), pts.length - 1];
    const line = split > 0 ? `<path d="${path(idx.slice(0, split + 1))}" fill="none" stroke="${col}" stroke-width="1.8" stroke-dasharray="5 4"/><path d="${path(idx.slice(split))}" fill="none" stroke="${col}" stroke-width="1.8"/>`
      : `<path d="${path(idx)}" fill="none" stroke="${col}" stroke-width="1.8" ${split < 0 ? 'stroke-dasharray="5 4"' : ''}/>`;
    el.innerHTML = `<svg width="${W}" height="${H}">
      ${yt.map(v => `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${W - pr + 8}" y="${y(v) + 4}" font-size="11" class="ax">${fv(v)}</text>`).join('')}
      ${xt.map(i => `<text x="${x(i)}" y="${H - 6}" font-size="11" class="ax" text-anchor="${i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'}">${fx(pts[i][0])}</text>`).join('')}
      <path d="${path(idx)}L${x(pts.length - 1)},${H - pb}L${x(0)},${H - pb}Z" fill="${up ? 'var(--up-fill)' : 'var(--down-fill)'}"/>${line}
      <g class="hv" style="display:none"><line class="hvl" y1="${pt}" y2="${H - pb}" stroke="#bbb"/><circle class="hvc" r="4" fill="${col}"/></g></svg><div class="tip" hidden></div>`;
    const svg = el.firstElementChild, hv = $('.hv', el), tip = $('.tip', el);
    svg.onpointermove = e => {
      const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(pts.length - 1, Math.round((e.clientX - r.left - pl) / (W - pl - pr) * (pts.length - 1))));
      hv.style.display = ''; $('.hvl', el).setAttribute('x1', x(i)); $('.hvl', el).setAttribute('x2', x(i));
      $('.hvc', el).setAttribute('cx', x(i)); $('.hvc', el).setAttribute('cy', y(vals[i]));
      tip.hidden = false; tip.textContent = `${fx(pts[i][0], true)} · ${fv(vals[i])}`; tip.style.left = Math.min(W - 170, Math.max(0, x(i) - 60)) + 'px';
    };
    svg.onpointerleave = () => { hv.style.display = 'none'; tip.hidden = true; };
  };
  draw();
  if (el._ro) el._ro.disconnect();
  el._ro = new ResizeObserver(draw); el._ro.observe(el);
}
const tinyNum = v => {                 // prices of new tokens: 0.0000000561 → 0.0₇561
  if (v == null || isNaN(v)) return '—';
  if (v === 0) return '0';
  if (v >= 1) return fmt(v, v >= 1000 ? 0 : 2);
  if (v >= 0.001) return v.toPrecision(3);
  const z = Math.floor(-Math.log10(v)) - 1, sub = String(z).split('').map(d => '₀₁₂₃₄₅₆₇₈₉'[d]).join('');
  return `0.0${sub}${Math.round(v * 10 ** (z + 3))}`;
};
const usdShort = v => v == null ? '—' : v >= 1e6 ? '$' + fmt(v / 1e6, 2) + 'M' : v >= 1e3 ? '$' + fmt(v / 1e3, 1) + 'K' : '$' + fmt(v, 0);
const timeShort = ms => new Date(ms).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', { timeZone: CN_TZ, month: 'short', day: 'numeric' }) + ' ' + cnTime(ms);
const sinceShort = ms => { const s = (Date.now() - ms) / 1000; return s < 60 ? t('t.s', Math.max(1, Math.floor(s))) : s < 3600 ? t('t.m', Math.floor(s / 60)) : s < 86400 ? t('t.h', Math.floor(s / 3600)) : t('t.d', Math.floor(s / 86400)); };

/* ------------------------------------------------------------------ on-chain plumbing */
let ethersP = null;
const loadEthers = () => ethersP ||= new Promise((ok, bad) => {
  if (window.ethers) return ok(window.ethers);
  const s = document.createElement('script'); s.src = 'vendor/ethers.umd.min.js';
  s.onload = () => ok(window.ethers); s.onerror = () => { ethersP = null; bad(new Error('ethers')); };
  document.head.appendChild(s);
});
/* Wallet choice: MetaMask first. Several extensions (Phantom among them) inject window.ethereum,
   and Phantom has no BNB Chain, so the provider is picked explicitly (EIP-6963, then the legacy list). */
const EIP6963 = [];
window.addEventListener('eip6963:announceProvider', e => { const d = e.detail; if (d && d.info && !EIP6963.some(x => x.info.uuid === d.info.uuid)) EIP6963.push(d); });
window.dispatchEvent(new Event('eip6963:requestProvider'));
function eth() {
  const mm = EIP6963.find(p => /^io\.metamask/.test(p.info.rdns));
  if (mm) return mm.provider;
  const w = window.ethereum;
  const list = w ? (Array.isArray(w.providers) && w.providers.length ? w.providers : [w]) : [];
  return list.find(p => p.isMetaMask && !p.isPhantom && !p.isRabby && !p.isBraveWallet)
    || list.find(p => !p.isPhantom)
    || (EIP6963.find(p => !/phantom/i.test(p.info.rdns)) || {}).provider
    || w || (EIP6963[0] || {}).provider || null;
}
const CH = () => S.chain || {};
const KNOWN_NETS = {
  56: { chainName: 'BNB Smart Chain', rpcUrls: ['https://bsc-dataseed.bnbchain.org'], blockExplorerUrls: ['https://bscscan.com'] },
  97: { chainName: 'BNB Smart Chain Testnet', rpcUrls: ['https://data-seed-prebsc-1-s1.bnbchain.org:8545'], blockExplorerUrls: ['https://testnet.bscscan.com'] },
};
async function ensureChain() {
  const C = CH(), want = '0x' + C.id.toString(16);
  const cur = await eth().request({ method: 'eth_chainId' });
  if (cur === want) return true;
  try { await eth().request({ method: 'wallet_switchEthereumChain', params: [{ chainId: want }] }); return true; }
  catch (e) {
    if (e.code !== 4902 && e?.data?.originalError?.code !== 4902) { toast(t('net.switch', C.name)); return false; }
    const base = KNOWN_NETS[C.id] || { chainName: C.name, rpcUrls: [C.rpc], blockExplorerUrls: C.explorer ? [C.explorer] : null };
    try { await eth().request({ method: 'wallet_addEthereumChain', params: [{ chainId: want, nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 }, ...base }] }); return true; }
    catch { toast(t('net.switch', C.name)); return false; }
  }
}
async function chainSigner(need = 'launchpad') {
  if (!S.api || !CH()[need]) { ncModal(); return null; }
  if (!(await connect())) return null;
  if (!(await ensureChain())) return null;
  const ethers = await loadEthers();
  return new ethers.BrowserProvider(eth()).getSigner();
}
async function readProvider() {
  const ethers = await loadEthers();
  return new ethers.JsonRpcProvider(CH().rpc, CH().id, { staticNetwork: true });
}
function txError(e) {
  if (e?.code === 'ACTION_REJECTED' || e?.code === 4001 || e?.info?.error?.code === 4001) return t('rejected');
  const name = e?.revert?.name || e?.reason;
  const map = { Slippage: 'err.slip', 'Too little received': 'err.slip', PoolExists: 'err.poolx', BadStock: 'err.stock', FeeTooLow: 'err.fee', Inactive: 'err.basket' };
  if (name && map[name]) return t(map[name]);
  if (e?.code === 'INSUFFICIENT_FUNDS' || /insufficient funds/i.test(e?.message || '')) return t('err.funds');
  return (e?.shortMessage || e?.message || String(e)).slice(0, 140);
}
const explorerTx = h => CH().explorer ? `${CH().explorer}/tx/${h}` : null;
const explorerAddr = a => CH().explorer ? `${CH().explorer}/address/${a}` : null;
const linkOr = (href, text) => href ? `<a href="${href}" target="_blank" rel="noopener">${text}</a>` : text;
function busy(btn, label) { if (!btn) return () => {}; const old = btn.innerHTML; btn.disabled = true; btn.textContent = label; return () => { btn.disabled = false; btn.innerHTML = old; }; }

/* launchpad maths: every launch is one PancakeSwap V3 position holding the whole supply, from the
   launch price (the floor) up. Bought tokens come out of it like a constant-product pool whose
   virtual stock reserve is SUPPLY x floor price; the pool fee is 1%. */
const P = () => CH().params;
const launchFee = () => P() ? P().launchFee : '0.005';
const cstock = id => (CH().stocks || []).find(s => s.id === id) || null;
const cstockAt = a => (CH().stocks || []).find(s => s.addr.toLowerCase() === String(a).toLowerCase()) || null;
const stockOpen = id => !CH().launchpad || !!(cstock(id) || {}).enabled;
// stocks shown for launching: every one opened on the contract. Those with no BNB market anywhere are marked:
// their tokens are bought with the stock token itself. The mark goes away by itself when a market appears.
const launchable = id => { if (!CH().launchpad || !(CH().stocks || []).length) return true; const c = cstock(id); return !!(c && c.enabled); };
const bnbBuyable = id => { const c = cstock(id); return !c || !!(c.route || c.ext); };
const LIDS = () => LAUNCH_IDS.filter(launchable);
const freshOut = (stockIn, floor) => { const v = 1e9 * floor, x = stockIn * 0.99; return 1e9 * x / (v + x); };
function encPath(E, tokens, fees) {
  const types = ['address'], vals = [tokens[0]];
  fees.forEach((f, i) => { types.push('uint24', 'address'); vals.push(f, tokens[i + 1]); });
  return E.solidityPacked(types, vals);
}
// BNB -> stock -> token (buy) and token -> stock -> BNB (sell) through PancakeSwap V3
function tokenPaths(E, d) {
  const cs = cstockAt(d.stockAddr); if (!cs || !cs.route) return null;
  const tk = [...cs.route.tokens, d.token], fs = [...cs.route.fees, 10000];
  return { buy: encPath(E, tk, fs), sell: encPath(E, [...tk].reverse(), [...fs].reverse()) };
}
async function quoteV3(path, amt) {
  const E = await loadEthers(), q = new E.Contract(CH().quoter, window.SHAO_ABI.quoter, await readProvider());
  const [out] = await q.quoteExactInput.staticCall(path, amt); return out;
}
/* Stock tokens that only trade on another venue (Uniswap V3, PancakeSwap V2) are bought there first,
   then swapped for the launched token on PancakeSwap: two transactions. Stock tokens with no market
   at all are paid directly. */
const EXT = { uni: { router: '0xB971eF87ede563556b2ED4b1C0b0019111Dd85d2', quoter: '0x78D78E420Da98ad378D7799bE8f4AF69033EB077', name: 'Uniswap' },
  v2: { router: '0x10ED43C718714eb63d5aA57B78B54704E256024E', name: 'PancakeSwap V2' },
  // Uniswap v4 on BNB Chain: Universal Router, v4 Quoter, Permit2
  v4: { router: '0x1906c1d672b88cd1b9ac7593301ca990f94eae07', quoter: '0x9f75dd27d6664c475b90e105573e550ff69437b0', permit2: '0x000000000022D473030F116dDEE9F6B43aC78BA3', name: 'Uniswap v4' } };
const V4Q_ABI = ['function quoteExactInputSingle(((address currency0, address currency1, uint24 fee, int24 tickSpacing, address hooks) poolKey, bool zeroForOne, uint128 exactAmount, bytes hookData) params) returns (uint256 amountOut, uint256 gasEstimate)'];
const ZERO = '0x0000000000000000000000000000000000000000';
const v4Key = x => ({ currency0: x.key[0], currency1: x.key[1], fee: x.key[2], tickSpacing: x.key[3], hooks: ZERO });
async function v4Quote(E, x, amt, sell) {
  const pr = await readProvider(), uq = new E.Contract(EXT.uni.quoter, window.SHAO_ABI.quoter, pr), vq = new E.Contract(EXT.v4.quoter, V4Q_ABI, pr);
  const [W, USDT, stock] = x.tokens, key = v4Key(x), usdt0 = key.currency0.toLowerCase() === USDT.toLowerCase();
  if (!sell) { const [u] = await uq.quoteExactInput.staticCall(encPath(E, [W, USDT], x.fees), amt);
    const [o] = await vq.quoteExactInputSingle.staticCall({ poolKey: key, zeroForOne: usdt0, exactAmount: u, hookData: '0x' }); return { out: o, mid: u }; }
  const [u] = await vq.quoteExactInputSingle.staticCall({ poolKey: key, zeroForOne: !usdt0, exactAmount: amt, hookData: '0x' });
  const [o] = await uq.quoteExactInput.staticCall(encPath(E, [USDT, W], x.fees), u); return { out: o, mid: u };
}
/* One Universal Router transaction. Buy: wrap BNB, BNB -> USDT on Uniswap V3, USDT -> stock in the v4 pool.
   Sell: stock -> USDT in the v4 pool (paid through Permit2), USDT -> WBNB on Uniswap V3, unwrap to BNB. */
async function v4Swap(E, x, amt, sell, signer, btn) {
  const X = EXT.v4, [W, USDT, stock] = x.tokens, key = v4Key(x), usdt0 = key.currency0.toLowerCase() === USDT.toLowerCase();
  const ab = E.AbiCoder.defaultAbiCoder(), THIS = '0x0000000000000000000000000000000000000002', BAL = 1n << 255n;
  const q = await v4Quote(E, x, amt, sell), min = q.out * 97n / 100n, midMin = q.mid * 97n / 100n;
  const swapP = (zfo, m) => ab.encode(['tuple(tuple(address,address,uint24,int24,address),bool,uint128,uint128,bytes)'], [[[key.currency0, key.currency1, key.fee, key.tickSpacing, ZERO], zfo, 0n, m, '0x']]);
  const ur = new E.Contract(X.router, ['function execute(bytes commands, bytes[] inputs, uint256 deadline) payable'], signer), dl = Math.floor(Date.now() / 1000) + 1200;
  if (!sell) {
    const v4in = ab.encode(['bytes', 'bytes[]'], ['0x0b060f', [ab.encode(['address', 'uint256', 'bool'], [USDT, BAL, false]), swapP(usdt0, min), ab.encode(['address', 'uint256'], [stock, min])]]);
    btn.textContent = t('lp.confirm');
    const tx = await ur.execute('0x0b0010', [ab.encode(['address', 'uint256'], [THIS, amt]), ab.encode(['address', 'uint256', 'uint256', 'bytes', 'bool'], [THIS, BAL, midMin, encPath(E, [W, USDT], x.fees), false]), v4in], dl, { value: amt });
    btn.textContent = t('lp.pending'); return tx.wait();
  }
  // selling pays the stock token through Permit2: approve Permit2 once, then let the router spend this amount
  const erc = new E.Contract(stock, window.SHAO_ABI.erc20, signer), p2 = new E.Contract(X.permit2, ['function allowance(address,address,address) view returns (uint160 amount, uint48 expiration, uint48 nonce)', 'function approve(address token, address spender, uint160 amount, uint48 expiration)'], signer);
  if ((await erc.allowance(wallet, X.permit2)) < amt) { btn.textContent = t('lp.approve'); await (await erc.approve(X.permit2, E.MaxUint256)).wait(); }
  const [al, exp] = await p2.allowance(wallet, stock, X.router);
  if (al < amt || Number(exp) < Date.now() / 1000 + 600) { btn.textContent = t('lp.approve'); await (await p2.approve(stock, X.router, amt, Math.floor(Date.now() / 1000) + 3600)).wait(); }
  const v4in = ab.encode(['bytes', 'bytes[]'], ['0x0b060e', [ab.encode(['address', 'uint256', 'bool'], [stock, amt, true]), swapP(!usdt0, midMin), ab.encode(['address', 'address', 'uint256'], [USDT, THIS, 0n])]]);
  btn.textContent = t('lp.confirm');
  const tx = await ur.execute('0x10000c', [v4in, ab.encode(['address', 'uint256', 'uint256', 'bytes', 'bool'], [THIS, BAL, min, encPath(E, [USDT, W], x.fees), false]), ab.encode(['address', 'uint256'], [wallet, min])], dl);
  btn.textContent = t('lp.pending'); return tx.wait();
}
const stkPaths = (E, d) => ({ buy: encPath(E, [d.stockAddr, d.token], [10000]), sell: encPath(E, [d.token, d.stockAddr], [10000]) });
async function extQuote(x, amt, sell) {
  const E = await loadEthers(); if (x.kind === 'v4') return (await v4Quote(E, x, amt, sell)).out;
  const pr = await readProvider(), tk = sell ? [...x.tokens].reverse() : x.tokens;
  if (x.kind === 'v2') { const a = await new E.Contract(EXT.v2.router, window.SHAO_ABI.v2Router, pr).getAmountsOut(amt, tk); return a[a.length - 1]; }
  const fs = sell ? [...x.fees].reverse() : x.fees;
  const [out] = await new E.Contract(EXT.uni.quoter, window.SHAO_ABI.quoter, pr).quoteExactInput.staticCall(encPath(E, tk, fs), amt); return out;
}
// how a trade on this token is paid: 'bnb' (one PancakeSwap swap), 'ext' (two steps), 'stk' (in the stock token)
function payModes(d) { const cs = cstockAt(d.stockAddr) || {}; return [cs.route ? 'bnb' : cs.ext ? 'ext' : null, 'stk'].filter(Boolean); }
function payMode(d) { const m = payModes(d); if (!m.includes(tk.pay)) tk.pay = m[0]; return tk.pay; }
async function tradeQuote(E, d, amt) {
  const m = payMode(d), cs = cstockAt(d.stockAddr) || {}, buy = tk.side === 'buy';
  if (m === 'bnb') { const ps = tokenPaths(E, d); return quoteV3(buy ? ps.buy : ps.sell, amt); }
  const sp = stkPaths(E, d);
  if (m === 'stk') return quoteV3(buy ? sp.buy : sp.sell, amt);
  if (buy) return quoteV3(sp.buy, await extQuote(cs.ext, amt, false));
  return extQuote(cs.ext, await quoteV3(sp.sell, amt), true);
}

/* ------------------------------------------------------------------ share */
function shareBtns(kind, id, text) {
  if (!S.api) return '';
  const link = `${location.origin}/s/${kind}/${id}`;
  return `<span class="share"><a class="btn btn-out sm" target="_blank" rel="noopener" href="https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(link)}">${t('sh.x')}</a><button class="btn btn-out sm" data-copy="${esc(link)}">${t('sh.copy')}</button></span>`;
}

/* ------------------------------------------------------------------ rules & risks: one in-app page built from the docs */
function viewRules() {
  const Z = o => L(o), d = k => DOCS[k] ? (DOCS[k][lang] || DOCS[k].en) : ['', []];
  const ul = rows => `<ul class="rk-ul">${rows.map(([h, p]) => `<li><b>${h}:</b> ${p}</li>`).join('')}</ul>`;
  const isRisk = h => /risk|风险/i.test(h);
  const [rT, rS] = d('rules'), [fT, fS] = d('fees'), [aT, aS] = d('assets'), [cT, cS] = d('contracts'), [lT, lS] = d('launchpad');
  const risks = rS.filter(([h]) => isRisk(h)).concat(lS.filter(([h]) => isRisk(h)));
  return `<section class="page dev rk"><div class="wrap dev-w">
    <h1 class="dev-h">${rT}</h1>
    <p class="dev-lead">${Z({ zh: 'SHAO 如何计算指数、哪些资产可以买、费用怎么收、发射台和合约做什么，不做什么。', en: 'How SHAO calculates indexes, which assets can be bought, how fees are charged, and what the launchpad and contracts do and don\'t do.' })}</p>
    <div class="panel dev-p rk-p">
      <h2 class="rk-h">${aT}</h2>
      <table class="tbl dev-t rk-t"><thead><tr><th>${Z({ zh: '类型', en: 'Type' })}</th><th>${Z({ zh: '说明', en: 'What it is' })}</th></tr></thead>
        <tbody>${aS.map(([h, p]) => `<tr><td><b>${h}</b></td><td>${p}</td></tr>`).join('')}</tbody></table>

      <h2 class="rk-h">${Z({ zh: '指数如何计算', en: 'How indexes are calculated' })}</h2>
      ${ul(rS.filter(([h]) => !isRisk(h)))}

      <h2 class="rk-h">${fT}</h2>
      <table class="tbl dev-t rk-t"><thead><tr><th>${Z({ zh: '项目', en: 'Item' })}</th><th>${Z({ zh: '说明', en: 'Notes' })}</th></tr></thead>
        <tbody>${fS.map(([h, p]) => `<tr><td>${h}</td><td>${p}</td></tr>`).join('')}</tbody></table>

      <h2 class="rk-h">${cT}</h2>
      ${ul(cS.filter((_, i) => i))}

      <h2 class="rk-h">${lT}</h2>
      ${ul(lS.filter(([h]) => !isRisk(h)))}

      <h2 class="rk-h">${Z({ zh: '风险', en: 'Risks' })}</h2>
      <ul class="rk-ul">${risks.map(([, p]) => `<li>${p}</li>`).join('')}</ul>
      <p class="rk-more"><a href="docs.html?lang=${lang}#rules" target="_blank" rel="noopener">${Z({ zh: '完整文档', en: 'Full docs' })} ↗</a></p>
    </div>
  </div></section>`;
}

/* ------------------------------------------------------------------ verify: everything read live from BNB Chain in the visitor's browser */
// The contracts this site is built on. The server's config wins when it is set; these are the mainnet deploys.
const VERIFY_DEFAULT = { id: 56, launchpad: '0x51b0e11BE529383D714ebC567BBF50c9FbF1B712', block: 138558365, basketRouter: '0x55c67c9797e5268fBE98E511Ff1d94fDC87660C6' };
const VERIFY_RPC = { 56: ['https://bsc-rpc.publicnode.com', 'https://bsc-dataseed.bnbchain.org'], 97: ['https://bsc-testnet-rpc.publicnode.com'] };
const SRC_VERIFIED = true;    // launchpad and basket router sources verified on BscScan (Dec 2026)
const vf = { data: null, err: null, busy: false };
function vfConf() {
  const c = CH(), id = c.id || VERIFY_DEFAULT.id;
  const lp = c.launchpad || (id === 56 ? VERIFY_DEFAULT.launchpad : null);
  return { id, lp, br: c.basketRouter || (id === 56 ? VERIFY_DEFAULT.basketRouter : null), ex: c.explorer || (id === 97 ? 'https://testnet.bscscan.com' : 'https://bscscan.com') };
}
function viewVerify() {
  const Z = o => L(o), { lp } = vfConf();
  return `<section class="page dev vf"><div class="wrap dev-w">
    <h1 class="dev-h">${Z({ zh: '链上验证', en: 'Verify on chain' })}</h1>
    <p class="dev-lead">${Z({ zh: '这一页的数字不是我们写的：你的浏览器直接从 BNB Chain 公共节点读取合约。每一项都附 BscScan 链接，可以自己核对。', en: 'The numbers on this page are not typed by us: your browser reads the contracts straight from a public BNB Chain node. Every item links to BscScan so you can check it yourself.' })}</p>
    <div id="vfBody">${lp ? `<div class="panel dev-p"><p class="dim2">${Z({ zh: '正在读取 BNB Chain…', en: 'Reading BNB Chain…' })}</p></div>` : `<div class="panel dev-p"><p>${Z({ zh: '合约尚未部署。', en: 'Contracts are not deployed yet.' })}</p></div>`}</div>
  </div></section>`;
}
async function loadVerify() {
  const { id, lp, br } = vfConf();
  if (!lp || vf.busy) return;
  vf.busy = true;
  try {
    const ethers = await loadEthers();
    let p = null, head = 0;
    for (const url of VERIFY_RPC[id] || VERIFY_RPC[56]) {
      try { const q = new ethers.JsonRpcProvider(url, id, { staticNetwork: true }); head = await q.getBlockNumber(); p = q; break; } catch { /* next node */ }
    }
    if (!p) throw new Error('rpc');
    const A = window.SHAO_ABI;
    const L1 = new ethers.Contract(lp, [...A.launchpad, 'function owner() view returns (address)', 'function pendingOwner() view returns (address)'], p);
    const code = await p.getCode(lp);
    const [owner, pending, treasury, fee, npm, router, nTok] = await Promise.all([L1.owner(), L1.pendingOwner().catch(() => null), L1.treasury(), L1.launchFee(), L1.npm(), L1.router(), L1.tokenCount()]);
    const ids = Object.keys(CHAIN_STOCKS);
    const st = await Promise.all(ids.map(k => L1.stocks(CHAIN_STOCKS[k].addr).catch(() => [false, 0])));
    const stocks = ids.map((k, i) => ({ id: k, ...CHAIN_STOCKS[k], enabled: st[i][0], tick: Number(st[i][1]) })).filter(s => s.enabled);
    // every launch: the position NFT must belong to the launchpad
    const NPM = new ethers.Contract(npm, ['function ownerOf(uint256) view returns (address)'], p);
    const n = Math.min(Number(nTok), 50), toks = [];
    const addrs = await Promise.all([...Array(n)].map((_, i) => L1.allTokens(Number(nTok) - 1 - i)));
    const ls = await Promise.all(addrs.map(a => L1.launches(a)));
    const own = await Promise.all(ls.map(l => NPM.ownerOf(l.tokenId).catch(() => null)));
    const syms = await Promise.all(addrs.map(a => new ethers.Contract(a, A.token, p).symbol().catch(() => '?')));
    addrs.forEach((a, i) => toks.push({ addr: a, sym: syms[i], pos: String(ls[i].tokenId), pool: ls[i].pool, holder: own[i] }));
    let basket = null;
    if (br) {
      const B = new ethers.Contract(br, ['function owner() view returns (address)', 'function feeBps() view returns (uint256)', 'function treasury() view returns (address)'], p);
      const [bo, bf, bt] = await Promise.all([B.owner().catch(() => null), B.feeBps().catch(() => null), B.treasury().catch(() => null)]);
      basket = { addr: br, owner: bo, feeBps: bf == null ? null : Number(bf), treasury: bt, code: (await p.getCode(br)).length > 2 };
    }
    vf.data = { head, lp, codeSize: (code.length - 2) / 2, owner, pending, treasury, fee: ethers.formatEther(fee), npm, router, nTok: Number(nTok), stocks, toks, basket, lpLower: lp.toLowerCase() };
    vf.err = null; vf.at = Date.now(); vf.full = vf.full || Date.now();
  } catch (e) { vf.err = e.message || String(e); }
  vf.busy = false;
  if (route === 'verify') fillVerify();
}
function fillVerify() {
  const el = $('#vfBody'); if (!el) return;
  const Z = o => L(o), { ex } = vfConf(), d = vf.data;
  if (!d) { if (vf.err) el.innerHTML = `<div class="panel dev-p"><p>${Z({ zh: '暂时无法连接 BNB Chain 节点，请稍后刷新。', en: 'Could not reach a BNB Chain node right now. Refresh in a moment.' })}</p></div>`; return; }
  const A = (a, txt) => a ? `<span class="vf-addr"><a class="vf-a mono" href="${ex}/address/${a}" target="_blank" rel="noopener" title="BscScan">${txt || a}<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M7 17 17 7M8 7h9v9"/></svg></a>${txt ? '' : `<button class="vf-cp" data-cp="${a}" title="copy">${Z({ zh: '复制', en: 'Copy' })}</button>`}</span>` : '—';
  const ok = b => b ? '<span class="vf-ok">✓</span>' : '<span class="vf-no">✗</span>';
  const k = s => `<code class="dk">${esc(s)}</code>`;
  const zero = '0x0000000000000000000000000000000000000000';
  const PANCAKE = { '0x46a15b0b27311cedf172ab29e4f4766fbe7f4364': 'PancakeSwap V3 NonfungiblePositionManager', '0x1b81d678ffb9c0263b24a97847620c99d213eb14': 'PancakeSwap V3 SwapRouter' };
  const nameOf = a => PANCAKE[a.toLowerCase()] || '';
  const susd = s => { const r = (CH().stocks || []).find(x => x.addr && x.addr.toLowerCase() === s.addr.toLowerCase()); return r && r.usd; };
  const locked = d.toks.filter(t => t.holder && t.holder.toLowerCase() === d.lpLower).length;
  el.innerHTML = `
    <div class="vf-head"><span class="vf-live"><span class="vf-dot vf-pulse"></span>LIVE</span> <span>BNB Chain · ${Z({ zh: '区块', en: 'block' })} <a class="vf-a mono" id="vfBlock" href="${ex}/block/${d.head}" target="_blank" rel="noopener">#${fmt(d.head, 0)}</a></span> <span class="dim2" id="vfAgo"></span> · <button class="lnk" id="vfReload">${Z({ zh: '重新读取', en: 'Read again' })}</button></div>

    <div class="panel dev-p"><h2>1. ${Z({ zh: '合约', en: 'Contracts' })}</h2>
      <table class="tbl dev-t"><tbody>
        <tr><td>ShaoStockLaunchpad</td><td class="r">${A(d.lp)}</td></tr>
        <tr><td>${Z({ zh: '已部署字节码', en: 'Deployed bytecode' })}</td><td class="r">${ok(d.codeSize > 0)} ${fmt(d.codeSize, 0)} bytes</td></tr>
        <tr><td>${Z({ zh: 'BscScan 源码验证', en: 'Source verified on BscScan' })}</td><td class="r">${SRC_VERIFIED ? `${ok(true)} <a href="${ex}/address/${d.lp}#code" target="_blank" rel="noopener">${Z({ zh: '查看源码', en: 'Read the code' })}</a>` : `<span class="vf-wait">${Z({ zh: '进行中', en: 'In progress' })}</span>`}</td></tr>
        <tr><td>${Z({ zh: '管理员 (owner)', en: 'Admin (owner)' })}</td><td class="r">${A(d.owner)}${d.pending && d.pending !== zero ? `<br><small>${Z({ zh: '待接收：', en: 'Pending: ' })}${A(d.pending)}</small>` : ''}</td></tr>
        <tr><td>${Z({ zh: '金库', en: 'Treasury' })}</td><td class="r">${A(d.treasury)}</td></tr>
        <tr><td>${Z({ zh: '发射费', en: 'Launch fee' })}</td><td class="r">${d.fee} BNB <small class="dim2">(${Z({ zh: '合约上限 0.05', en: 'contract cap 0.05' })})</small></td></tr>
        <tr><td>${Z({ zh: '流动性仓位管理器', en: 'Position manager' })}</td><td class="r">${A(d.npm)}<br><small>${ok(!!nameOf(d.npm))} ${nameOf(d.npm) || Z({ zh: '不是 PancakeSwap 官方地址', en: 'not the official PancakeSwap address' })}</small></td></tr>
        <tr><td>${Z({ zh: '交易路由', en: 'Swap router' })}</td><td class="r">${A(d.router)}<br><small>${ok(!!nameOf(d.router))} ${nameOf(d.router) || Z({ zh: '不是 PancakeSwap 官方地址', en: 'not the official PancakeSwap address' })}</small></td></tr>
        ${d.basket ? `<tr><td>ShaoBasketRouter</td><td class="r">${A(d.basket.addr)}${d.basket.feeBps != null ? `<br><small>${Z({ zh: '篮子费', en: 'Basket fee' })} ${(d.basket.feeBps / 100).toFixed(2)}% · ${Z({ zh: '上限 1%', en: 'cap 1%' })}</small>` : ''}${SRC_VERIFIED ? `<br><small>${ok(true)} <a class="vf-a" href="${ex}/address/${d.basket.addr}#code" target="_blank" rel="noopener">${Z({ zh: 'BscScan 源码已验证', en: 'Source verified on BscScan' })}</a></small>` : ''}</td></tr>` : ''}
      </tbody></table>
    </div>

    <div class="panel dev-p"><h2>2. ${Z({ zh: '开放发射的股票代币', en: 'Stock tokens open for launches' })} <small>(${d.stocks.length})</small></h2>
      ${d.stocks.length ? `<table class="tbl dev-t vf-t"><thead><tr><th>${Z({ zh: '股票代币', en: 'Stock token' })}</th><th>${Z({ zh: '发行方', en: 'Issuer' })}</th><th class="r">${Z({ zh: '起始 tick', en: 'Start tick' })}</th><th class="r">${Z({ zh: '起始市值', en: 'Start FDV' })}</th></tr></thead><tbody>
        ${d.stocks.map(s => { const u = susd(s), fdv = u ? 1e9 * Math.pow(1.0001, s.tick) * u : null; return `<tr><td>${A(s.addr, `<b>${esc(s.sym)}</b>`)}</td><td>${esc(s.issuer)}</td><td class="r mono">${s.tick}</td><td class="r">${fdv ? '≈ ' + usdShort(fdv) : '—'}</td></tr>`; }).join('')}
      </tbody></table>
      <p>${Z({ zh: '起始市值按该股票代币当前价格换算，会随股价变动。', en: 'Start FDV uses the stock token\'s current price, so it moves with the share price.' })} ${k('stocks(address)')}</p>` : `<p>${Z({ zh: '还没有开放的股票代币。', en: 'No stock tokens open yet.' })}</p>`}
    </div>

    <div class="panel dev-p"><h2>3. ${Z({ zh: '流动性锁定', en: 'Locked liquidity' })} <small>(${d.nTok} ${Z({ zh: '个发射', en: 'launches' })})</small></h2>
      <p>${Z({ zh: '每个代币的全部流动性是一个 PancakeSwap V3 仓位 NFT。下面逐个读取它现在的持有人：必须是发射台合约本身。', en: 'All of each token\'s liquidity is one PancakeSwap V3 position NFT. Below, each one\'s current holder is read live: it must be the launchpad contract itself.' })}</p>
      ${d.toks.length ? `<p><b>${locked} / ${d.toks.length}</b> ${Z({ zh: '个仓位由发射台持有', en: 'positions held by the launchpad' })} ${ok(locked === d.toks.length)}</p>
      <table class="tbl dev-t vf-t"><thead><tr><th>${Z({ zh: '代币', en: 'Token' })}</th><th>${Z({ zh: '仓位 NFT', en: 'Position NFT' })}</th><th class="r">${Z({ zh: '持有人', en: 'Holder' })}</th></tr></thead><tbody>
        ${d.toks.map(t => `<tr><td><a href="#token-${t.addr}">${esc(t.sym)}</a> ${A(t.addr, shortAddr(t.addr))}</td><td class="mono"><a href="${ex}/token/${d.npm}?a=${t.pos}" target="_blank" rel="noopener">#${t.pos}</a></td><td class="r">${ok(t.holder && t.holder.toLowerCase() === d.lpLower)} ${t.holder && t.holder.toLowerCase() === d.lpLower ? Z({ zh: '发射台', en: 'Launchpad' }) : A(t.holder, shortAddr(t.holder || ''))}</td></tr>`).join('')}
      </tbody></table>` : `<p class="dim2">${Z({ zh: '还没有发射。第一个代币发射后，这里会显示它的仓位。', en: 'No launches yet. Once the first token launches its position shows up here.' })}</p>`}
    </div>

    <div class="panel dev-p"><h2>4. ${Z({ zh: '合约能做什么，不能做什么', en: 'What the contracts can and can\'t do' })}</h2>
      <ul class="rk-ul vf-ul">
        <li>${ok(true)} ${Z({ zh: '每个代币固定总量 1,000,000,000，没有 owner、增发、税或黑名单。', en: 'Every token has a fixed supply of 1,000,000,000, with no owner, mint, tax or blacklist.' })}</li>
        <li>${ok(true)} ${Z({ zh: '全部供应在第一个区块就进了池子：没有预留给团队的代币。', en: 'The whole supply goes into the pool in the first block: no tokens set aside for the team.' })}</li>
        <li>${ok(true)} ${Z({ zh: '发射台没有转出、减少或销毁仓位 NFT 的函数，管理员也拿不走流动性。', en: 'The launchpad has no function that moves, shrinks or burns a position NFT, so not even the admin can take the liquidity.' })}</li>
        <li>${ok(true)} ${Z({ zh: '池子手续费 1%，PancakeSwap 目前拿走其中 32%，剩下的 0.68% 任何人都可以调用', en: 'The pool fee is 1%; PancakeSwap currently keeps 32% of it, and the remaining 0.68% can be collected by anyone through' })} ${k('collect(token)')}${Z({ zh: '领取，50% 给创建者，50% 给金库。', en: ', split 50% to the creator and 50% to the treasury.' })}</li>
        <li><span class="vf-wait">!</span> ${Z({ zh: '管理员可以：开放或关闭新的股票代币、修改发射费（最高 0.05 BNB）、更换金库地址。这些只影响以后的发射，不影响已发射的代币。', en: 'The admin can: open or close stock tokens for new launches, change the launch fee (max 0.05 BNB), change the treasury address. These only affect future launches, not tokens already launched.' })}</li>
        <li><span class="vf-wait">!</span> ${Z({ zh: '合约未经第三方审计。股票代币由第三方（bStocks、Ondo）发行，其价格与流动性不受 SHAO 控制。', en: 'The contracts are not audited by a third party. Stock tokens are issued by third parties (bStocks, Ondo); SHAO does not control their price or liquidity.' })}</li>
      </ul>
      <p class="rk-more"><a href="#rules">${Z({ zh: '规则与风险', en: 'Rules & risks' })}</a> · <a href="#developers">${Z({ zh: '开发者', en: 'Developers' })}</a></p>
    </div>`;
  const b = $('#vfReload'); if (b) b.onclick = () => { b.disabled = true; loadVerify(); };
  el.querySelectorAll('[data-cp]').forEach(x => x.onclick = () => { navigator.clipboard?.writeText(x.dataset.cp).catch(() => {}); const o = x.textContent; x.textContent = '✓'; setTimeout(() => { x.textContent = o; }, 1200); });
  vfTick();
}
// the block number keeps moving while the page is open; the full read repeats every minute
function vfTick() {
  clearTimeout(vf.timer);
  if (route !== 'verify' || !vf.data) return;
  vf.timer = setTimeout(async () => {
    if (route !== 'verify') return;
    if (document.hidden) return vfTick();
    try {
      if (Date.now() - (vf.full || 0) > 60e3) { vf.full = Date.now(); await loadVerify(); return; }
      const r = await fetch((VERIFY_RPC[vfConf().id] || VERIFY_RPC[56])[0], { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}' });
      const n = parseInt((await r.json()).result, 16), a = $('#vfBlock');
      if (n && a) { vf.data.head = n; a.textContent = '#' + fmt(n, 0); a.href = vfConf().ex + '/block/' + n; a.classList.remove('vf-flash'); void a.offsetWidth; a.classList.add('vf-flash'); vf.at = Date.now(); }
    } catch { /* try again next tick */ }
    vfTick();
  }, 3000);
  const ago = $('#vfAgo'); if (ago) ago.textContent = vf.at ? Z0({ zh: `${Math.max(0, Math.round((Date.now() - vf.at) / 1000))} 秒前更新`, en: `updated ${Math.max(0, Math.round((Date.now() - vf.at) / 1000))}s ago` }) : '';
}
const Z0 = o => L(o);

/* ------------------------------------------------------------------ developers: how to index SHAO launches */
const TOPIC = {
  Launched: '0x33cedcd0a860279a2f636af5a732149bad9a0dcf305a5b17c0da91f8d4a79b7a',
  FeesCollected: '0x7169048ac0fa5092b61a37205ccfd5269382afea33491901921d313ebb0d6b8c',
  StockSet: '0x3d5f97d6e9a63c5193ee73cc14675c97aa2d089d323891e58c2a0e4fb1a89be4',
  Swap: '0x19b47279256b2a23a1665c810c8d55a1758940ee09377d4f8d26497a3577dc83',
  Bought: '0x279c87c41482c54ceac5b8009b631fbd825f4ca5c0d041645d0d4ddf016d6f42',
  Sold: '0xa60198fe79d8aace02b6fa0435260d0b2e122e65b50b6b55acca4e62a5b8e8af',
};
function viewDevelopers() {
  const c = CH(), ex = c.explorer || 'https://bscscan.com', Z = o => L(o);
  const addr = a => a ? `<a class="mono" href="${ex}/address/${a}" target="_blank" rel="noopener">${a}</a>` : `<span class="dim2">${Z({ zh: '尚未部署', en: 'Not deployed yet' })}</span>`;
  const code = s => `<pre class="dcode">${esc(s)}</pre>`;
  const k = s => `<code class="dk">${esc(s)}</code>`;
  const base = location.origin;
  return `<section class="page dev"><div class="wrap dev-w">
    <h1 class="dev-h">${Z({ zh: '索引 SHAO 发射的代币', en: 'Index SHAO launches' })}</h1>
    <p class="dev-lead">${Z({ zh: '写给交易终端、钱包和数据服务商。SHAO 发射的每个代币都是 BNB Chain 上的标准 ERC-20，从第一笔成交起就在一个 PancakeSwap V3 池里交易，对手币是一只链上股票代币。下面的信息足够你带上名称、图片和社交链接收录它们。', en: 'For trading terminals, wallets and data providers. Every token launched on SHAO is a standard ERC-20 on BNB Chain that trades from its first block in a PancakeSwap V3 pool against an on-chain stock token. Everything below is enough to list them with name, logo and socials.' })}</p>

    <div class="panel dev-p"><h2>1. ${Z({ zh: '合约', en: 'Contracts' })} <small>(BNB Chain, chainId ${c.id || 56})</small></h2>
      <table class="tbl dev-t"><tbody>
        <tr><td>ShaoStockLaunchpad</td><td class="r">${addr(c.launchpad)}</td></tr>
        <tr><td>ShaoBasketRouter</td><td class="r">${addr(c.basketRouter)}</td></tr>
        <tr><td>DEX</td><td class="r">PancakeSwap V3 · 1% (tick spacing 200)</td></tr>
      </tbody></table>
      <p>${Z({ zh: '每次发射部署一个新的 ERC-20（18 位小数，固定总量 1,000,000,000，没有 owner、增发或税）。合约新建一个 代币/股票代币 1% 池，把全部供应放进一个单边仓位：下限是发射价，上限是价格区间顶端。仓位 NFT 由发射台合约持有，合约没有任何转出、减少或销毁它的函数。', en: 'Each launch deploys a fresh ERC-20 (18 decimals, fixed supply 1,000,000,000, no owner, no mint, no tax). The contract creates a new 1% TOKEN/STOCK pool and puts the whole supply into one single-sided position from the launch price to the top of the range. The launchpad contract holds the position NFT and has no function that moves, shrinks or burns it.' })}</p>
    </div>

    <div class="panel dev-p"><h2>2. ${Z({ zh: '新代币：Launched 事件', en: 'New tokens: the Launched event' })}</h2>
      ${code(`event Launched(
  address indexed token,
  address indexed creator,
  address indexed stock,   // tokenized stock the token is paired with
  address pool,            // PancakeSwap V3 pool, fee 10000
  uint256 tokenId,         // position NFT, held by the launchpad forever
  int24 floorTick,         // launch price, as stock per token: 1.0001^floorTick
  bool tokenIs0            // token is token0 of the pool
)
topic0 = ${TOPIC.Launched}`)}
      <p>${Z({ zh: '名称、代码和元数据 id 存在代币合约上：', en: 'Name, symbol and the metadata id live on the token contract:' })} ${k('name()')}, ${k('symbol()')}, ${k('metaURI()')} ${Z({ zh: '（"shao:" + 40 位十六进制）、', en: '("shao:" + 40 hex), ' })}${k('stock()')}. ${Z({ zh: '成交就是池子上的 PancakeSwap V3', en: 'Trades are the PancakeSwap V3' })} ${k('Swap')} ${Z({ zh: '事件', en: 'events on the pool' })} (topic0 ${k(TOPIC.Swap)})${Z({ zh: '。手续费领取会触发', en: '. Fee collection emits' })} ${k('FeesCollected')} (topic0 ${k(TOPIC.FeesCollected)}).</p>
      <p>${Z({ zh: '发射台上的只读方法：', en: 'Read-only helpers on the launchpad:' })} ${k('tokenCount()')}, ${k('allTokens(i)')}, ${k('launches(token)')}, ${k('stocks(stock)')}, ${k('launchFee()')}.</p>
    </div>

    <div class="panel dev-p"><h2>3. ${Z({ zh: '元数据 API：名称、图片和社交链接', en: 'Metadata API: name, logo and socials' })}</h2>
      <p>${Z({ zh: '公开，无需密钥，允许跨域（CORS）。', en: 'Public, no key, CORS open.' })}</p>
      <table class="tbl dev-t"><tbody>
        <tr><td>${k('GET /api/launch/<address>')}</td><td>${Z({ zh: '单个代币和它的成交记录。不是 SHAO 代币时返回 404。', en: 'One token and its trades. 404 if it is not a SHAO launch.' })}</td></tr>
        <tr><td>${k('GET /api/launches')}</td><td>${Z({ zh: '全部代币。', en: 'Every launch.' })}</td></tr>
        <tr><td>${k('GET /api/state')}</td><td>${Z({ zh: '网络、合约地址、开放的股票代币及其路由、BNB 价格。', en: 'Network, contract addresses, the stock tokens open for launches with their routes, and the BNB price.' })}</td></tr>
      </tbody></table>
      <p>${Z({ zh: '基础地址', en: 'Base URL' })} ${k(base)}. ${Z({ zh: '例子：', en: 'Example:' })} <a href="/api/launches" target="_blank" rel="noopener">/api/launches</a>. ${Z({ zh: '图片是 PNG / JPG / WebP，地址长期有效。', en: 'Images are PNG / JPG / WebP on a permanent URL.' })}</p>
      ${code(`{
  "token": "0x…",
  "name": "…",
  "symbol": "…",
  "creator": "0x…",
  "at": 1796053743000,
  "img": "/api/img/<id>",
  "desc": "…",
  "web": "https://…",
  "x": "https://x.com/…",
  "tg": "https://t.me/…",
  "stock": "alibaba",        // site id of the paired stock
  "stockSym": "BABAB",       "stockAddr": "0x…",
  "pool": "0x…",             // PancakeSwap V3 pool (1%)
  "price": 0.000000041,      // stock tokens per token
  "floor": 0.000000041,      // launch price; no liquidity of this launch below it
  "aboveFloor": 0,           // % above the floor
  "priceUsd": 0.0000052,     "mcapUsd": 5200
}`)}
    </div>

    <div class="panel dev-p"><h2>4. ${Z({ zh: '篮子路由', en: 'Basket router' })}</h2>
      <p>${Z({ zh: '指数篮子通过', en: 'Index baskets are bought and sold in one transaction through' })} ${k('ShaoBasketRouter')}${Z({ zh: ' 一笔交易买入或卖出，按权重换成链上股票代币。事件：', en: ', which swaps into the on-chain stock tokens by weight. Events:' })} ${k('Bought')} (topic0 ${k(TOPIC.Bought)}), ${k('Sold')} (topic0 ${k(TOPIC.Sold)}).</p>
    </div>

    <div class="panel dev-p"><h2>5. ${Z({ zh: '联系', en: 'Contact' })}</h2>
      <p>${Z({ zh: '想在你的终端里收录 SHAO 代币，或者需要别的 API？在 X 上私信', en: 'Listing SHAO launches on your terminal, or need something else in the API? Message' })} <a href="${X_URL}" target="_blank" rel="noopener">@${esc(CONFIG.xHandle)}</a>${Z({ zh: '。也可以在', en: ' on X. You can also browse every launch at' })} <a href="#launch">${location.host}/#launch</a>${Z({ zh: ' 浏览所有代币。', en: '.' })}</p>
    </div>
  </div></section>`;
}

/* ------------------------------------------------------------------ launchpad: list */
// Home: latest launches (real ones only; nothing is shown that is not on chain).
// SHAO coin card on the home hero: live price, market cap and volume, refreshed every 30 s
async function fillCoin() {
  const box = $('#heroCards'); if (!box || !S.api) return;
  let c = null; try { c = await api('/api/coin'); } catch {}
  if (!$('#heroCards') || !c || c.none || c.error) return;
  const sh = c.address.slice(0, 6) + '…' + c.address.slice(-4);
  box.innerHTML = `<div class="hcard coinc">
    <div class="t"><span class="hti cmk">芍</span><div class="htn"><b>${esc(c.name)} <span class="mono dim2">$${esc(c.symbol)}</span></b><small><i class="livedot"></i>${L({ zh: '已上线 · BNB Chain', en: 'Live · BNB Chain' })}</small></div></div>
    <div class="v"><span>$${tinyNum(c.priceUsd)}</span>${c.chg24 != null ? `<small class="${cls(c.chg24)}">${pct(c.chg24)} <span class="dim2">24h</span></small>` : ''}</div>
    <div class="cstats"><div><span>${L({ zh: '市值', en: 'Market cap' })}</span><b>${c.mcap != null ? usdShort(c.mcap) : '—'}</b></div>
      <div><span>${L({ zh: '24h 成交', en: '24h volume' })}</span><b>${usdShort(c.vol24 || 0)}</b></div>
      <div><span>${L({ zh: '流动性', en: 'Liquidity' })}</span><b>${c.liqUsd != null ? usdShort(c.liqUsd) : '—'}</b></div></div>
    <div class="cca"><span>CA</span><code>${sh}</code><button data-copy="${esc(c.address)}">${L({ zh: '复制', en: 'Copy' })}</button></div>
    <a class="btn btn-dark sm cbuy" href="${esc(c.url)}" target="_blank" rel="noopener">${L({ zh: '查看行情', en: 'View chart' })} ↗</a>
  </div>`;
  clearTimeout(fillCoin.t); fillCoin.t = setTimeout(() => route === 'home' ? fillCoin() : 0, 30000);
}
async function fillHome() {
  fillCoin();
  const box = $('#homeLaunches'); if (!box) return;
  let list = [];
  if (S.api && CH().launchpad) { try { list = await api('/api/launches'); } catch {} }
  if (!$('#homeLaunches')) return;
  $('#hlCount').textContent = CH().launchpad ? String(list.length) : '0';
  list = [...list].sort((a, b) => b.at - a.at);
  box.innerHTML = list.length ? `<div class="grid3">${list.slice(0, 6).map(tokenCard).join('')}</div>`
    : `<div class="live-empty"><span class="pix-dot"></span><p>${CH().launchpad ? t('live.none') : t('live.off')}</p><a class="btn btn-dark sm" href="#launch">${t('st.launch')} ↗</a></div>`;
}

const lt = { tab: 'new', list: null, stock: '' };
function tokenCard(k) {
  const img = k.img ? `<img src="${esc(k.img)}" alt="">` : `<span>${esc(k.symbol.slice(0, 2))}</span>`;
  return `<a class="tkcard" href="#token-${k.token}">
    <div class="tkimg">${img}</div>
    <div class="tkb"><div class="tkn"><b>${esc(k.name)}</b><span class="mono">$${esc(k.symbol)}</span></div>
      <div class="tkd">${esc(k.desc || '').slice(0, 90)}</div>
      <div class="tkm"><span>${t('lp.mcap')} <b>${k.mcapUsd != null ? usdShort(k.mcapUsd) : fmt(k.mcap, 2) + ' ' + esc(k.stockSym)}</b></span>${k.c24 != null ? `<span class="${cls(k.c24)}">${pct(k.c24)}</span>` : ''}<span class="dim3">${sinceShort(k.at)}</span></div>
      <div class="tkf"><span>${t('lp.above', `<b class="${cls(k.aboveFloor)}">${pct(k.aboveFloor)}</b>`)}</span>${k.stock && SB[k.stock] ? `<span class="tks">${logo(SB[k.stock])}<span class="mono">${esc(k.stockSym || L(SB[k.stock].name))}</span></span>` : ''}</div></div>
  </a>`;
}
async function renderTokenList() {
  const box = $('#tkList'); if (!box) return;
  const live = S.api && CH().launchpad;
  if (live) { try { lt.list = await api('/api/launches'); } catch { lt.list = lt.list || []; } }
  if (!$('#tkList')) return;
  renderStockGrid(live ? lt.list || [] : []);
  if (!live) { box.innerHTML = `<div class="panel center"><p class="note2">${t('lp.off')}</p></div>`; return; }
  const L2 = lt.stock ? lt.list.filter(k => k.stock === lt.stock) : [...lt.list];
  if (lt.tab === 'new') L2.sort((a, b) => b.at - a.at);
  if (lt.tab === 'active') L2.sort((a, b) => b.last - a.last);
  if (lt.tab === 'mcap') L2.sort((a, b) => b.mcap - a.mcap);
  if (lt.tab === 'vol') L2.sort((a, b) => (b.volUsd || 0) - (a.volUsd || 0));
  box.innerHTML = L2.length ? `<div class="grid3">${L2.slice(0, 60).map(tokenCard).join('')}</div>` : `<div class="panel center"><p class="note2">${t('lp.none')}</p></div>`;
}

// Stock tokens a launch can be paired with, and how many launches trade against each.
function renderStockGrid(list) {
  const box = $('#tkStk'); if (!box) return;
  const n = id => list.filter(k => k.stock === id).length, tk = c => L({ zh: `${c} 个代币`, en: `${c} token${c === 1 ? '' : 's'}` });
  box.innerHTML = `<button class="stk all ${lt.stock ? '' : 'on'}" data-lstk=""><span class="nm">${L({ zh: '全部', en: 'All' })}</span><span class="cn">${tk(list.length)}</span></button>`
    + LAUNCH_IDS.filter(id => launchable(id) || n(id)).map(id => { const s = SB[id]; return `<button class="stk ${lt.stock === id ? 'on' : ''}" data-lstk="${id}">${logo(s)}<div class="tx"><div class="r1"><span class="nm">${esc(L(s.name))}</span>${qc(id)}</div><div class="cn"><span class="mono">${esc(CHAIN_STOCKS[id].sym)}</span> · ${tk(n(id))}</div></div></button>`; }).join('');
}

/* ------------------------------------------------------------------ launchpad: create */
async function doLaunch(btn) {
  const name = la.name.trim(), sym = la.tk.trim();
  if (!name || !sym) { $('#laName')?.focus(); toast(t('lp.needName')); return; }
  const cs = la.sel && cstock(la.sel);
  if (!cs || !cs.enabled) { toast(t('la.pick')); return; }
  const signer = await chainSigner('launchpad'); if (!signer) return;
  const done = busy(btn, t('lp.uploading'));
  try {
    const { uri } = await api('/api/meta', { method: 'POST', body: JSON.stringify({ desc: la.desc, img: la.img, x: la.x, tg: la.tg, web: la.web, stock: la.sel }) });
    btn.textContent = t('lp.confirm');
    const ethers = await loadEthers();
    const fee = ethers.parseEther(launchFee()), buy = la.buy && +la.buy > 0 ? ethers.parseEther(la.buy) : 0n;
    let path = '0x', min = 0n;
    if (buy > 0n) {
      if (!cs.route) { toast(t('la.noRoute', esc(cs.sym))); return; }
      path = encPath(ethers, cs.route.tokens, cs.route.fees);
      const stockOut = +ethers.formatEther(await quoteV3(path, buy));
      min = ethers.parseEther(String(Math.floor(freshOut(stockOut, cs.floor) * 0.95)));
    }
    const c = new ethers.Contract(CH().launchpad, window.SHAO_ABI.launchpad, signer);
    const tx = await c.launch(name, sym, uri, cs.addr, ethers.hexlify(ethers.randomBytes(32)), path, min, { value: fee + buy });
    btn.textContent = t('lp.pending');
    const rc = await tx.wait();
    const ev = rc.logs.map(l => { try { return c.interface.parseLog(l); } catch { return null; } }).find(x => x && x.name === 'Launched');
    toast(t('lp.ok', sym));
    Object.assign(la, { name: '', tk: '', desc: '', x: '', tg: '', web: '', img: '', buy: '' });
    if (ev) { await new Promise(r => setTimeout(r, 1500)); location.hash = 'token-' + ev.args.token; }
  } catch (e) { toast(txError(e)); }
  finally { done(); }
}
async function launchBalance() {
  const el = $('#laBal'); if (!el) return;
  if (!wallet || !CH().launchpad) { el.textContent = `${t('balance')} —`; return; }
  try { const pr = await readProvider(); el.textContent = `${t('balance')} ${fmt(+(await loadEthers()).formatEther(await pr.getBalance(wallet)), 4)} BNB`; } catch { el.textContent = `${t('balance')} —`; }
}

/* ------------------------------------------------------------------ launchpad: token page */
const tk = { addr: null, data: null, side: 'buy', timer: null, bal: null, tbal: null, tf: store.get('shao.ttf', '15m'), unit: store.get('shao.tunit', 'usd') };
const TTFS = [['1m', '1分', '1m'], ['5m', '5分', '5m'], ['15m', '15分', '15m'], ['1h', '1小时', '1H'], ['4h', '4小时', '4H'], ['1d', '日线', '1D']];
const TF_S = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
// candles from the pool's trades: each bar opens at the last close, empty periods carry the price on, from launch to now
function tokenBars(d, tf) {
  const step = TF_S[tf] || 900, off = -new Date().getTimezoneOffset() * 60;   // local time on the axis
  const b0 = x => Math.floor((x / 1000 + off) / step) * step;
  const now = b0(Date.now()), start = Math.max(b0(d.at), now - 599 * step);  // at most 600 candles
  const tr = d.trades.filter(x => x.p > 0).sort((a, b) => a.t - b.t);
  let last = d.floor || d.price || 0, i = 0;
  while (i < tr.length && b0(tr[i].t) < start) last = tr[i++].p;          // trades before the window set the opening price
  const bars = [];
  for (let tm = start; tm <= now; tm += step) {
    let o = last, h = last, l = last, c = last, v = 0;
    while (i < tr.length && b0(tr[i].t) === tm) { const p = tr[i].p; h = Math.max(h, p); l = Math.min(l, p); c = p; v += tr[i].stock || 0; i++; }
    bars.push([tm, o, h, l, c, v]); last = c;
  }
  return { tf, bars };
}
// USD per stock token, from the market cap the server prices (today's stock price, also for older trades)
const tkUsd = d => d && d.mcapUsd && d.mcap ? d.mcapUsd / d.mcap : 0;
async function drawTokenChart() {
  const el = $('#tkChart'), d = tk.data; if (!el || !d) return;
  $$('[data-ttf]').forEach(b => b.classList.toggle('on', b.dataset.ttf === tk.tf));
  const c = tokenBars(d, tk.tf), addr = tk.addr, tf = tk.tf;
  if (c.bars.length < 2) c.bars.unshift([c.bars[0][0] - (TF_S[tf] || 900), ...c.bars[0].slice(1, 5), 0]);
  const k = tk.unit === 'usd' ? tkUsd(d) : 0;
  if (k) c.bars = c.bars.map(([tm, o, h, l, cl, v]) => [tm, o * k, h * k, l * k, cl * k, v * k]);
  try { const LW = await loadLwc(); if (tk.addr !== addr || tk.tf !== tf || !document.body.contains(el)) return;
    kChart(LW, el, c, { fv: k ? v => '$' + tinyNum(v) : tinyNum, wm: '$' + d.symbol, poll: false }); }
  catch { el.innerHTML = `<div class="empty" style="height:100%;display:grid;place-items:center">${t('chart.none')}</div>`; }
}
const viewToken = () => `<section class="page"><div class="wrap"><a class="back" href="#launch">${t('lp.back')}</a><div id="tkBody"><div class="empty">${t('loading')}</div></div></div></section>`;
async function loadToken(addr, quiet) {
  clearTimeout(tk.timer);
  if (!S.loaded) return;     // state not loaded yet: boot calls loadToken again once it is
  if (!S.api) { $('#tkBody').innerHTML = `<div class="panel center"><p class="note2">${t('lp.off')}</p></div>`; return; }
  let d = null; try { d = await api('/api/launch/' + addr); } catch {}
  if (route !== 'token-' + addr) return;
  if (!d) { if (!quiet) $('#tkBody').innerHTML = `<div class="empty">${t('lp.notfound')}</div>`; return; }
  const changed = !tk.data || tk.addr !== addr || tk.data.trades.length !== d.trades.length || tk.data.fees.stock !== d.fees.stock;
  tk.addr = addr; tk.data = d;
  if (!quiet || changed) { renderToken(); tokenBalances(); }
  tk.timer = setTimeout(() => route === 'token-' + addr && !document.hidden && loadToken(addr, true), 5000);
}
function renderToken() {
  const d = tk.data, C = CH(), body = $('#tkBody'); if (!body || !d) return;
  const keepAmt = $('#tkAmt')?.value || '';
  const links = [['web', d.web], ['X', d.x], ['Telegram', d.tg]].filter(x => x[1]).map(([k, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener nofollow">${k === 'web' ? t('lp.site') : k} ↗</a>`).join('');
  const st = d.stock && SB[d.stock], ss = esc(d.stockSym || 'STOCK'), cs0 = cstockAt(d.stockAddr) || {}, modes = payModes(d), pm = payMode(d);
  const pv = v => `${tinyNum(v)} ${ss}`;
  body.innerHTML = `
    <div class="ixh">
      <div class="tkhead"><div class="tkimg big">${d.img ? `<img src="${esc(d.img)}" alt="">` : `<span>${esc(d.symbol.slice(0, 2))}</span>`}</div>
        <div><h1>${esc(d.name)} <span class="mono dim2" style="font-size:18px">$${esc(d.symbol)} / ${ss}</span></h1>
          <div class="tk mono">${linkOr(explorerAddr(d.token), shortAddr(d.token))} · ${t('lp.by')} ${linkOr(explorerAddr(d.creator), shortAddr(d.creator))} · ${sinceShort(d.at)}</div>
          ${d.desc ? `<p class="lead">${esc(d.desc)}</p>` : ''}<div class="tklinks">${links}${st ? `<a href="#stock-${st.id}" class="tks">${logo(st)}${esc(L(st.name))} ${qc(st.id)}</a>` : ''}</div></div></div>
      <div class="ixv"><div class="lv" style="font-size:38px">${d.mcapUsd != null ? usdShort(d.mcapUsd) : fmt(d.mcap, 2) + ' ' + ss}</div><div class="dim2">${t('lp.mcap')} · ${pv(d.price)}${tkUsd(d) ? ` ≈ $${tinyNum(d.price * tkUsd(d))}` : ''}</div>
        ${d.c24 != null ? `<div class="${cls(d.c24)}" style="font-size:16px;margin-top:6px">${pct(d.c24)} <span class="dim2">24h</span></div>` : ''}
        <div class="ixb">${shareBtns('token', d.token, `${d.name} ($${d.symbol}) · SHAO`)}</div></div>
    </div>
    <div class="two" style="grid-template-columns:1fr 380px">
      <div>
        <div class="panel kpanel"><div class="ph kph"><h2>${t('lp.chart', tk.unit === 'usd' && tkUsd(d) ? 'USD' : ss)}</h2><div class="unitsw">${['usd', 'stk'].map(u => `<button data-tunit="${u}" class="${tk.unit === u ? 'on' : ''}">${u === 'usd' ? 'USD' : ss}</button>`).join('')}</div>${kbar(tk.tf, TTFS, 'ttf')}</div><div class="fig kline" id="tkChart"></div></div>
        <div class="panel flush"><div class="ph pad"><h2>${t('lp.trades')}</h2><span class="hint">${t('lp.tradesN', d.trades.length)}</span></div>
          <div class="scroll"><table class="tbl compact"><thead><tr><th>${t('lp.time')}</th><th>${t('lp.side')}</th><th class="r">${ss}</th><th class="r">${esc(d.symbol)}</th><th class="r">${t('col.price')}</th><th>${t('lp.who')}</th></tr></thead><tbody>
          ${d.trades.slice(-60).reverse().map(x => `<tr><td>${linkOr(explorerTx(x.tx), sinceShort(x.t))}</td><td><span class="lbl2 ${x.buy ? 'long' : 'short'}">${t(x.buy ? 'lp.buy' : 'lp.sell')}</span></td><td class="r">${fmt(x.stock, 4)}</td><td class="r">${fmt(x.amt, 0)}</td><td class="r mono">${tinyNum(x.p)}</td><td class="mono">${shortAddr(x.who)}</td></tr>`).join('') || `<tr><td colspan="6" class="empty">—</td></tr>`}
          </tbody></table></div></div>
      </div>
      <div>
        <div class="panel trade">
          <div class="seg"><label><input type="radio" name="tkSide" value="buy" ${tk.side === 'buy' ? 'checked' : ''}><span>${t('lp.buy')}</span></label><label><input type="radio" name="tkSide" value="sell" ${tk.side === 'sell' ? 'checked' : ''}><span>${t('lp.sell')}</span></label></div>
          ${modes.length > 1 ? `<div class="seg pay"><label><input type="radio" name="tkPay" value="${modes[0]}" ${pm !== 'stk' ? 'checked' : ''}><span>BNB</span></label><label><input type="radio" name="tkPay" value="stk" ${pm === 'stk' ? 'checked' : ''}><span>${ss}</span></label></div>` : ''}
          <div class="f-lbl" style="margin-top:14px"><span>${tk.side === 'buy' ? (pm === 'stk' ? t('lp.payStk', ss) : t('lp.payBnb')) : t('lp.sellAmt', esc(d.symbol))}</span><span id="tkBal">${t('balance')} —</span></div>
          <input class="fld" id="tkAmt" inputmode="decimal" placeholder="0.0" style="font-size:20px;padding:14px" value="${esc(keepAmt)}">
          <div class="quick">${(tk.side === 'buy' ? ['0.1', '0.5', '1'] : ['25%', '50%', '100%']).map(v => `<button data-quick="${v}">${v}${tk.side === 'buy' ? ' ' + (pm === 'stk' ? ss : 'BNB') : ''}</button>`).join('')}</div>
          <p class="note2" id="tkQuote" style="margin:12px 0"></p>
          <button class="big" id="tkGo">${wallet ? t(tk.side === 'buy' ? 'lp.buyBtn' : 'lp.sellBtn', esc(d.symbol)) : t('connect')} <span class="arr">↗</span></button>
          <p class="note2" style="margin:10px 0 0;font-size:11.5px">${pm === 'bnb' ? t('lp.slip', ss) : pm === 'ext' ? t('lp.slipExt', ss, EXT[cs0.ext.kind].name) : modes.length > 1 ? t('lp.slipStk', ss) : t('lp.noMkt', ss)}</p>
          ${C.dex ? `<p class="note2" style="margin:10px 0 0;font-size:11.5px"><a target="_blank" rel="noopener" href="${C.dex}${d.token}&inputCurrency=${d.stockAddr}">${t('lp.goDex')} ↗</a></p>` : ''}
        </div>
        <div class="panel"><h2>${t('lp.panel')}</h2>
          <div class="kv">
            <div><span>${t('lp.floorK')}</span><b>${pv(d.floor)}${d.floorUsd ? `<small class="dim3"> ≈ ${usdTiny(d.floorUsd)}</small>` : ''}</b></div>
            <div><span>${t('lp.nowK')}</span><b>${pv(d.price)}</b></div>
            <div><span>${t('lp.aboveK')}</span><b class="${cls(d.aboveFloor)}">${pct(d.aboveFloor)}</b></div>
            <div><span>${t('lp.lockK')}</span><b>${t('lp.locked')}</b></div>
            <div><span>${t('lp.pairK')}</span><b>${linkOr(explorerAddr(d.pool), shortAddr(d.pool))}</b></div>
            <div><span>${t('lp.posK')}</span><b>#${esc(d.positionId)}</b></div>
            <div><span>${t('lp.holders')}</span><b>${d.holders}</b></div>
            <div><span>${t('lp.vol')}</span><b>${d.volUsd != null ? usdShort(d.volUsd) : fmt(d.vol, 2) + ' ' + ss}</b></div>
            <div><span>${t('lp.feesK')}</span><b>${fmt(d.fees.stock, 4)} ${ss}${d.fees.token ? ` + ${fmt(d.fees.token, 0)} ${esc(d.symbol)}` : ''}</b></div>
          </div>
          <p class="note2" style="margin:12px 0;font-size:12px;line-height:1.6">${t('lp.floorS', ss)}</p>
          <button class="btn btn-out sm" id="tkCollect">${t('lp.collect')}</button>
          <p class="note2" style="margin:8px 0 0;font-size:11.5px">${t('lp.collectS')}</p>
        </div>
      </div>
    </div>`;
  drawTokenChart();
  tokenQuote();
}
const usdTiny = v => v >= 0.01 ? '$' + fmt(v, 4) : '$' + tinyNum(v);
async function tokenBalances() {
  const d = tk.data; if (!d || !wallet || !CH().launchpad) return;
  try {
    const ethers = await loadEthers(), pr = await readProvider();
    const erc = new ethers.Contract(d.token, window.SHAO_ABI.erc20, pr);
    const stk = new ethers.Contract(d.stockAddr, window.SHAO_ABI.erc20, pr);
    const [b, tb, sb] = await Promise.all([pr.getBalance(wallet), erc.balanceOf(wallet), stk.balanceOf(wallet)]);
    tk.bal = b; tk.tbal = tb; tk.sbal = sb;
    const stkPay = payMode(d) === 'stk';
    const el = $('#tkBal'); if (el) el.textContent = `${t('balance')} ${tk.side === 'buy' ? (stkPay ? fmt(+ethers.formatEther(sb), 4) + ' ' + d.stockSym : fmt(+ethers.formatEther(b), 4) + ' BNB') : fmt(+ethers.formatEther(tb), 0)}`;
  } catch {}
}
let tkQt, tkQn = 0;
function tokenQuote() {
  const el = $('#tkQuote'), d = tk.data; if (!el || !d) return;
  const v = $('#tkAmt').value.trim();
  if (!(+v > 0)) { el.textContent = t('lp.price', tinyNum(d.price), esc(d.stockSym)); return; }
  clearTimeout(tkQt); const n = ++tkQn;
  tkQt = setTimeout(async () => {
    try {
      const E = await loadEthers();
      const out = +E.formatEther(await tradeQuote(E, d, E.parseEther(v)));
      if (n !== tkQn || !$('#tkQuote')) return;
      $('#tkQuote').innerHTML = tk.side === 'buy' ? t('lp.getTok', fmt(out, 0), esc(d.symbol)) : payMode(d) === 'stk' ? t('lp.getStk', fmt(out, 5), esc(d.stockSym)) : t('lp.getBnb', fmt(out, 5));
    } catch (e) { if (n === tkQn && $('#tkQuote')) $('#tkQuote').textContent = txError(e); }
  }, 300);
}
async function doTrade(btn) {
  const d = tk.data; if (!d) return;
  if (!wallet) { await connect(); renderToken(); tokenBalances(); return; }
  const v = $('#tkAmt').value.trim(); if (!(+v > 0)) { $('#tkAmt').focus(); return; }
  const signer = await chainSigner('launchpad'); if (!signer) return;
  const done = busy(btn, t('lp.confirm'));
  try {
    const ethers = await loadEthers(), amt = ethers.parseEther(v), R = P().router, m = payMode(d), cs = cstockAt(d.stockAddr) || {};
    const r = new ethers.Contract(R, window.SHAO_ABI.router, signer), dl = Math.floor(Date.now() / 1000) + 1200;
    const erc = a => new ethers.Contract(a, window.SHAO_ABI.erc20, signer);
    const approve = async (token, spender, need) => { if ((await erc(token).allowance(wallet, spender)) < need) { btn.textContent = t('lp.approve'); await (await erc(token).approve(spender, need)).wait(); btn.textContent = t('lp.confirm'); } };
    const step = (i, n) => { if (n > 1) btn.textContent = t('lp.step', i, n); };
    // stock token -> launched token (or back) on PancakeSwap V3, paid and received in the stock token
    const stkSwap = async (path, amountIn) => {
      const min = (await quoteV3(path, amountIn)) * 97n / 100n;
      return (await r.exactInput({ path, recipient: wallet, deadline: dl, amountIn, amountOutMinimum: min })).wait();
    };
    const sp = stkPaths(ethers, d);
    if (m === 'bnb') {
      const ps = tokenPaths(ethers, d);
      let tx;
      if (tk.side === 'buy') {
        const out = await quoteV3(ps.buy, amt);
        tx = await r.exactInput({ path: ps.buy, recipient: wallet, deadline: dl, amountIn: amt, amountOutMinimum: out * 97n / 100n }, { value: amt });
      } else {
        await approve(d.token, R, amt);
        const min = (await quoteV3(ps.sell, amt)) * 97n / 100n;
        tx = await r.multicall([
          r.interface.encodeFunctionData('exactInput', [{ path: ps.sell, recipient: R, deadline: dl, amountIn: amt, amountOutMinimum: min }]),
          r.interface.encodeFunctionData('unwrapWETH9', [min, wallet])]);
      }
      btn.textContent = t('lp.pending'); await tx.wait();
    } else if (m === 'stk') {
      if (tk.side === 'buy') { await approve(d.stockAddr, R, amt); btn.textContent = t('lp.pending'); await stkSwap(sp.buy, amt); }
      else { await approve(d.token, R, amt); btn.textContent = t('lp.pending'); await stkSwap(sp.sell, amt); }
    } else {
      // two steps: BNB -> stock token on the other venue, then stock token -> launched token here (and the reverse to sell)
      const x = cs.ext, X = EXT[x.kind], stk = erc(d.stockAddr);
      if (tk.side === 'buy') {
        step(1, 2);
        const before = await stk.balanceOf(wallet), min1 = (await extQuote(x, amt, false)) * 97n / 100n;
        if (x.kind === 'v4') await v4Swap(ethers, x, amt, false, signer, btn);
        else if (x.kind === 'v2') await (await new ethers.Contract(X.router, window.SHAO_ABI.v2Router, signer).swapExactETHForTokens(min1, x.tokens, wallet, dl, { value: amt })).wait();
        else await (await new ethers.Contract(X.router, window.SHAO_ABI.uniRouter, signer).exactInput({ path: encPath(ethers, x.tokens, x.fees), recipient: wallet, amountIn: amt, amountOutMinimum: min1 }, { value: amt })).wait();
        const got = (await stk.balanceOf(wallet)) - before;
        step(2, 2); await approve(d.stockAddr, R, got); btn.textContent = t('lp.step', 2, 2); await stkSwap(sp.buy, got);
      } else {
        step(1, 2);
        await approve(d.token, R, amt);
        const before = await stk.balanceOf(wallet); await stkSwap(sp.sell, amt);
        const got = (await stk.balanceOf(wallet)) - before;
        step(2, 2);
        if (x.kind === 'v4') { await v4Swap(ethers, x, got, true, signer, btn); }
        else { await approve(d.stockAddr, X.router, got); btn.textContent = t('lp.step', 2, 2);
        const min2 = (await extQuote(x, got, true)) * 97n / 100n, tks = [...x.tokens].reverse();
        if (x.kind === 'v2') await (await new ethers.Contract(X.router, window.SHAO_ABI.v2Router, signer).swapExactTokensForETH(got, min2, tks, wallet, dl)).wait();
        else {
          const u = new ethers.Contract(X.router, window.SHAO_ABI.uniRouter, signer);
          await (await u.multicall([
            u.interface.encodeFunctionData('exactInput', [{ path: encPath(ethers, tks, [...x.fees].reverse()), recipient: '0x0000000000000000000000000000000000000002', amountIn: got, amountOutMinimum: min2 }]),
            u.interface.encodeFunctionData('unwrapWETH9', [min2, wallet])])).wait();
        } }
      }
    }
    toast(t('lp.done')); $('#tkAmt').value = '';
    setTimeout(() => loadToken(d.token, true), 1200); tokenBalances();
  } catch (e) { toast(txError(e)); }
  finally { done(); }
}
async function doCollect(btn) {
  const d = tk.data; if (!d) return;
  const signer = await chainSigner('launchpad'); if (!signer) return;
  const done = busy(btn, t('lp.confirm'));
  try {
    const E = await loadEthers(), c = new E.Contract(CH().launchpad, window.SHAO_ABI.launchpad, signer);
    const tx = await c.collect(d.token); btn.textContent = t('lp.pending'); await tx.wait();
    toast(t('lp.collected')); setTimeout(() => loadToken(d.token, true), 1200);
  } catch (e) { toast(txError(e)); }
  finally { done(); }
}

/* ------------------------------------------------------------------ index basket */
/* ------------------------------------------------------------------ trade: stock tokens for BNB, straight from the wallet
   Each stock token is bought where its BNB market is: PancakeSwap V3 (one swap), Uniswap V3 or PancakeSwap V2.
   Nothing goes through a SHAO contract and the site takes no fee. Tokens with no BNB market can't be bought here. */
const chainOf = sbId => { const sym = (SB[sbId]?.chain || '').split(' ')[0]; return (CH().stocks || []).find(c => c.sym === sym) || null; };
const hasMkt = cs => !!(cs && (cs.route || cs.ext));
const venue = cs => cs.route ? 'PancakeSwap V3' : EXT[cs.ext.kind].name;
const pcsPath = (E, cs, sell) => sell ? encPath(E, [...cs.route.tokens].reverse(), [...cs.route.fees].reverse()) : encPath(E, cs.route.tokens, cs.route.fees);
const DEAD2 = '0x0000000000000000000000000000000000000002';
/* Trades made here, kept in this browser per wallet, so the chart can mark each buy (green) and sell (red). */
const TRADES_KEY = 'shao.trades';
function logTrade(cs, side, amt, tx) {
  // the share's price in USD when you traded, so the marker sits on the candle's own scale
  const sb = STOCKS.find(x => (x.chain || '').split(' ')[0] === cs.sym), px = sb && q(sb.id).p ? usd(sb.id, q(sb.id).p) : null;
  const l = store.get(TRADES_KEY, []); l.push({ w: (wallet || '').toLowerCase(), sym: cs.sym, side, usd: px, at: Date.now(), amt, tx: tx ? tx.toLowerCase() : undefined }); store.set(TRADES_KEY, l.slice(-500));
  // the server reads the transaction from the chain and keeps it for this wallet, so the B / S markers show on any device
  if (tx && S.api) api('/api/trade', { method: 'POST', body: JSON.stringify({ tx }) }).then(r => { srvTrades.w = (wallet || '').toLowerCase(); srvTrades.list = r.trades || []; }).catch(() => {}); }
const srvTrades = { w: '', list: [], at: 0 };
async function loadMyTrades() {
  const w = (wallet || '').toLowerCase(); if (!w || !S.api) return;
  if (srvTrades.w === w && Date.now() - srvTrades.at < 60e3) return;
  try { const r = await api('/api/trades/' + w); srvTrades.w = w; srvTrades.list = r.trades || []; srvTrades.at = Date.now(); } catch {}
}
// this wallet's trades: those the server verified on chain, plus any kept only in this browser
const myTrades = sym => {
  const w = (wallet || '').toLowerCase(), srv = srvTrades.w === w ? srvTrades.list.filter(x => x.sym === sym) : [];
  const local = store.get(TRADES_KEY, []).filter(x => x.sym === sym && (!wallet || x.w === w) && !(x.tx && srv.some(y => y.tx === x.tx)));
  return [...srv, ...local].sort((a, b) => a.at - b.at);
};
async function swapQuote(cs, amt, sell) {
  const E = await loadEthers();
  return cs.route ? quoteV3(pcsPath(E, cs, sell), amt) : extQuote(cs.ext, amt, sell);
}
// BNB -> stock token (sell = false) or stock token -> BNB (sell = true); returns once mined
async function swapStock(cs, amt, sell, signer, btn) {
  const E = await loadEthers(), dl = Math.floor(Date.now() / 1000) + 1200;
  const min = (await swapQuote(cs, amt, sell)) * 97n / 100n;
  if (!cs.route && cs.ext.kind === 'v4') { const rc = await v4Swap(E, cs.ext, amt, sell, signer, btn); logTrade(cs, sell ? 'sell' : 'buy', +E.formatEther(amt), rc && rc.hash); return rc; }
  const spender = cs.route ? P().router : EXT[cs.ext.kind].router;
  if (sell) {
    const erc = new E.Contract(cs.addr, window.SHAO_ABI.erc20, signer);
    if ((await erc.allowance(wallet, spender)) < amt) { btn.textContent = t('lp.approve'); await (await erc.approve(spender, amt)).wait(); }
  }
  btn.textContent = t('lp.confirm');
  let tx;
  if (cs.route) {
    const r = new E.Contract(P().router, window.SHAO_ABI.router, signer), path = pcsPath(E, cs, sell);
    tx = sell ? await r.multicall([r.interface.encodeFunctionData('exactInput', [{ path, recipient: P().router, deadline: dl, amountIn: amt, amountOutMinimum: min }]),
      r.interface.encodeFunctionData('unwrapWETH9', [min, wallet])])
      : await r.exactInput({ path, recipient: wallet, deadline: dl, amountIn: amt, amountOutMinimum: min }, { value: amt });
  } else if (cs.ext.kind === 'v2') {
    const v = new E.Contract(EXT.v2.router, window.SHAO_ABI.v2Router, signer);
    tx = sell ? await v.swapExactTokensForETH(amt, min, [...cs.ext.tokens].reverse(), wallet, dl) : await v.swapExactETHForTokens(min, cs.ext.tokens, wallet, dl, { value: amt });
  } else {
    const u = new E.Contract(EXT.uni.router, window.SHAO_ABI.uniRouter, signer);
    tx = sell ? await u.multicall([u.interface.encodeFunctionData('exactInput', [{ path: encPath(E, [...cs.ext.tokens].reverse(), [...cs.ext.fees].reverse()), recipient: DEAD2, amountIn: amt, amountOutMinimum: min }]),
      u.interface.encodeFunctionData('unwrapWETH9', [min, wallet])])
      : await u.exactInput({ path: encPath(E, cs.ext.tokens, cs.ext.fees), recipient: wallet, amountIn: amt, amountOutMinimum: min }, { value: amt });
  }
  btn.textContent = t('lp.pending'); const rc = await tx.wait();
  logTrade(cs, sell ? 'sell' : 'buy', +(await loadEthers()).formatEther(amt), rc && rc.hash); return rc;
}
async function swapModal(cid) {
  const cs = cstock(cid); if (!S.api || !hasMkt(cs)) { ncModal(); return; }
  const sb = STOCKS.find(s => (s.chain || '').split(' ')[0] === cs.sym), name = sb ? L(sb.name) : cs.sym;
  let side = 'buy', qt;
  const feeW = !cs.route && cs.ext && cs.ext.fee >= 10000 ? `<p class="note2" style="color:#b7791f">${t('sw.fee', (cs.ext.fee / 10000).toFixed(1))}</p>` : '';
  modal(`<h2>${t('sw.t', esc(name), esc(cs.sym))}</h2><p class="note2">${t('sw.s', venue(cs))}</p>${feeW}
    <form id="swForm" class="mform"><div class="seg"><label><input type="radio" name="side" value="buy" checked><span>${t('buy')}</span></label><label><input type="radio" name="side" value="sell"><span>${t('sell')}</span></label></div>
    <label><span id="swLbl">${t('lp.payBnb')}</span><input class="fld" name="amt" inputmode="decimal" placeholder="0.0" autocomplete="off"></label>
    <div class="note2" id="swBal"></div><div class="pcts" id="swPct">${[10, 25, 50, 100].map(n => `<button type="button" data-pct="${n}">${n === 100 ? t('sw.max') : n + '%'}</button>`).join('')}</div><div id="swQuote" class="note2"></div>
    <button class="big" type="submit">${t('tr.btn')} <span class="arr">↗</span></button>
    <p class="note2" style="font-size:11.5px">${t('sw.risk', esc(cs.issuer || ''))} <a href="https://bscscan.com/token/${esc(cs.addr)}" target="_blank" rel="noopener">BscScan ↗</a></p></form>`);
  const f = $('#swForm'), E = await loadEthers();
  let held = null, exact = null;   // wallet balance (wei) and the exact amount a % button picked
  const bal = async () => {
    held = null; if (!wallet) { $('#swBal').textContent = ''; return; }
    try { const pr = await readProvider(), b = side === 'buy' ? await pr.getBalance(wallet) : await new E.Contract(cs.addr, window.SHAO_ABI.erc20, pr).balanceOf(wallet);
      held = b; $('#swBal').innerHTML = `${t('balance')} <b>${fmt(+E.formatEther(b), 4)}</b> ${side === 'buy' ? 'BNB' : esc(cs.sym)}`; } catch {}
  };
  const quote = async () => {
    const v = f.amt.value.trim(); if (!(+v > 0)) { $('#swQuote').innerHTML = ''; return; }
    try { const out = await swapQuote(cs, E.parseEther(v), side === 'sell');
      // how far this fill is from the real share price (small pools and pool fees make it worse)
      const bnb = S.chain?.bnbUsd, share = sb && q(sb.id).p ? usd(sb.id, q(sb.id).p) : null, a = +v, o = +E.formatEther(out);
      const px = bnb && o > 0 ? (side === 'buy' ? a * bnb / o : o * bnb / a) : null, dev = px && share ? (px / share - 1) * 100 : null;
      const bad = dev != null && (side === 'buy' ? dev > 5 : dev < -5);
      $('#swQuote').innerHTML = `≈ <b>${fmt(o, 4)}</b> ${side === 'buy' ? esc(cs.sym) : 'BNB'} · ${t('sw.slip')}`
        + (bad ? `<div style="color:#c2410c;margin-top:6px">${t(side === 'buy' ? 'sw.over' : 'sw.under', Math.abs(dev).toFixed(1))}</div>` : ''); }
    catch (e) { $('#swQuote').textContent = txError(e); }
  };
  f.side.forEach(r => r.onchange = () => { side = f.side.value; exact = null; f.amt.value = ''; $$('#swPct [data-pct]').forEach(x => x.classList.remove('on')); $('#swLbl').textContent = side === 'buy' ? t('lp.payBnb') : t('lp.sellAmt', cs.sym); bal(); quote(); });
  f.amt.oninput = () => { exact = null; clearTimeout(qt); qt = setTimeout(quote, 350); };
  // 10 / 25 / 50 / 100% of the balance; buying with 100% keeps a little BNB back for gas
  $('#swPct').onclick = async ev => {
    const bt = ev.target.closest('[data-pct]'); if (!bt) return;
    if (!wallet) { await connect(); await bal(); }
    if (held == null) await bal(); if (held == null) return;
    const gas = side === 'buy' ? E.parseEther('0.002') : 0n, base = held > gas ? held - gas : 0n;
    exact = base * BigInt(bt.dataset.pct) / 100n;
    f.amt.value = (+E.formatEther(exact)).toFixed(6).replace(/\.?0+$/, '') || '0';
    $$('#swPct [data-pct]').forEach(x => x.classList.toggle('on', x === bt)); quote();
  };
  bal();
  f.onsubmit = async e => {
    e.preventDefault(); const v = f.amt.value.trim(); if (!(+v > 0)) { f.amt.focus(); return; }
    const signer = await chainSigner('launchpad'); if (!signer) return;
    const btn = f.querySelector('button[type=submit]'), done = busy(btn, t('lp.confirm'));
    try { await swapStock(cs, exact != null && exact > 0n ? exact : E.parseEther(v), side === 'sell', signer, btn); closeModal(); toast(t('lp.done')); if (route.startsWith('stock-')) drawStock(); }
    catch (err) { toast(txError(err)); }
    finally { done(); }
  };
}

/* ------------------------------------------------------------------ index basket
   Buys each constituent that has a BNB market, split by index weight: the PancakeSwap V3 legs in one
   transaction, each Uniswap / PancakeSwap V2 leg in its own. Constituents with no BNB market are listed and skipped. */
async function basketModal(id) {
  const ix = ixById(id); if (!S.api || !ix) { ncModal(); return; }
  const w = ix.w || ix.m.map(() => 100 / ix.m.length);
  const all = ix.m.map((m, i) => ({ sb: SB[m], cs: chainOf(m), w: +w[i] }));
  const legs = all.filter(l => hasMkt(l.cs)), skip = all.filter(l => !hasMkt(l.cs)), wsum = legs.reduce((a, l) => a + l.w, 0);
  if (!legs.length) { modal(`<h2>${t('bk.t', esc(L(ix.name)))}</h2><p class="note2">${t('bk.none')}</p>`); return; }
  const txs = (legs.some(l => l.cs.route) ? 1 : 0) + legs.filter(l => !l.cs.route).length;
  modal(`<h2>${t('bk.t', esc(L(ix.name)))}</h2><p class="note2">${t('bk.s2', legs.length, all.length, txs)}</p>
    ${skip.length ? `<p class="note2" style="color:var(--warn,#b7791f)">${t('bk.skip', skip.map(l => esc(L(l.sb.name))).join('、'))}</p>` : ''}
    <form id="bkForm" class="mform"><label>${t('lp.payBnb')}<input class="fld" name="amt" inputmode="decimal" placeholder="0.0" autocomplete="off"></label>
    <div id="bkQuote" class="note2"></div><button class="big" type="submit">${t('bk.go')} <span class="arr">↗</span></button></form>`);
  const f = $('#bkForm'), E = await loadEthers();
  const split = total => { let left = total; return legs.map((l, i) => { const a = i === legs.length - 1 ? left : total * BigInt(Math.round(l.w / wsum * 1e6)) / 1000000n; left -= a; return a; }); };
  let qt;
  const quote = async () => {
    const v = f.amt.value.trim(); if (!(+v > 0)) { $('#bkQuote').innerHTML = ''; return; }
    try {
      const parts = split(E.parseEther(v)), outs = await Promise.all(legs.map((l, i) => swapQuote(l.cs, parts[i], false)));
      $('#bkQuote').innerHTML = `<table class="tbl compact"><tbody>${legs.map((l, i) => `<tr><td>${esc(L(l.sb.name))} <span class="mono dim2">${esc(l.cs.sym)}</span></td><td class="r">${(l.w / wsum * 100).toFixed(1)}%</td><td class="r">≈ ${fmt(+E.formatEther(outs[i]), 4)}</td><td class="r dim2">${venue(l.cs)}</td></tr>`).join('')}</tbody></table>`;
    } catch (e) { $('#bkQuote').textContent = txError(e); }
  };
  f.amt.oninput = () => { clearTimeout(qt); qt = setTimeout(quote, 350); };
  f.onsubmit = async e => {
    e.preventDefault(); const v = f.amt.value.trim(); if (!(+v > 0)) { f.amt.focus(); return; }
    const signer = await chainSigner('launchpad'); if (!signer) return;
    const btn = f.querySelector('button[type=submit]'), done = busy(btn, t('lp.confirm'));
    try {
      const parts = split(E.parseEther(v)), dl = Math.floor(Date.now() / 1000) + 1200;
      const pcs = legs.map((l, i) => [l, parts[i]]).filter(([l]) => l.cs.route), ext = legs.map((l, i) => [l, parts[i]]).filter(([l]) => !l.cs.route);
      let n = 0;
      if (pcs.length) {
        n++; if (txs > 1) btn.textContent = t('lp.step', n, txs);
        const r = new E.Contract(P().router, window.SHAO_ABI.router, signer);
        const calls = await Promise.all(pcs.map(async ([l, a]) => { const path = pcsPath(E, l.cs, false), min = (await quoteV3(path, a)) * 97n / 100n;
          return r.interface.encodeFunctionData('exactInput', [{ path, recipient: wallet, deadline: dl, amountIn: a, amountOutMinimum: min }]); }));
        calls.push(r.interface.encodeFunctionData('refundETH', []));
        const value = pcs.reduce((s, [, a]) => s + a, 0n);
        const tx = await r.multicall(calls, { value }); btn.textContent = t('lp.pending'); await tx.wait(); pcs.forEach(([l, a]) => logTrade(l.cs, 'buy', +E.formatEther(a), tx.hash));
      }
      for (const [l, a] of ext) { n++; await swapStock(l.cs, a, false, signer, btn); if (txs > 1) btn.textContent = t('lp.step', n, txs); }
      closeModal(); toast(t('bk.ok'));
    } catch (err) { toast(txError(err)); }
    finally { done(); }
  };
}

/* ------------------------------------------------------------------ stock page */
const sk = { id: null, data: null, tf: store.get('shao.tf', '1d') };
const viewStock = id => { const s = SB[id]; if (!s) return `<section class="page"><div class="wrap"><div class="empty">${t('id.none')}</div></div></section>`;
  return `<section class="page"><div class="wrap"><a class="back" href="#markets">${t('st.back')}</a>
    <div class="ixh">
      <div class="tkhead">${logo(s).replace('class="lg img"', 'class="lg img xl"')}<div><h1>${esc(L(s.name))}</h1><div class="tk mono">${codeLabel(s)} · ${L(MKT_LABEL[s.mkt])}${s.chain ? ` · <span class="ch2">${esc(s.chain)}</span>` : ''}</div></div></div>
      <div class="ixv"><div class="lv">${qp(id)}</div><div>${qc(id)} <span class="dim2" data-qu="${id}">$${fmt(usd(id, q(id).p))}</span></div>
        <div class="ixb">${starBtn('stock:' + id)}<button class="btn btn-out" data-alert="${id}">${t('al.btn')}</button><button class="btn btn-dark" data-makecall="stock:${id}">${t('id.call')}</button>${hasMkt(chainOf(id)) ? `<button class="btn btn-dark" data-swap="${chainOf(id).id}">${t('sw.btn', esc(chainOf(id).sym))}</button>` : ''}</div></div>
    </div>
    <div class="panel kpanel"><div class="ph kph"><h2>${t('st.chart')}</h2>${kbar()}</div>
      <div class="fig kline" id="stChart"></div><div class="legend" id="stLegend"></div></div>
    <div class="two" style="grid-template-columns:1fr 380px">
      <div class="panel"><div class="ph"><h2>${t('st.news')}</h2><span class="hint">Google News</span></div><div id="stNews"><p class="note2">${t('loading')}</p></div></div>
      <div>
        <div class="panel"><h2>${t('st.events')}</h2><div id="stEvents"><p class="note2">${t('loading')}</p></div><a class="more2" href="#calendar">${t('cal.all')} →</a></div>
        <div class="panel"><h2>${t('st.inIdx')}</h2><div id="stIdx"></div></div>
        <div class="panel"><h2>${t('id.calls')}</h2><div id="stCalls"><p class="note2">${t('c.none')}</p></div></div>
      </div>
    </div></div></section>`; };
async function loadStock(id) {
  sk.id = id; sk.data = null;
  if (!S.api) {
    const s = SB[id], vals = series(id + 'st', s.chg * 8, 245, .02), k = q(id).p / vals[vals.length - 1], start = Date.now() - 366 * 864e5;
    sk.data = { series: vals.map((v, i) => [new Date(start + i * 1.49 * 864e5).toISOString().slice(0, 10), v * k]), events: [], indexes: INDEXES.filter(i => i.m.includes(id)).map(i => ({ id: i.id, name: i.name, tk: i.tk, w: 100 / i.m.length })), calls: [] };
  } else { try { sk.data = await api('/api/stock/' + id); } catch { sk.data = { series: [], events: [], indexes: [], calls: [] }; } }
  if (route !== 'stock-' + id) return;
  drawStock();
  const d = sk.data, today = new Date().toISOString().slice(0, 10);
  $('#stLegend').innerHTML = d.hi52 != null ? `<span>${t('st.hi')} <b>${fmt(d.hi52)}</b></span><span>${t('st.lo')} <b>${fmt(d.lo52)}</b></span><span>1Y <b class="${cls(d.r1y)}">${pct(d.r1y)}</b></span>` : '';
  const evs = d.events.filter(e => e.date >= today).concat(d.events.filter(e => e.date < today).reverse()).slice(0, 6);
  $('#stEvents').innerHTML = evs.length ? evs.map(eventRow).join('') : `<p class="note2">${S.api ? t('cal.none1') : t('srv.fail')}</p>`;
  $('#stIdx').innerHTML = d.indexes.length ? d.indexes.map(i => `<a class="mini" href="#index-${i.id}"><span>${esc(L(i.name))}</span><span class="mono dim2">$${esc(i.tk)}</span><span>${fmt(i.w, 1)}%</span></a>`).join('') : `<p class="note2">—</p>`;
  if (d.calls.length) $('#stCalls').innerHTML = d.calls.map(c => `<a class="mini" href="#call-${c.id}"><span class="mono">${shortAddr(c.address)}</span><span class="lbl2 ${c.dir}">${t(c.dir)}</span><span class="${cls(c.ret)}">${pct(c.ret)}</span></a>`).join('');
  let news = [];
  if (S.api) { try { news = await api(`/api/news?id=${id}&lang=${lang}`); } catch {} }
  if (route !== 'stock-' + id) return;
  $('#stNews').innerHTML = news.length ? `<ul class="news">${news.map(n => `<li><a href="${esc(n.link)}" target="_blank" rel="noopener nofollow">${esc(n.title)}</a><span>${esc(n.source)}${n.at ? ' · ' + sinceShort(n.at) : ''}</span></li>`).join('')}</ul>` : `<p class="note2">${S.api ? t('st.noNews') : t('srv.fail')}</p>`;
}
/* Candle chart for stock pages: any timeframe, indicators, drawings and your own trades (green B, red S).
   Candles come from the listing's exchange (Hong Kong in HK$, Shanghai / Shenzhen in ¥, US in $), times on the exchange's clock.
   Red up, green down, as on Chinese markets. */
const TFS = [['1m', '1分', '1m'], ['5m', '5分', '5m'], ['15m', '15分', '15m'], ['30m', '30分', '30m'], ['1h', '1小时', '1H'], ['4h', '4小时', '4H'], ['1d', '日线', '1D'], ['1w', '周线', '1W']];
const INDS = [['vol', '成交量', 'Volume'], ['ma20', 'MA 20', 'MA 20'], ['ma50', 'MA 50', 'MA 50'], ['ma200', 'MA 200', 'MA 200'], ['ema20', 'EMA 20', 'EMA 20'], ['boll', '布林带 (20, 2)', 'Bollinger (20, 2)'], ['rsi', 'RSI 14', 'RSI 14']];
const IND_COL = { ma20: '#f7b500', ma50: '#2962ff', ma200: '#b05cff', ema20: '#00bcd4', boll: '#787b86', rsi: '#e05fb4' };
const indOn = () => store.get('shao.ind', ['vol', 'ma20']);
const sma = (v, n) => v.map((_, i) => i < n - 1 ? null : v.slice(i - n + 1, i + 1).reduce((a, b) => a + b, 0) / n);
const ema = (v, n) => { const k = 2 / (n + 1); let e = null; return v.map((x, i) => (e = i === 0 ? x : x * k + e * (1 - k), i < n - 1 ? null : e)); };
function rsi(v, n = 14) {
  let g = 0, l = 0; return v.map((x, i) => { if (i === 0) return null; const d = x - v[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
    if (i <= n) { g += up / n; l += dn / n; return i < n ? null : 100 - 100 / (1 + g / (l || 1e-9)); }
    g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; return 100 - 100 / (1 + g / (l || 1e-9)); });
}
/* chart types, like TradingView's: candles, hollow candles, Heikin Ashi, bars, line, area */
const CTYPES = [['candle', '蜡烛图', 'Candles'], ['hollow', '空心蜡烛', 'Hollow candles'], ['ha', '平均K线 (Heikin Ashi)', 'Heikin Ashi'], ['bar', '美国线', 'Bars'], ['line', '折线', 'Line'], ['area', '面积图', 'Area']];
const ctype = () => { const v = store.get('shao.ctype', 'candle'); return CTYPES.some(c => c[0] === v) ? v : 'candle'; };
const svgI = d => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">${d}</svg>`;
const CT_ICON = {
  candle: svgI('<path d="M8 3v3M8 16v5M16 3v5M16 17v4"/><rect x="5.5" y="6" width="5" height="10" fill="currentColor"/><rect x="13.5" y="8" width="5" height="9"/>'),
  hollow: svgI('<path d="M8 3v3M8 16v5M16 3v5M16 17v4"/><rect x="5.5" y="6" width="5" height="10"/><rect x="13.5" y="8" width="5" height="9"/>'),
  ha: svgI('<path d="M8 4v16M16 4v16"/><rect x="5.5" y="7" width="5" height="8" fill="currentColor"/><rect x="13.5" y="9" width="5" height="7" fill="currentColor" opacity=".45"/>'),
  bar: svgI('<path d="M8 4v15M5 8h3M8 15h3M16 6v14M13 10h3M16 17h3"/>'),
  line: svgI('<path d="M3 17l5-6 4 3 8-9"/>'),
  area: svgI('<path d="M3 17l5-6 4 3 8-9v15H3z" fill="currentColor" opacity=".35"/><path d="M3 17l5-6 4 3 8-9"/>'),
};
const heikin = rs => { const out = []; rs.forEach(([t0, o, h, l, c, v], i) => { const hc = (o + h + l + c) / 4, ho = i ? (out[i - 1][1] + out[i - 1][4]) / 2 : (o + c) / 2;
  out.push([t0, ho, Math.max(h, ho, hc), Math.min(l, ho, hc), hc, v]); }); return out; };
const kbar = (cur = sk.tf, list = TFS, attr = 'tf') => `<div class="kbar"><div class="tfs">${list.map(([k, zh, en]) => `<button data-${attr}="${k}" class="${cur === k ? 'on' : ''}">${lang === 'zh' ? zh : en}</button>`).join('')}</div>
  <div class="indw"><button class="kbtn" data-indm title="${L({ zh: '图表类型', en: 'Chart type' })}">${CT_ICON[ctype()]}</button><div class="indm ctm" hidden>${CTYPES.map(([k, zh, en]) => `<button data-ct="${k}" class="${ctype() === k ? 'on' : ''}">${CT_ICON[k]}<span>${lang === 'zh' ? zh : en}</span></button>`).join('')}</div></div>
  <div class="indw"><button class="kbtn" data-indm>${L({ zh: '指标', en: 'Indicators' })} ▾</button><div class="indm" hidden>${INDS.map(([k, zh, en]) => `<label><input type="checkbox" data-ind="${k}" ${indOn().includes(k) ? 'checked' : ''}> ${lang === 'zh' ? zh : en}</label>`).join('')}</div></div>
  <div class="kicons"><button class="kbtn ${store.get('shao.log', false) ? 'on' : ''}" data-klog title="${L({ zh: '对数坐标', en: 'Log scale' })}">log</button><button class="kbtn" data-kshot title="${L({ zh: '保存图片', en: 'Save image' })}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></button><button class="kbtn" data-kfull title="${L({ zh: '全屏', en: 'Full screen' })}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button></div></div>`;
function kChart(LW, el, c, { fv = v => fmt(v), trades = [], k = 1, fadeBefore = 0, wm = '', poll = true } = {}) {
  if (el._ro) { el._ro.disconnect(); el._ro = null; }
  if (el._lwc) { el._lwc.remove(); el._lwc = null; }
  clearInterval(el._live);
  el.innerHTML = '';
  // dark, like TradingView, for contrast; green up and red down, as on TradingView and crypto charts
  const cs = getComputedStyle(el), grid = 'rgba(255,255,255,.06)';
  const upC = '#089981', dnC = '#f23645', intraday = !['1d', '1w'].includes(c.tf), on = indOn();
  const rows = c.bars, closes = rows.map(r => r[4]), times = rows.map(r => r[0]), hasVol = rows.some(r => r[5] > 0);
  const chart = LW.createChart(el, {
    autoSize: true,
    layout: { background: { type: 'solid', color: '#0f1117' }, textColor: '#b2b5be', fontSize: 11, fontFamily: cs.fontFamily, attributionLogo: true, panes: { separatorColor: 'rgba(255,255,255,.12)' } },
    grid: { vertLines: { color: grid }, horzLines: { color: grid } },
    rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.08, bottom: on.includes('vol') && hasVol ? 0.24 : 0.06 } },
    timeScale: { borderVisible: false, rightOffset: 4, barSpacing: 10, minBarSpacing: 3, timeVisible: intraday, secondsVisible: false },
    crosshair: { mode: 0, vertLine: { color: 'rgba(255,255,255,.35)', labelBackgroundColor: '#363a45' }, horzLine: { color: 'rgba(255,255,255,.35)', labelBackgroundColor: '#363a45' } },
    localization: { locale: lang === 'zh' ? 'zh-CN' : 'en-US' },
    handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true }, handleScroll: true,
  });
  const lows = rows.map(r => r[3]).filter(v => v > 0);
  const pf = { type: 'custom', formatter: fv, minMove: 10 ** Math.min(-2, Math.floor(Math.log10(Math.min(...lows) || 1)) - 3) };
  const ct = ctype(), ohlc = !['line', 'area'].includes(ct), BLUE = '#2962ff';
  // a flat series (a new token with no trades yet) gets a price range around it, or the axis collapses
  const hiAll = Math.max(...rows.map(r => r[2])), loAll = Math.min(...lows);
  const flat = hiAll - loAll < hiAll * 1e-6 ? { autoscaleInfoProvider: () => ({ priceRange: { minValue: hiAll * 0.8, maxValue: hiAll * 1.2 } }) } : {};
  const main = ct === 'line' ? chart.addSeries(LW.LineSeries, { color: BLUE, lineWidth: 2, priceFormat: pf, priceLineStyle: 2, ...flat })
    : ct === 'area' ? chart.addSeries(LW.AreaSeries, { lineColor: BLUE, topColor: 'rgba(41,98,255,.32)', bottomColor: 'rgba(41,98,255,0)', lineWidth: 2, priceFormat: pf, priceLineStyle: 2, ...flat })
    : ct === 'bar' ? chart.addSeries(LW.BarSeries, { upColor: upC, downColor: dnC, thinBars: false, priceFormat: pf, priceLineStyle: 2, ...flat })
    : chart.addSeries(LW.CandlestickSeries, { upColor: ct === 'hollow' ? 'rgba(0,0,0,0)' : upC, downColor: dnC, borderUpColor: upC, borderDownColor: dnC, wickUpColor: upC, wickDownColor: dnC, priceFormat: pf, priceLineStyle: 2, ...flat });
  // backtest candles (before an index went live) are drawn faded
  const shape = rs => (ct === 'ha' ? heikin(rs) : rs).map(([time, open, high, low, close]) => { if (!ohlc) return { time, value: close };
    const b = { time, open, high, low, close };
    if (time < fadeBefore) { const col = (close >= open ? upC : dnC) + '59'; b.color = ct === 'hollow' && close >= open ? 'rgba(0,0,0,0)' : col; b.wickColor = col; b.borderColor = col; } return b; });
  main.setData(shape(rows));
  if (store.get('shao.log', false)) chart.priceScale('right').applyOptions({ mode: 1 });
  // the symbol, faint, behind the candles
  if (wm && LW.createTextWatermark) try { LW.createTextWatermark(chart.panes()[0], { horzAlign: 'center', vertAlign: 'center', lines: [{ text: wm, color: 'rgba(255,255,255,.045)', fontSize: 64, fontStyle: '600' }] }); } catch {}
  let vol = null;
  if (on.includes('vol') && hasVol) {
    vol = chart.addSeries(LW.HistogramSeries, { priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 }, visible: false });
    vol.setData(rows.map(([time, o, , , cl, v]) => ({ time, value: v, color: (cl >= o ? upC : dnC) + '55' })));
  }
  const lineOf = (vals, color, extra = {}, pane = 0) => { const sr = chart.addSeries(LW.LineSeries, { color, lineWidth: 1.5, priceFormat: pf, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false, ...(pane ? {} : flat), ...extra }, pane);
    sr.setData(vals.map((v, i) => v == null ? { time: times[i] } : { time: times[i], value: v })); return sr; };
  for (const [key, n] of [['ma20', 20], ['ma50', 50], ['ma200', 200]]) if (on.includes(key)) lineOf(sma(closes, n), IND_COL[key]);
  if (on.includes('ema20')) lineOf(ema(closes, 20), IND_COL.ema20);
  if (on.includes('boll')) { const m = sma(closes, 20), sd = closes.map((_, i) => i < 19 ? null : Math.sqrt(closes.slice(i - 19, i + 1).reduce((a, x) => a + (x - m[i]) ** 2, 0) / 20));
    lineOf(m, IND_COL.boll, { lineStyle: 2 }); lineOf(m.map((x, i) => x == null ? null : x + 2 * sd[i]), IND_COL.boll); lineOf(m.map((x, i) => x == null ? null : x - 2 * sd[i]), IND_COL.boll); }
  if (on.includes('rsi')) {
    const r = lineOf(rsi(closes), IND_COL.rsi, { priceFormat: { type: 'price', precision: 1, minMove: 0.1 }, lastValueVisible: true }, 1);
    r.createPriceLine({ price: 70, color: 'rgba(128,128,128,.5)', lineStyle: 2, lineWidth: 1, axisLabelVisible: false });
    r.createPriceLine({ price: 30, color: 'rgba(128,128,128,.5)', lineStyle: 2, lineWidth: 1, axisLabelVisible: false });
    try { chart.panes()[1].setHeight(90); } catch {}
  }
  // open / high / low / close of the candle under the cursor, top left like TradingView
  const lg = document.createElement('div'); lg.className = 'klegend'; el.appendChild(lg);
  const showLg = r => { if (!r) { lg.innerHTML = ''; return; } const [, o, h, l, cl] = r, ch = (cl / o - 1) * 100, cc = cl >= o ? 'up' : 'down';
    lg.innerHTML = `O <b class="${cc}">${fv(o)}</b> H <b class="${cc}">${fv(h)}</b> L <b class="${cc}">${fv(l)}</b> C <b class="${cc}">${fv(cl)}</b> <b class="${cc}">${ch >= 0 ? '+' : ''}${ch.toFixed(2)}%</b>`; };
  showLg(rows[rows.length - 1]);
  chart.subscribeCrosshairMove(p => { const i = p.time == null ? -1 : times.indexOf(p.time); showLg(i >= 0 ? rows[i] : rows[rows.length - 1]); });
  // first view: as many recent candles as fit at about 6 px each
  const n = rows.length, nv = Math.max(30, Math.min(110, Math.floor((el.clientWidth - 110) / 9)));   // about 9 px per candle
  chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, n - nv), to: n + 3 });
  // your trades: a round green B (buy) or red S (sell) badge at the price and candle you traded
  const pts = trades.filter(x => x.usd).map(x => { const at = Math.floor(x.at / 1000) + (c.off || 0); let b = null; for (const tm of times) { if (tm <= at) b = tm; else break; }
    return b == null ? null : { ...x, time: b, price: x.usd * k }; }).filter(Boolean);
  if (pts.length) {
    const lay = document.createElement('div'); lay.className = 'tmarks'; el.appendChild(lay);
    lay.innerHTML = pts.map(x => `<span class="tm ${x.side}" title="${esc(`${x.side === 'buy' ? t('buy') : t('sell')} · ${fv(x.price)} · ${new Date(x.at).toLocaleString()}`)}">${x.side === 'buy' ? 'B' : 'S'}</span>`).join('');
    const place = () => { const cv = el.querySelector('.tv-lightweight-charts'), ox = cv?.offsetLeft || 0, oy = cv?.offsetTop || 0;
      // several trades on one candle stack up: buys downward, sells upward, so none hides another
      const seen = {};
      [...lay.children].forEach((nd, i) => { const x = chart.timeScale().timeToCoordinate(pts[i].time), y = main.priceToCoordinate(pts[i].price);
        nd.style.display = x == null || y == null ? 'none' : ''; if (x == null || y == null) return;
        const k = pts[i].time + pts[i].side, n = seen[k] = (seen[k] ?? -1) + 1, dy = (pts[i].side === 'buy' ? 1 : -1) * (n * 24 + 12);
        nd.style.transform = `translate(${x + ox - 11}px, ${y + oy - 11 + dy}px)`; }); };
    let raf = 0; const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); };
    chart.timeScale().subscribeVisibleLogicalRangeChange(later); chart.timeScale().subscribeSizeChange(later); chart.subscribeCrosshairMove(later);
    el.addEventListener('wheel', later, { passive: true }); later(); setTimeout(place, 300);
    const buys = pts.filter(x => x.side === 'buy'), sells = pts.filter(x => x.side === 'sell'), avg = a => a.reduce((s, x) => s + x.price, 0) / a.length;
    if (buys.length) main.createPriceLine({ price: avg(buys), color: '#16a34a', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: L({ zh: '平均买入价', en: 'Avg. entry' }) });
    if (sells.length) main.createPriceLine({ price: avg(sells), color: '#dc2626', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: L({ zh: '平均卖出价', en: 'Avg. exit' }) });
  }
  el._lwc = chart;
  drawTools(LW, el, chart, main);
  // short timeframes keep moving: fetch the newest candles every 30 s
  if (intraday && poll) el._live = setInterval(async () => {
    if (!document.body.contains(el) || el._lwc !== chart) { clearInterval(el._live); return; }
    try { const f = await api(`/api/candles/${sk.id}?tf=${c.tf}`), last = times[times.length - 1];
      for (const r of f.bars) if (r[0] >= last) {
        if (vol) vol.update({ time: r[0], value: r[5], color: (r[4] >= r[1] ? upC : dnC) + '66' });
        if (r[0] > times[times.length - 1]) { times.push(r[0]); rows.push(r); } else rows[rows.length - 1] = r; }
      const sh = shape(rows.slice(-2)); main.update(ct === 'ha' ? shape(rows).pop() : sh[sh.length - 1]);
    } catch {}
  }, 30000);
}
async function drawStock() {
  const el = $('#stChart'); if (!el || !sk.data) return;
  const id = sk.id, tf = sk.tf, s = SB[id], cur = CUR[s.mkt], fv = v => cur + fmt(v);
  $$('[data-tf]').forEach(b => b.classList.toggle('on', b.dataset.tf === tf));
  el.classList.add('kline');
  let c = null;
  if (S.api) { try { c = await api(`/api/candles/${id}?tf=${tf}`); } catch {} }
  if (route !== 'stock-' + id || sk.tf !== tf) return;
  if (!c || c.bars.length < 2) {   // no candles (offline or no data for this timeframe): the daily closing line
    if (!c && tf !== '1d' && S.api) { el.innerHTML = `<div class="empty" style="height:100%;display:grid;place-items:center">${t('chart.none')}</div>`; return; }
    return lineChart(el, sk.data.series, { fv });
  }
  await loadMyTrades(); if (route !== 'stock-' + id || sk.tf !== tf) return;
  const cs = chainOf(id), k = q(id).p / (usd(id, q(id).p) || q(id).p);   // USD -> this listing's currency
  try { const LW = await loadLwc(); if (route !== 'stock-' + id || sk.tf !== tf) return; kChart(LW, el, c, { fv, trades: cs ? myTrades(cs.sym) : [], k, wm: s.code }); }
  catch { lineChart(el, sk.data.series, { fv }); }
}

/* Drawing on a chart: trend line, ray, horizontal and vertical lines, rectangle, Fibonacci retracement and text,
   kept in this browser per page. Drawn in an SVG layer over the chart, so they follow zoom and scroll and
   stay put when the timeframe changes (points are stored as time and price). */
const DRAW_PINK = '#d0499e';
const DTOOLS = [
  ['trend', '趋势线', 'Trend line', '<path d="M3 16L17 4" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="3" cy="16" r="2" fill="currentColor"/><circle cx="17" cy="4" r="2" fill="currentColor"/>', 2],
  ['ray', '射线', 'Ray', '<path d="M3 15L19 5" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="3" cy="15" r="2" fill="currentColor"/>', 2],
  ['h', '水平线', 'Horizontal line', '<path d="M2 10H18" stroke="currentColor" stroke-width="1.8"/><circle cx="10" cy="10" r="2" fill="currentColor"/>', 1],
  ['v', '垂直线', 'Vertical line', '<path d="M10 2V18" stroke="currentColor" stroke-width="1.8"/><circle cx="10" cy="10" r="2" fill="currentColor"/>', 1],
  ['rect', '矩形', 'Rectangle', '<rect x="3" y="5" width="14" height="10" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity=".15"/>', 2],
  ['fib', '斐波那契回撤', 'Fib retracement', '<path d="M2 4H18M2 8H18M2 12H18M2 16H18" stroke="currentColor" stroke-width="1.4"/>', 2],
  ['text', '文字', 'Text', '<path d="M4 4H16M10 4V17" stroke="currentColor" stroke-width="1.8" fill="none"/>', 1],
];
const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
const tnum = tm => typeof tm === 'number' ? tm : typeof tm === 'string' ? Date.parse(tm + 'T00:00:00Z') / 1000 : tm && tm.year ? Date.UTC(tm.year, tm.month - 1, tm.day) / 1000 : NaN;
function drawTools(LW, el, chart, main) {
  const key = 'shao.draw.' + (location.hash || '#') + '.' + el.id;
  // older saves: {t:'l', a:{time,value}, b} and {t:'h', v}
  let items = store.get(key, []).map(d => d.t === 'l' ? { t: 'trend', a: { t: tnum(d.a.time), p: d.a.value }, b: { t: tnum(d.b.time), p: d.b.value } } : d.t === 'h' && d.v != null ? { t: 'h', a: { p: d.v } } : d).filter(d => d && d.t);
  const times = main.data().map(d => tnum(d.time)), N = times.length;
  const step = N > 1 ? (times[N - 1] - times[0]) / (N - 1) : 86400;
  const toLogical = tm => { if (!N) return null; if (tm <= times[0]) return (tm - times[0]) / (times[1] - times[0] || step);
    if (tm >= times[N - 1]) return N - 1 + (tm - times[N - 1]) / (times[N - 1] - times[N - 2] || step);
    let lo = 0, hi = N - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (times[m] <= tm) lo = m; else hi = m; }
    return lo + (tm - times[lo]) / ((times[hi] - times[lo]) || 1); };
  const toTime = lg => { if (lg <= 0) return times[0] + lg * (times[1] - times[0] || step); if (lg >= N - 1) return times[N - 1] + (lg - N + 1) * (times[N - 1] - times[N - 2] || step);
    const i = Math.floor(lg); return times[i] + (lg - i) * (times[i + 1] - times[i]); };
  const X = tm => chart.timeScale().logicalToCoordinate(toLogical(tm)), Y = p => main.priceToCoordinate(p);
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'dlayer'); el.appendChild(svg);
  const hlines = new Map();   // horizontal lines are price lines, so the price shows on the axis
  const bar = document.createElement('div'); bar.className = 'drawbar';
  bar.innerHTML = DTOOLS.map(([k, zh, en, icon]) => `<button data-dt="${k}" title="${lang === 'zh' ? zh : en}"><svg viewBox="0 0 20 20" width="16" height="16">${icon}</svg></button>`).join('')
    + `<span class="dsep"></span><button data-dt="undo" title="${L({ zh: '撤销', en: 'Undo' })}"><svg viewBox="0 0 20 20" width="16" height="16"><path d="M7 5L3 9l4 4M3 9h9a5 5 0 010 10h-2" stroke="currentColor" stroke-width="1.6" fill="none"/></svg></button>`
    + `<button data-dt="clear" title="${L({ zh: '全部清除', en: 'Clear all' })}"><svg viewBox="0 0 20 20" width="16" height="16"><path d="M5 6h10M8 6V4h4v2M6.5 6l1 10h5l1-10" stroke="currentColor" stroke-width="1.6" fill="none"/></svg></button><span class="dhint"></span>`;
  el.appendChild(bar);
  const hint = bar.querySelector('.dhint');
  let mode = null, first = null, hover = null;
  const save = () => store.set(key, items);
  const syncH = () => { for (const [d, pl] of hlines) if (!items.includes(d)) { try { main.removePriceLine(pl); } catch {} hlines.delete(d); }
    for (const d of items) if (d.t === 'h' && !hlines.has(d)) hlines.set(d, main.createPriceLine({ price: d.a.p, color: DRAW_PINK, lineWidth: 2, lineStyle: 0, axisLabelVisible: true, title: '' })); };
  const el2 = (tag, at) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); return n; };
  const render = () => {
    const cv = el.querySelector('.tv-lightweight-charts'); if (!cv) return;
    let ps; try { ps = chart.paneSize(0); } catch { ps = { width: chart.timeScale().width(), height: cv.clientHeight - 30 }; }
    svg.style.left = cv.offsetLeft + 'px'; svg.style.top = cv.offsetTop + 'px'; svg.setAttribute('width', ps.width); svg.setAttribute('height', ps.height);
    svg.replaceChildren();
    const W = ps.width, st = { stroke: DRAW_PINK, 'stroke-width': 2, fill: 'none' };
    const list = first && hover && mode ? [...items, { t: mode, a: first, b: hover, tmp: 1 }] : items;
    for (const d of list) {
      const xa = d.a && d.a.t != null ? X(d.a.t) : null, ya = d.a ? Y(d.a.p) : null, xb = d.b ? X(d.b.t) : null, yb = d.b ? Y(d.b.p) : null;
      const dash = d.tmp ? { 'stroke-dasharray': '5 4' } : {};
      if (d.t === 'trend' && xa != null && xb != null && ya != null && yb != null) svg.append(el2('line', { x1: xa, y1: ya, x2: xb, y2: yb, ...st, ...dash }));
      else if (d.t === 'ray' && xa != null && xb != null && ya != null && yb != null) { const dx = xb - xa || 1e-6, kx = (dx > 0 ? W - xa : -xa) / dx;
        svg.append(el2('line', { x1: xa, y1: ya, x2: xa + dx * kx, y2: ya + (yb - ya) * kx, ...st, ...dash })); }
      else if (d.t === 'v' && xa != null) svg.append(el2('line', { x1: xa, y1: 0, x2: xa, y2: ps.height, ...st }));
      else if (d.t === 'rect' && xa != null && xb != null && ya != null && yb != null) svg.append(el2('rect', { x: Math.min(xa, xb), y: Math.min(ya, yb), width: Math.abs(xb - xa), height: Math.abs(yb - ya), stroke: DRAW_PINK, 'stroke-width': 1.5, fill: DRAW_PINK, 'fill-opacity': .12, ...dash }));
      else if (d.t === 'fib' && xa != null && xb != null) {
        const x0 = Math.min(xa, xb); for (const f of FIB) { const p = d.b.p + (d.a.p - d.b.p) * f, y = Y(p); if (y == null) continue;
          svg.append(el2('line', { x1: x0, y1: y, x2: W, y2: y, stroke: DRAW_PINK, 'stroke-width': 1, 'stroke-opacity': f === 0 || f === 1 ? 1 : .7, ...dash }));
          const tx = el2('text', { x: x0 + 4, y: y - 3, fill: DRAW_PINK, 'font-size': 10.5 }); tx.textContent = `${f} (${fmt(p)})`; svg.append(tx); } }
      else if (d.t === 'text' && xa != null && ya != null) { const tx = el2('text', { x: xa, y: ya, fill: DRAW_PINK, 'font-size': 13, 'font-weight': 600 }); tx.textContent = d.s || ''; svg.append(tx); }
      if (d.tmp && xa != null && ya != null) svg.append(el2('circle', { cx: xa, cy: ya, r: 3, fill: DRAW_PINK }));
    }
  };
  let raf = 0; const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(render); };
  chart.timeScale().subscribeVisibleLogicalRangeChange(later); chart.timeScale().subscribeSizeChange(later);
  el.addEventListener('wheel', later, { passive: true }); el.addEventListener('pointermove', later, { passive: true });
  const need = m => (DTOOLS.find(x => x[0] === m) || [])[4] || 0;
  const setMode = m => { mode = m; first = null; hover = null;
    bar.querySelectorAll('[data-dt]').forEach(b => b.classList.toggle('on', b.dataset.dt === m));
    hint.textContent = !m ? '' : need(m) === 2 ? L({ zh: '点击两个点', en: 'Click two points' }) : m === 'h' ? L({ zh: '点击一个价格', en: 'Click a price' }) : L({ zh: '点击一个位置', en: 'Click a spot' });
    el.classList.toggle('drawing', !!m); later(); };
  bar.onclick = e => { const b = e.target.closest('[data-dt]'); if (!b) return; e.stopPropagation();
    const k = b.dataset.dt;
    if (k === 'clear') { items = []; save(); syncH(); setMode(null); return; }
    if (k === 'undo') { items.pop(); save(); syncH(); setMode(null); return; }
    setMode(mode === k ? null : k); };
  const at = p => { if (!p.point) return null; const lg = chart.timeScale().coordinateToLogical(p.point.x), v = main.coordinateToPrice(p.point.y);
    return lg == null || v == null || !N ? null : { t: toTime(lg), p: v }; };
  // clicks are read from the pointer itself: the chart's own click event drops a quick second click
  const onClick = p => {
    if (!mode) return; const q = at(p); if (!q) return;
    if (need(mode) === 1) { let d = { t: mode, a: q };
      if (mode === 'text') { const s = prompt(L({ zh: '输入文字', en: 'Text' })); if (!s) { setMode(null); return; } d.s = s.slice(0, 80); }
      items.push(d); save(); syncH(); setMode(null); return; }
    if (!first) { first = q; hint.textContent = L({ zh: '再点击第二个点', en: 'Now the second point' }); return; }
    items.push({ t: mode, a: first, b: q }); save(); setMode(null);
  };
  let down = null;
  const pt = e => { const r = svg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  el.addEventListener('pointerdown', e => { down = mode && !e.target.closest('.drawbar') ? { x: e.clientX, y: e.clientY } : null; });
  el.addEventListener('pointerup', e => { if (!down || !mode) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
    const q = pt(e); if (moved > 6 || q.x < 0 || q.y < 0 || q.x > +svg.getAttribute('width') || q.y > +svg.getAttribute('height')) return; onClick({ point: q }); });
  chart.subscribeCrosshairMove(p => { if (mode && first) { const q = at(p); if (q) hover = q; } later(); });
  syncH(); later(); setTimeout(render, 250);
}

/* ------------------------------------------------------------------ calendar */
const ca = { tab: 'all', past: false, data: null };
function eventRow(e) {
  const s = SB[e.id], today = new Date().toISOString().slice(0, 10);
  return `<a class="evrow ${e.date < today ? 'past' : ''}" href="#stock-${e.id}"><span class="evd"><b>${e.date.slice(5).replace('-', '/')}</b><small>${e.date.slice(0, 4)}</small></span>${logo(s)}
    <span class="evn"><span>${esc(L(s.name))}</span><small>${esc(L(e.label))}${e.est ? '' : ''}</small></span><span class="evk ${e.kind}">${t('cal.' + e.kind)}</span></a>`;
}
const viewCalendar = () => `<section class="page"><div class="wrap">${pageHead(t('cal.t'), t('cal.lead'))}${needServer()}
  <div class="tools"><div class="tabs">${['all', 'earnings', 'dividend', 'watch'].map(k => `<button data-catab="${k}" class="${ca.tab === k ? 'on' : ''}">${t('cal.tab.' + k)}</button>`).join('')}</div>
    <label class="chk"><input type="checkbox" id="caPast" ${ca.past ? 'checked' : ''}> ${t('cal.past')}</label></div>
  <div class="panel flush" id="caList"><div class="empty">${t('loading')}</div></div>
  <p class="note2" style="margin-top:12px;font-size:12px">${t('cal.src')}</p></div></section>`;
async function renderCalendar() {
  if (!ca.data) { ca.data = []; if (S.api) { try { ca.data = await api('/api/calendar'); } catch {} } }
  const box = $('#caList'); if (!box) return;
  const today = new Date().toISOString().slice(0, 10), w = watch().filter(k => k.startsWith('stock:')).map(k => k.slice(6));
  let list = ca.data.filter(e => SB[e.id] && (ca.past || e.date >= today) && (ca.tab === 'all' || (ca.tab === 'watch' ? w.includes(e.id) : e.kind === ca.tab)));
  if (ca.past) list = list.slice().reverse();
  if (!list.length) { box.innerHTML = `<div class="empty">${ca.tab === 'watch' && !w.length ? t('cal.noWatch') : t('cal.none')}</div>`; return; }
  const by = {}; list.forEach(e => (by[e.date.slice(0, 7)] ||= []).push(e));
  box.innerHTML = Object.entries(by).map(([m, es]) => `<div class="evm"><h3>${lang === 'zh' ? `${m.slice(0, 4)}年${+m.slice(5)}月` : new Date(m + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h3>${es.map(eventRow).join('')}</div>`).join('');
}

/* ------------------------------------------------------------------ price alerts */
const alerts = () => store.get('shao.alerts', []);
function alertModal(id) {
  const s = SB[id], p = q(id).p;
  modal(`<h2>${t('al.t', esc(L(s.name)))}</h2><p class="note2">${t('al.now', CUR[s.mkt] + fmt(p))}</p>
    <form id="alForm" class="mform"><div class="seg"><label><input type="radio" name="op" value="above" checked><span>${t('al.above')}</span></label><label><input type="radio" name="op" value="below"><span>${t('al.below')}</span></label></div>
    <label>${t('al.price')} (${CUR[s.mkt]})<input class="fld" name="price" inputmode="decimal" value="${fmt(p * 1.05).replace(/,/g, '')}" autocomplete="off"></label>
    <button class="big" type="submit">${t('al.save')} <span class="arr">↗</span></button><p class="note2" style="font-size:12px">${t('al.note')}</p></form>`);
  const f = $('#alForm');
  f.op.forEach?.(r => r.onchange = () => { f.price.value = fmt(p * (f.op.value === 'above' ? 1.05 : 0.95)).replace(/,/g, ''); });
  f.onsubmit = e => {
    e.preventDefault(); const price = +f.price.value; if (!(price > 0)) { f.price.focus(); return; }
    store.set('shao.alerts', [...alerts(), { k: Math.random().toString(36).slice(2, 9), id, op: f.op.value, price, at: Date.now(), fired: null }]);
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    closeModal(); toast(t('al.ok'));
    if (route === 'alerts') render();
  };
}
function checkAlerts() {
  const list = alerts(); let changed = false;
  for (const a of list) {
    if (a.fired || !S.quotes[a.id]) continue;
    const p = S.quotes[a.id].p;
    if (a.op === 'above' ? p >= a.price : p <= a.price) {
      a.fired = Date.now(); changed = true;
      const s = SB[a.id], msg = t('al.hit', L(s.name), t(a.op === 'above' ? 'al.above' : 'al.below'), CUR[s.mkt] + fmt(a.price), CUR[s.mkt] + fmt(p));
      toast(msg);
      try { if ('Notification' in window && Notification.permission === 'granted') new Notification('SHAO 芍', { body: msg, icon: `assets/tiles/${a.id}.png` }); } catch {}
    }
  }
  if (changed) { store.set('shao.alerts', list); if (route === 'alerts') render(); }
}
function viewAlerts() {
  const list = alerts();
  return `<section class="page"><div class="wrap">${pageHead(t('al.page'), t('al.lead'))}
    ${list.length ? `<div class="panel flush"><div class="scroll"><table class="tbl"><thead><tr><th>${t('col.name')}</th><th>${t('al.cond')}</th><th class="r">${t('col.price')}</th><th>${t('al.state')}</th><th></th></tr></thead><tbody>
    ${list.map(a => { const s = SB[a.id]; return `<tr><td><a class="as" href="#stock-${a.id}">${logo(s)}<div><div>${esc(L(s.name))}</div><div class="sub">${codeLabel(s)}</div></div></a></td>
      <td>${t(a.op === 'above' ? 'al.above' : 'al.below')} ${CUR[s.mkt]}${fmt(a.price)}</td><td class="r">${qp(a.id)}</td>
      <td>${a.fired ? `<span class="badge inv">${t('al.fired')} · ${sinceShort(a.fired)}</span>` : `<span class="badge">${t('al.watching')}</span>`}</td>
      <td class="r">${a.fired ? `<button class="btn btn-out sm" data-alrearm="${a.k}">${t('al.rearm')}</button> ` : ''}<button class="btn btn-out sm" data-aldel="${a.k}">${t('al.del')}</button></td></tr>`; }).join('')}
    </tbody></table></div></div>` : `<div class="panel center"><p class="note2">${t('al.none')}</p><a class="btn btn-dark" href="#markets">${t('mk.page')}</a></div>`}
    <p class="note2" style="margin-top:12px;font-size:12px">${t('al.note')}</p></div></section>`;
}

/* ------------------------------------------------------------------ one call */
const viewCall = () => `<section class="page"><div class="wrap"><a class="back" href="#calls">${t('c.back')}</a><div id="callBody"><div class="empty">${t('loading')}</div></div></div></section>`;
async function loadCall(id) {
  let c = S.calls.find(x => x.id === id);
  if (!c && S.api) { try { c = (await api('/api/calls')).find(x => x.id === id); } catch {} }
  if (route !== 'call-' + id || !$('#callBody')) return;
  if (!c) { $('#callBody').innerHTML = `<div class="empty">${t('id.none')}</div>`; return; }
  const [k, aid] = c.asset.split(':'), nm = k === 'stock' ? L(SB[aid]?.name) : L(ixById(aid)?.name);
  $('#callBody').innerHTML = `${pageHead(`${t(c.dir)} ${esc(nm || aid)}`, t('c.one', shortAddr(c.address), day(c.at), c.days), shareBtns('call', c.id, `${t(c.dir)} ${nm} · ${pct(c.ret)} · SHAO`))}
    <div class="panel flush">${callsTable([c])}</div>`;
}

/* ------------------------------------------------------------------ theme */
let theme = store.get('shao.theme', 'dark');
function applyTheme() {
  document.documentElement.classList.toggle('light', theme === 'light');
  const b = $('#theme'); if (b) { b.innerHTML = theme === 'light'
    ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 14.1A8.5 8.5 0 1 1 9.9 3.5a6.6 6.6 0 0 0 10.6 10.6Z"/></svg>'
    : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'; b.title = t(theme === 'light' ? 'th.dark' : 'th.light'); }
  $('meta[name=theme-color]')?.setAttribute('content', theme === 'light' ? '#f5f5f5' : '#1c1c1c');
}

/* ------------------------------------------------------------------ router */
let route = null;
const NAV_OF = { calendar: 'markets', alerts: 'markets', indexes: 'indexes', create: 'indexes', markets: 'markets', trade: 'trade', calls: 'calls', mycalls: 'calls', launch: 'launch', revenue: 'revenue' };
/* ------------------------------------------------------------------ motion: page fade, scroll reveal, count-up */
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const REVEAL = '.sec-h, .tkcard, .step, .place-card h2, .place-card .stats > div, .place-card p, .band h2, .band p, .dev-p, .dev-h, .dev-lead, .sec .center, .grid3 > *, .cta-in > *';
let revObs = null;
function countUp(el) {
  const m = el.textContent.trim().match(/^([^\d]*)([\d,]+(?:\.\d+)?)(.*)$/);
  if (!m || el.dataset.cu) return;
  el.dataset.cu = 1;
  const end = parseFloat(m[2].replace(/,/g, '')), dec = (m[2].split('.')[1] || '').length, comma = m[2].includes(','), t0 = performance.now(), dur = 1100;
  const f = v => { let s = v.toFixed(dec); if (comma) s = Number(s).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }); return m[1] + s + m[3]; };
  const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = f(end * e); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function motion() {
  const app = $('#app');
  app.classList.remove('pg-in'); void app.offsetWidth; app.classList.add('pg-in');
  if (motion.mo) motion.mo.disconnect();
  if (revObs) revObs.disconnect();
  if (RM.matches || !('IntersectionObserver' in window) || document.body.classList.contains('in-studio')) return;
  if (revObs) revObs.disconnect();
  revObs = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in'); revObs.unobserve(e.target);
    e.target.querySelectorAll('.stats b').forEach(countUp);
    if (e.target.matches('.stats > div')) e.target.querySelectorAll('b').forEach(countUp);
  }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  const watch = () => app.querySelectorAll(REVEAL).forEach(el => {
    if (el.classList.contains('rv') || el.closest('.hero')) return;
    const sib = el.parentElement ? [...el.parentElement.children].filter(c => c.matches(REVEAL)) : [];
    el.style.setProperty('--d', Math.min(sib.indexOf(el), 6) * 70 + 'ms');
    el.classList.add('rv'); revObs.observe(el);
  });
  watch();
  // content that arrives later (launch cards, lists) gets the same treatment
  if (motion.mo) motion.mo.disconnect();
  motion.mo = new MutationObserver(() => watch());
  motion.mo.observe(app, { childList: true, subtree: true });
}

function render() {
  const raw = decodeURIComponent(location.hash.slice(1)).replace(/^\//, '');
  const app = $('#app');
  let after = null;
  clearTimeout(tk.timer);
  const studio = raw === 'create' || raw === 'launch';
  document.body.classList.toggle('has-sbar', CONFIG.footer === 'app' && studio);
  document.body.classList.toggle('in-studio', studio);
  if (studio) stNet();
  else lastPage = raw;
  if (raw.startsWith('index-')) { app.innerHTML = viewIndex(); after = () => loadIndexDetail(raw.slice(6)); }
  else if (raw.startsWith('stock-')) { app.innerHTML = viewStock(raw.slice(6)); if (SB[raw.slice(6)]) after = () => loadStock(raw.slice(6)); }
  else if (raw.startsWith('token-')) { app.innerHTML = viewToken(); after = () => loadToken(raw.slice(6)); }
  else if (raw.startsWith('call-')) { app.innerHTML = viewCall(); after = () => loadCall(raw.slice(5)); }
  else if (raw.startsWith('docs-')) app.innerHTML = viewDocs(raw.slice(5));
  else switch (raw) {
    case 'indexes': app.innerHTML = viewExplorer(); after = renderExplorerGrid; break;
    case 'markets': app.innerHTML = viewMarkets(); after = renderMarkets; break;
    case 'trade': app.innerHTML = viewTrade(); break;
    case 'calls': app.innerHTML = viewCalls(); after = renderCalls; break;
    case 'launch': app.innerHTML = viewLaunch(); after = () => { renderLaunchDyn(); renderTokenList(); launchBalance(); }; break;
    case 'create': app.innerHTML = viewCreate(); after = () => { renderPick(); renderWeights(); renderCreatePrev(); }; break;
    case 'revenue': app.innerHTML = viewRevenue(); after = fillRevenue; break;
    case 'holdings': app.innerHTML = viewHoldings(); after = fillHoldings; break;
    case 'watchlist': app.innerHTML = viewWatch(); break;
    case 'mycalls': app.innerHTML = viewMyCalls(); after = fillMyCalls; break;
    case 'calendar': app.innerHTML = viewCalendar(); after = renderCalendar; break;
    case 'alerts': app.innerHTML = viewAlerts(); break;
    case 'verify': app.innerHTML = viewVerify(); after = () => { fillVerify(); loadVerify(); }; break;
    case 'developers': app.innerHTML = viewDevelopers(); break;
    case 'rules': app.innerHTML = viewRules(); break;
    default: app.innerHTML = viewHome(); after = fillHome;
  }
  after && after();
  paintPixels();
  motion();
  const navKey = raw.startsWith('index-') ? 'indexes' : raw.startsWith('stock-') ? 'markets' : raw.startsWith('token-') ? 'launch' : raw.startsWith('call-') ? 'calls' : NAV_OF[raw];
  $$('#nav a, #sbNav a').forEach(a => a.classList.toggle('on', a.dataset.route === navKey));
  $('.head').classList.remove('open');
  if (route !== raw) window.scrollTo(0, 0);
  route = raw;
}
function paintPixels() {
  pmPaint();
  const cp = $('#callsPix'); if (cp) pixelPanel(cp);
  $$('canvas[data-pix]').forEach(pixelSoft);
}
function applyStatic() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.title = lang === 'zh' ? 'SHAO 芍 · 链上发射台，与中国股票配对' : 'SHAO 芍 · On-chain launchpad paired with Chinese stocks';
  $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  $$('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  $$('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  $$('[data-doc]').forEach(el => { el.textContent = (DOCS[el.dataset.doc][lang] || DOCS[el.dataset.doc].en)[0]; });
  $$('.lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
  // Docs open in a new tab: pass the language so they open in the one the site is showing.
  $$('a[href^="docs.html"]').forEach(a => { const [base, hash] = a.getAttribute('href').split('#'); a.setAttribute('href', base.split('?')[0] + '?lang=' + lang + (hash ? '#' + hash : '')); });
  $$('.xhandle').forEach(el => el.textContent = '@' + CONFIG.xHandle);
  $('#xlink').href = X_URL;
  const xf = $('.xfoot'); xf.href = X_URL; xf.textContent = `X · @${CONFIG.xHandle} ↗`;
  $('#demo').textContent = t('demo');
  $$('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
  $('#stX').href = X_URL;
  $('#sbX').href = X_URL; $('#sbX').title = 'X · @' + CONFIG.xHandle;
  if (CONFIG.email) { const m = $('#sbMail'); m.hidden = false; m.href = 'mailto:' + CONFIG.email; m.title = CONFIG.email; }
  $('#sbLang span').textContent = lang === 'zh' ? '中' : 'EN';
  setLive(); sbLeft();
  setWalletLabel();
}

/* ------------------------------------------------------------------ status bar */
// Option A ('merged'): the status row lives at the bottom of the one big footer, on every page.
if (CONFIG.footer !== 'app') {
  document.body.classList.add('foot-merged');
  const row = document.createElement('div'); row.className = 'foot-row';
  const chainLine = $('.foot .chain'); chainLine.replaceWith(row); row.append(chainLine, $('#sbar'));
}
let liveOk = true, skew = 0; // skew = server clock minus this device's clock
const nowSrv = () => Math.max(Date.now() + skew, S.updated ? Date.parse(S.updated) || 0 : 0);
function setLive() { const el = $('#sbLive'); el.classList.toggle('off', !liveOk); el.lastElementChild.textContent = t(liveOk ? 'sb.live' : 'sb.off'); }
async function pingLive() {
  try {
    const r = await fetch((CONFIG.api || '') + '/api/state', { cache: 'no-store' }); liveOk = r.ok;
    const d = Date.parse(r.headers.get('date')); if (d) skew = d - Date.now();
    if (r.ok) { const st = await r.json(), had = (S.chain?.stocks || []).length; S.updated = st.updated; if (st.chain) S.chain = st.chain;
      // the stock-token list arrived after this page was drawn: draw it again so its buy / sell buttons and trade badges show
      if (!had && (S.chain?.stocks || []).length && (route === 'trade' || route === 'indexes' || route === 'home' || route.startsWith('stock-') || route.startsWith('index-'))) render(); }
  } catch { liveOk = false; }
  setLive(); sbLeft();
}
// Trading sessions by exchange clock (weekends closed; public holidays are not known here).
const SESS = { cn: ['Asia/Shanghai', [[570, 690], [780, 900]]], hk: ['Asia/Hong_Kong', [[570, 720], [780, 960]]], us: ['America/New_York', [[570, 960]]] };
function session(k) {
  const [tz, spans] = SESS[k];
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  if (parts.weekday === 'Sat' || parts.weekday === 'Sun') return 'closed';
  const m = +parts.hour * 60 + +parts.minute;
  if (spans.some(([a, b]) => m >= a && m < b)) return 'open';
  return spans.length > 1 && m >= spans[0][1] && m < spans[1][0] ? 'lunch' : 'closed';
}
function sbLeft() {
  const el = $('#sbLeft'); if (!el) return;
  const bnb = S.chain && S.chain.bnbUsd;
  el.innerHTML = (bnb ? `<span class="sb-bnb"><svg width="14" height="14" viewBox="0 0 126.61 126.61" fill="#F3BA2F" aria-label="BNB"><path d="m38.73 53.2 24.59-24.58 24.6 24.6 14.3-14.31-38.9-38.91-38.9 38.9z"/><path d="m0 63.31 14.3-14.31 14.31 14.31-14.31 14.3z"/><path d="m38.73 73.41 24.59 24.59 24.6-24.6 14.31 14.29-38.9 38.91-38.91-38.88z"/><path d="m98 63.31 14.3-14.31 14.31 14.3-14.31 14.32z"/><path d="m77.83 63.3-14.51-14.52-10.73 10.73-1.24 1.23-2.54 2.54 14.51 14.5 14.51-14.47z"/></svg>BNB <b>$${fmt(bnb, 2)}</b></span>` : '');
}
setInterval(pingLive, 60000);
setInterval(sbLeft, 15000);
pingLive();

/* ------------------------------------------------------------------ wallet + signing */
let wallet = null;
let lastPage = '';
function setWalletLabel() { const l = wallet ? shortAddr(wallet) : t('connect'); $('#wallet').textContent = l; $('#stWallet').textContent = l; $('#stWallet').classList.toggle('on', !!wallet); }
function stNet() {
  const c = S.chain, el = $('#stNet'); if (!el) return;
  el.lastElementChild.textContent = c ? (c.id === 56 ? 'BNB Chain' : c.id === 97 ? 'BNB Testnet' : c.name) : 'BNB Chain';
  el.classList.toggle('test', !!c && c.id !== 56);
}
// restricted regions: prices stay visible, but no wallet is connected, so nothing can be bought or launched
function geoBar() { if ($('#geoBar')) return; const b = document.createElement('div'); b.id = 'geoBar'; b.className = 'geobar'; b.textContent = t('geo.bar'); document.body.prepend(b); }
async function connect() {
  if (S.geo && S.geo.blocked) { modal(`<h2>${t('geo.t')}</h2><p class="note2">${t('geo.m')}</p>`); return false; }
  if (wallet) return true;
  if (!eth()) { toast(t('noWallet')); return false; }
  try {
    const [a] = await eth().request({ method: 'eth_requestAccounts' });
    wallet = a; setWalletLabel(); toast(t('connected'));
    if (['launch', 'holdings', 'mycalls'].includes(route) || route.startsWith('token-')) { render(); }
    return true;
  } catch { toast(t('rejected')); return false; }
}
async function switchToBsc() {
  if (CH().id) await ensureChain();
  else {
    try { await eth().request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x38' }] }); }
    catch (e) { if (e.code === 4902) { try { await eth().request({ method: 'wallet_addEthereumChain', params: [{ chainId: '0x38', chainName: 'BNB Smart Chain', nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 }, rpcUrls: ['https://bsc-dataseed.bnbchain.org'], blockExplorerUrls: ['https://bscscan.com'] }] }); } catch {} } }
  }
  fillHoldings();
}
const toHex = s => '0x' + [...new TextEncoder().encode(s)].map(b => b.toString(16).padStart(2, '0')).join('');
async function signedPost(path, action, payload, btn) {
  if (!S.api) { toast(t('srv.fail')); return null; }
  if (!(await connect())) return null;
  const message = `SHAO 芍 · ${action}\n${JSON.stringify(payload)}\n${new Date().toISOString()}`;
  const label = btn?.innerHTML; if (btn) { btn.disabled = true; btn.textContent = t('mc.signing'); }
  try {
    let signature;
    try { signature = await eth().request({ method: 'personal_sign', params: [toHex(message), wallet] }); }
    catch { toast(t('sign.fail')); return null; }
    return await api(path, { method: 'POST', body: JSON.stringify({ message, signature }) });
  } catch (e) { toast(e.message); return null; }
  finally { if (btn) { btn.disabled = false; btn.innerHTML = label; } }
}

/* ------------------------------------------------------------------ modal + toast */
function modal(html) {
  closeModal();
  const m = document.createElement('div'); m.className = 'modal'; m.id = 'modal';
  m.innerHTML = `<div class="mbox" role="dialog" aria-modal="true"><button class="mx" data-close aria-label="${t('close')}">×</button>${html}</div>`;
  document.body.appendChild(m); m.querySelector('select, input, a, button:not(.mx)')?.focus();
}
function closeModal() { $('#modal')?.remove(); }
const ncModal = () => modal(`<h2>${t('nc.t')}</h2><p class="note2" style="font-size:14px;line-height:1.7">${t('nc.s')}</p><a class="btn btn-dark" href="#docs-contracts" data-close>${t('nc.l')}</a>`);
let tt;
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 2800); }

/* ------------------------------------------------------------------ events */
document.addEventListener('click', e => {
  if (e.target.id === 'modal') { closeModal(); return; }
  const el = e.target.closest('button, a'); if (!el) return;
  if (el.matches('[data-close]')) { closeModal(); if (el.tagName === 'BUTTON') return; }
  if (el.matches('[data-lang]')) { lang = el.dataset.lang; try { localStorage.setItem('shao.lang', lang); } catch {} applyStatic(); const y = scrollY; render(); scrollTo(0, y); return; }
  if (el.id === 'wallet' || el.matches('[data-connect]')) { connect(); return; }
  if (el.id === 'burger') { $('.head').classList.toggle('open'); return; }
  if (el.matches('[data-switch]')) { switchToBsc(); return; }
  if (el.matches('[data-nc]')) { e.preventDefault(); ncModal(); return; }
  if (el.matches('[data-makecall]')) { e.preventDefault(); callModal(el.dataset.makecall); return; }
  if (el.matches('[data-mk]')) { mk.tab = el.dataset.mk; return; }
  if (el.matches('[data-star]')) {
    e.preventDefault(); const k = el.dataset.star, w = watch(), on = !w.includes(k);
    store.set('shao.watch', on ? [...w, k] : w.filter(x => x !== k));
    if (route === 'watchlist') render(); else el.outerHTML = starBtn(k);
    return;
  }
  if (el.matches('[data-follow]')) {
    const id = el.dataset.follow, k = 'index:' + id, w = watch(), on = !w.includes(k);
    store.set('shao.watch', on ? [...w, k] : w.filter(x => x !== k));
    el.textContent = t(on ? 'id.following' : 'id.follow');
    if (S.api) api('/api/follow', { method: 'POST', body: JSON.stringify({ id, on }) }).catch(() => {});
    return;
  }
  if (el.matches('[data-itf]')) { det.tf = el.dataset.itf; drawIxChart(); return; }
  if (el.matches('[data-tunit]')) { tk.unit = el.dataset.tunit; store.set('shao.tunit', tk.unit); renderToken(); return; }
  if (el.matches('[data-ttf]')) { tk.tf = el.dataset.ttf; store.set('shao.ttf', tk.tf); drawTokenChart(); return; }
  if (el.matches('[data-tab]')) { ex.tab = el.dataset.tab; $$('[data-tab]').forEach(b => b.classList.toggle('on', b === el)); renderExplorerGrid(); return; }
  if (el.matches('[data-mtab]')) { mk.tab = el.dataset.mtab; $$('[data-mtab]').forEach(b => b.classList.toggle('on', b === el)); renderMarkets(); return; }
  if (el.matches('[data-ctab2]')) { cl.tab = el.dataset.ctab2; $$('[data-ctab2]').forEach(b => b.classList.toggle('on', b === el)); renderCalls(); return; }
  if (el.id === 'laGo') { if (!wallet) connect(); else if (!la.name.trim() || !la.tk.trim()) $('#laName').focus(); else doLaunch(el); return; }
  if (el.matches('[data-pick]')) { la.sel = la.sel === el.dataset.pick ? '' : el.dataset.pick; $$('[data-pick]').forEach(b => b.classList.toggle('on', b.dataset.pick === la.sel)); renderLaunchDyn(); return; }
  if (el.matches('[data-lstk]')) { lt.stock = el.dataset.lstk; renderTokenList(); return; }
  if (el.matches('[data-ltab]')) { lt.tab = el.dataset.ltab; $$('[data-ltab]').forEach(b => b.classList.toggle('on', b === el)); renderTokenList(); return; }
  if (el.matches('[data-jump]')) { e.preventDefault(); $('#' + el.dataset.jump)?.scrollIntoView({ behavior: 'smooth' }); return; }
  if (el.id === 'tkGo') { doTrade(el); return; }
  if (el.id === 'tkCollect') { doCollect(el); return; }
  if (el.matches('[data-quick]')) {
    const v = el.dataset.quick;
    if (v.endsWith('%')) { if (tk.tbal != null) loadEthers().then(E => { $('#tkAmt').value = E.formatEther(tk.tbal * BigInt(parseInt(v)) / 100n); tokenQuote(); }); }
    else { $('#tkAmt').value = v; tokenQuote(); }
    return;
  }
  if (el.matches('[data-basket]')) { e.preventDefault(); basketModal(el.dataset.basket); return; }
  if (el.matches('[data-swap]')) { swapModal(el.dataset.swap); return; }
  if (el.matches('[data-alert]')) { alertModal(el.dataset.alert); return; }
  if (el.matches('[data-aldel]')) { store.set('shao.alerts', alerts().filter(a => a.k !== el.dataset.aldel)); render(); return; }
  if (el.matches('[data-alrearm]')) { store.set('shao.alerts', alerts().map(a => a.k === el.dataset.alrearm ? { ...a, fired: null } : a)); render(); return; }
  if (el.matches('[data-copy]')) { navigator.clipboard?.writeText(el.dataset.copy).then(() => toast(t('sh.copied')), () => toast(el.dataset.copy)); return; }
  if (el.matches('[data-tf]')) { sk.tf = el.dataset.tf; store.set('shao.tf', sk.tf); drawStock(); return; }
  if (el.matches('[data-indm]')) { const m = el.nextElementSibling, was = m.hidden; $$('.kbar .indm').forEach(x => { x.hidden = true; }); m.hidden = !was; return; }
  if (el.matches('[data-ct]')) { store.set('shao.ctype', el.dataset.ct); const bar = el.closest('.kbar'); bar.querySelector('.ctm').hidden = true;
    bar.querySelector('.ctm').previousElementSibling.innerHTML = CT_ICON[el.dataset.ct]; bar.querySelectorAll('[data-ct]').forEach(b => b.classList.toggle('on', b === el));
    route.startsWith('index-') ? drawIxChart() : route.startsWith('token-') ? drawTokenChart() : drawStock(); return; }
  if (el.matches('[data-klog]')) { const on = !store.get('shao.log', false); store.set('shao.log', on); el.classList.toggle('on', on);
    const ch = el.closest('.kpanel')?.querySelector('.kline')?._lwc; if (ch) ch.priceScale('right').applyOptions({ mode: on ? 1 : 0 }); return; }
  if (el.matches('[data-kshot]')) { const ch = el.closest('.kpanel')?.querySelector('.kline')?._lwc; if (!ch) return;
    const a = document.createElement('a'); a.download = `shao-${route}-${new Date().toISOString().slice(0, 10)}.png`; a.href = ch.takeScreenshot().toDataURL('image/png'); a.click(); return; }
  if (el.matches('[data-kfull]')) { const pn = el.closest('.kpanel'); if (!pn) return;
    if (document.fullscreenElement) document.exitFullscreen(); else if (pn.requestFullscreen) pn.requestFullscreen().catch(() => pn.classList.toggle('kmax')); else pn.classList.toggle('kmax'); return; }
  if (el.matches('[data-catab]')) { ca.tab = el.dataset.catab; $$('[data-catab]').forEach(b => b.classList.toggle('on', b === el)); renderCalendar(); return; }
  if (el.dataset.scroll) { const id = el.dataset.scroll; setTimeout(() => { const x = document.getElementById(id); x && x.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 300); }
  if (el.id === 'sbLang') { lang = lang === 'zh' ? 'en' : 'zh'; try { localStorage.setItem('shao.lang', lang); } catch {} applyStatic(); const y = scrollY; render(); scrollTo(0, y); return; }
  if (el.id === 'theme' || el.id === 'sbTheme') { theme = theme === 'light' ? 'dark' : 'light'; store.set('shao.theme', theme); applyTheme(); return; }
  if (el.matches('[data-ctab]')) { cr.tab = el.dataset.ctab; $$('[data-ctab]').forEach(b => b.classList.toggle('on', b === el)); renderPick(); return; }
  if (el.matches('[data-add]')) {
    const id = el.dataset.add, i = cr.picks.findIndex(p => p.id === id);
    if (i >= 0) cr.picks.splice(i, 1); else if (cr.picks.length >= 20) { toast(t('maxPick')); return; } else cr.picks.push({ id, w: 0 });
    renderPick(); renderWeights(); renderCreatePrev(); return;
  }
  if (el.matches('[data-del]')) { cr.picks = cr.picks.filter(p => p.id !== el.dataset.del); renderPick(); renderWeights(); renderCreatePrev(); return; }
  if (el.id === 'crEq') { const n = cr.picks.length, b = Math.floor(10000 / n) / 100; cr.picks.forEach((p, i) => p.w = i === 0 ? Math.round((100 - b * (n - 1)) * 100) / 100 : b); renderWeights(); renderCreatePrev(); return; }
  if (el.id === 'crNorm') {
    const tot = cr.picks.reduce((a, p) => a + (+p.w || 0), 0);
    if (!tot) { $('#crEq').click(); return; }
    cr.picks.forEach(p => p.w = Math.round((+p.w || 0) / tot * 10000) / 100);
    const diff = Math.round((100 - cr.picks.reduce((a, p) => a + p.w, 0)) * 100) / 100; cr.picks[0].w = Math.round((cr.picks[0].w + diff) * 100) / 100;
    renderWeights(); renderCreatePrev(); return;
  }
  if (el.id === 'crPub') {
    signedPost('/api/indexes', 'publish-index', { name: cr.name.trim(), tk: cr.tk, sector: cr.sector, summary: cr.sum.trim(), thesis: cr.th.trim(), picks: cr.picks.map(p => ({ id: p.id, w: +p.w })) }, el)
      .then(ix => { if (!ix) return; S.indexes.push(ix); toast(t('pubOk')); Object.assign(cr, { name: '', tk: '', sum: '', th: '', picks: [] }); location.hash = 'index-' + ix.id; });
  }
});

/* ------------------------------------------------------------------ search palette (click the header search or press ⌘K) */
const ck = { q: '', i: 0, rows: [] };
function cmdkRows(q) {
  const lv = q.trim().toLowerCase(), has = (...xs) => !lv || xs.some(x => (x || '').toLowerCase().includes(lv));
  const st = STOCKS.filter(s => has(s.name.en, s.name.zh, s.code, s.id)).map(s => ({ href: '#stock-' + s.id, ic: logo(s), nm: L(s.name), sub: `${codeLabel(s)} · ${L(MKT_LABEL[s.mkt])}`, k: L({ zh: '股票', en: 'Stock' }) }));
  const ix = S.indexes.filter(i => has(i.name.en, i.name.zh, i.tk, i.id)).map(i => ({ href: '#index-' + i.id, ic: SB[i.m[0]] ? logo(SB[i.m[0]]) : '', nm: L(i.name), sub: `$${i.tk} · ${t('constituents', i.m.length)}`, k: L({ zh: '指数', en: 'Index' }) }));
  return lv ? [...st, ...ix].slice(0, 60) : [...st.slice(0, 12), ...ix];
}
function cmdkRender() {
  const box = $('#ckList'); if (!box) return;
  ck.rows = cmdkRows(ck.q); ck.i = Math.min(ck.i, Math.max(0, ck.rows.length - 1));
  box.innerHTML = ck.rows.length ? ck.rows.map((r, n) => `<a class="ck-row ${n === ck.i ? 'on' : ''}" href="${r.href}" data-ck="${n}">${r.ic}<div class="ck-tx"><div class="ck-nm">${esc(r.nm)}</div><div class="ck-sub">${esc(r.sub)}</div></div><span class="ck-k">${r.k}</span></a>`).join('')
    : `<div class="ck-none">${L({ zh: '没有找到结果', en: 'No results' })}</div>`;
}
function cmdkMove(d) {
  if (!ck.rows.length) return;
  ck.i = (ck.i + d + ck.rows.length) % ck.rows.length;
  $$('#ckList .ck-row').forEach((r, n) => r.classList.toggle('on', n === ck.i));
  $(`#ckList [data-ck="${ck.i}"]`)?.scrollIntoView({ block: 'nearest' });
}
function cmdkOpen() {
  if ($('#cmdk')) { $('#ckQ').focus(); return; }
  ck.q = ''; ck.i = 0;
  const el = document.createElement('div'); el.id = 'cmdk'; el.className = 'ck-bg';
  el.innerHTML = `<div class="ck" role="dialog" aria-modal="true" aria-label="${esc(t('search'))}">
    <input id="ckQ" class="ck-q" autocomplete="off" spellcheck="false" placeholder="${esc(L({ zh: '搜索股票、代码或指数（腾讯、600519、BABA、中国 AI）', en: 'Search a stock, code or index (Tencent, 600519, BABA, China AI)' }))}">
    <div class="ck-list" id="ckList"></div>
    <div class="ck-foot"><span><kbd>↑↓</kbd> ${L({ zh: '选择', en: 'select' })}</span><span><kbd>↵</kbd> ${L({ zh: '打开', en: 'open' })}</span><span><kbd>esc</kbd> ${L({ zh: '关闭', en: 'close' })}</span></div></div>`;
  document.body.appendChild(el); document.body.classList.add('ck-open');
  cmdkRender(); $('#ckQ').focus();
  el.addEventListener('mousedown', e => { if (e.target === el) cmdkClose(); });
  el.addEventListener('mousemove', e => { const r = e.target.closest('[data-ck]'); if (r && +r.dataset.ck !== ck.i) { ck.i = +r.dataset.ck; $$('#ckList .ck-row').forEach((x, n) => x.classList.toggle('on', n === ck.i)); } });
  el.addEventListener('click', e => { if (e.target.closest('[data-ck]')) cmdkClose(); });
  $('#ckQ').addEventListener('input', e => { ck.q = e.target.value; ck.i = 0; cmdkRender(); $('#ckList').scrollTop = 0; });
  $('#ckQ').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); cmdkMove(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); cmdkMove(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); const r = ck.rows[ck.i]; if (r) { cmdkClose(); location.hash = r.href.slice(1); } }
  });
}
document.addEventListener('focusin', e => { if (e.target.id === 'gsearch') { e.target.blur(); cmdkOpen(); } });
document.addEventListener('mousedown', e => { if (e.target.closest('label.search')) { e.preventDefault(); cmdkOpen(); } });
function cmdkClose() { $('#cmdk')?.remove(); document.body.classList.remove('ck-open'); }

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal(); cmdkClose(); }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); cmdkOpen(); }
});
document.addEventListener('input', e => {
  const el = e.target, id = el.id;
  if (id === 'exQ') { ex.q = el.value; renderExplorerGrid(); }
  if (id === 'mkQ') { mk.q = el.value; renderMarkets(); }
  if (id === 'laName') { la.name = el.value; $('#laNameC').textContent = `${el.value.length}/32`; renderLaunchDyn(); }
  if (id === 'tkAmt') { el.value = el.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1'); tokenQuote(); }
  if (id === 'laTk') { el.value = el.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); la.tk = el.value; renderLaunchDyn(); }
  if (id === 'laDesc') { la.desc = el.value; $('#laDescC').textContent = `${el.value.length}/280`; }
  if (el.dataset.la) la[el.dataset.la] = el.value;
  if (id === 'laBuy') { el.value = el.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1'); la.buy = el.value; renderLaunchDyn(); }
  if (id === 'crName') { cr.name = el.value; $('#crNameC').textContent = `${el.value.length}/24`; renderCreatePrev(); }
  if (id === 'crTk') { el.value = el.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); cr.tk = el.value; renderCreatePrev(); }
  if (id === 'crSum') { cr.sum = el.value; $('#crSumC').textContent = `${el.value.length}/80`; }
  if (id === 'crTh') { cr.th = el.value; $('#crThC').textContent = `${el.value.length}/1200`; }
  if (id === 'crQ') { cr.q = el.value; renderPick(); }
  const row = el.closest('[data-w]');
  if (row) { const p = cr.picks.find(x => x.id === row.dataset.w), v = Math.max(0, Math.min(100, +el.value || 0)); p.w = v; $$('input', row).forEach(i => { if (i !== el) i.value = v; }); renderCreatePrev(); }
});
document.addEventListener('change', e => {
  const id = e.target.id;
  if (id === 'exSector') { ex.sector = e.target.value; renderExplorerGrid(); }
  if (id === 'exMkt') { ex.mkt = e.target.value; renderExplorerGrid(); }
  if (id === 'crSector') cr.sector = e.target.value;
  if (id === 'caPast') { ca.past = e.target.checked; renderCalendar(); }
  if (e.target.dataset.ind) { const k = e.target.dataset.ind, on = indOn().filter(x => x !== k); if (e.target.checked) on.push(k); store.set('shao.ind', on); route.startsWith('index-') ? drawIxChart() : route.startsWith('token-') ? drawTokenChart() : drawStock(); }
  if (e.target.name === 'tkSide') { tk.side = e.target.value; renderToken(); tokenBalances(); }
  if (e.target.name === 'tkPay') { tk.pay = e.target.value; renderToken(); tokenBalances(); }
  if (id === 'laImg' && e.target.files[0]) {
    // read as a data: URL (the page's security policy blocks blob: images), crop to a square, shrink to 256 px
    const img = new Image(), rd = new FileReader();
    img.onload = () => { const c = document.createElement('canvas'), z = 256, m = Math.min(img.width, img.height); c.width = c.height = z; c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, z, z); la.img = c.toDataURL('image/jpeg', .85); $('#upl').innerHTML = `<img src="${la.img}" alt=""><input type="file" accept="image/*" id="laImg" hidden>`; renderLaunchDyn(); };
    img.onerror = () => toast(L({ zh: '无法读取这张图片，请换成 JPG 或 PNG', en: 'Could not read this image; try a JPG or PNG' }), 'err');
    rd.onload = () => { img.src = rd.result; }; rd.readAsDataURL(e.target.files[0]);
  }
});
window.addEventListener('hashchange', render);
let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const cp = $('#callsPix'); if (cp) pixelPanel(cp); }, 150); });
if (eth()?.on) eth().on('accountsChanged', a => { wallet = a[0] || null; setWalletLabel(); if (['launch', 'holdings', 'mycalls'].includes(route)) render(); });

/* ------------------------------------------------------------------ start */
(async () => {
  applyTheme();
  applyStatic();
  S.indexes = demoIndexes();
  render();
  await loadState();
  await Promise.all([loadIndexes(), loadCalls()]);
  checkAlerts();
  if (S.api && !['create'].includes(route) && !route.startsWith('token-')) { const y = scrollY; render(); scrollTo(0, y); }
  if (route.startsWith('token-')) loadToken(route.slice(6));
  setInterval(async () => {          // live quotes every 20 s, painted in place
    if (!S.api || document.hidden) return;
    await loadState(); paintQuotes(); checkAlerts();
    const u = $('#upd'); if (u) u.textContent = t('updated', cnTime(S.updated) + ' ' + t('sb.bj'));
  }, 20000);
})();
})();
