import { planeFacts, planeType, startExtras } from './extras.js';
import { startMarket } from './market-panel.js';
import { box, flyTo, kick, layer, onPick, portrait, setLayer, show, view, idleFor } from './globe.js';
const safeUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = 14, DAY = 864e5, dayName = t => { const d = new Date(t); return `${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()}`; };
let reports = [], rows = [], today = 0, live = false, filter = 'all', open = null;

/* ---------- LINKS ---------- */
const coin = CONFIG.contract;
for (const [id, url] of [['btnPump', coin && 'https://pump.fun/coin/' + coin], ['caBuy', coin && 'https://pump.fun/coin/' + coin], ['btnChart', coin && 'https://dexscreener.com/solana/' + coin], ['btnX', CONFIG.x], ['xTop', CONFIG.x]]) {
  const a = $(id); if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; } else { a.setAttribute('aria-disabled', 'true'); a.append(el('small', '', 'Soon')); }
}
if (coin) $('caText').textContent = coin; else $('caCopy').disabled = true;
$('caCopy').onclick = async () => { try { await navigator.clipboard.writeText(coin); $('caCopy').textContent = 'Copied'; } catch { getSelection().selectAllChildren($('caText')); } setTimeout(() => $('caCopy').textContent = 'Copy', 1500); };

/* ---------- READ THE WIRE ---------- */
const plain = s => s.replace(/<ref[^>]*>.*?<\/ref>|<!--.*?-->|<[^>]+>/g, '').replace(/\{\{slink\|([^|}]*)\|?([^}]*)\}\}/gi, '$1 $2').replace(/\{\{[^}]*\}\}/g, '').replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1').replace(/'{2,}/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
function parseDay(title, wiki) {
  const m = title.match(/(\d{4}) (\w+) (\d+)$/), sec = wiki.match(/'''Armed conflicts? and attacks?'''([\s\S]*?)(?=\n'''|\n<!--|$)/i); if (!m || !sec) return [];
  const t = Date.UTC(+m[1], MONTHS.indexOf(m[2]), +m[3]), path = [], out = [];
  for (const line of sec[1].split('\n')) {
    const l = line.match(/^(\*+)\s*(.*)/); if (!l) continue; const n = l[1].length; path.length = Math.min(path.length, n - 1);
    const s = []; const body = l[2].replace(/\[(https?:\/\/\S+)\s+([^\]]*)\]/g, (_, u, name) => { s.push([plain(name).replace(/^\(|\)$/g, '') || 'Source', u]); return ''; });
    if (!s.length) { path[n - 1] = l[2]; continue; }
    const text = plain(body), topic = path.filter(Boolean).join(' ');
    const c = [topic, text].map(x => CONFLICTS.filter(c => c.re.test(x)));
    // The deepest topic decides: "Iraq in the 2026 Iran war" still belongs to the Iran war.
    const conf = (c[0][0] || c[1][0])?.id || 'other';
    const spots = PLACES.filter(p => new RegExp('\\b' + p[0] + '\\b').test(text));
    const kind = /ceasefire|truce|peace (deal|talks|agreement)|prisoner(s)? (swap|exchange)|exchange .*prisoners/i.test(text) ? 'peace' : /strike|bomb|missile|drone|shell|explo|artillery/i.test(text) ? 'strike' : 'clash';
    out.push({ t, text, topic: plain(path.filter(Boolean).pop() || ''), conf, spots, kind, s });
  }
  return out;
}
function load(pages, isLive) {
  const list = pages.flatMap(([t, w]) => parseDay(t, w)); if (!list.length) return false;
  reports = list.sort((a, b) => b.t - a.t); live = isLive; today = isLive ? Date.UTC(...(d => [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()])(new Date())) : reports[0].t;
  rows = CONFLICTS.map(c => {
    const r = reports.filter(x => x.conf === c.id), age = x => Math.round((today - x.t) / DAY), days = Array(DAYS).fill(0);
    r.forEach(x => { const a = age(x); if (a >= 0 && a < DAYS) days[DAYS - 1 - a]++; });
    const sum = r.reduce((a, x) => a + 0.5 ** (Math.max(0, age(x)) / 4), 0), heat = Math.round(100 * (1 - Math.exp(-sum / 3.2)));
    const now = days.slice(7).reduce((a, b) => a + b, 0), was = days.slice(0, 7).reduce((a, b) => a + b, 0);
    return { ...c, r, days, heat, now, was, trend: now > was * 1.2 ? 'up' : now < was * 0.8 ? 'down' : 'flat', lvl: heat >= 65 ? 3 : heat >= 40 ? 2 : heat >= 15 ? 1 : 0 };
  }).filter(c => c.r.length).sort((a, b) => b.heat - a.heat);
  // Stickers and missile paths come from the last three days that name a city.
  const spots = new Map();
  for (const x of reports.filter(x => today - x.t <= 3 * DAY)) for (const p of x.spots) { const s = spots.get(p[0]) || { name: p[0], lat: p[1], lon: p[2], side: p[3], kind: x.kind, conf: x.conf, items: [] }; s.items.push(x); spots.set(p[0], s); }
  baseStickers = [...spots.values()]; const stickers = baseStickers, tracks = stickers.filter(s => s.side && s.items.some(x => x.conf === 'iran' && x.kind === 'strike')).slice(0, 9).flatMap((s, i) => s.side === 'ir' ? [{ a: i % 2 ? [24, 61] : [31.3, 34.9], b: [s.lat, s.lon], c: '#5cb6ff' }] : [[34.3, 47.1], [32.6, 47.9]].map(a => ({ a, b: [s.lat, s.lon], c: '#ff4a3d' })));
  setLayer({ tracks, dots: rows }); mapNews();
  render(); return true;
}
async function refresh() {
  const q = [...Array(DAYS)].map((_, i) => { const d = new Date(Date.now() - i * DAY); return `Portal:Current events/${d.getUTCFullYear()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`; });
  try {
    // Our own server keeps a shared copy; static hosts do not have it, so ask Wikipedia directly.
    let r = await fetch('api/wire', { signal: AbortSignal.timeout(9000) }).catch(() => null);
    if (!r?.ok || !/json/.test(r.headers.get('content-type'))) r = await fetch('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', format: 'json', formatversion: '2', origin: '*', titles: q.join('|') }), { signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw new Error(r.status);
    const pages = (await r.json()).query.pages.filter(p => p.revisions).map(p => [p.title, p.revisions[0].slots.main.content]);
    if (load(pages, true)) { status(); return; }
  } catch { /* fall through to the saved copy */ }
  if (!reports.length) { try { load(Object.entries(await (await fetch('seed.json')).json()), false); } catch { /* nothing to show */ } } else live = false;
  status();
}
function status() {
  $('status').classList.toggle('off', !live); $('statusText').textContent = live ? 'Live' : reports.length ? `Saved ${dayName(today)}` : 'No data';
  $('srcStatus').textContent = live ? `Connected. Last check ${new Date().toISOString().slice(11, 16)} UTC, ${reports.length} reports.` : reports.length ? `The live source is not answering. You are seeing reports saved on ${dayName(today)}.` : 'The reports could not be loaded.';
  if (!reports.length) $('list').replaceChildren(el('li', 'empty', 'Reports could not be loaded. Retrying soon.'));
}

/* ---------- SIDEBAR ---------- */
const TABS = ['wire', 'active', 'planes', 'nukes', 'market', 'tv', 'lobby', 'coin'];
const cut = (s, n) => s.length > n ? s.slice(0, n).replace(/[\s,]+\S*$/, '') + '…' : s;
function flags(f) { const w = el('span', 'flags'); for (const k of f) { const i = el('img'); i.src = `flags/${k}.svg`; i.alt = ''; w.append(i); } return w; }
function bars(c, cls) { const m = Math.max(...c.days, 1), w = el('span', cls); w.setAttribute('aria-hidden', 'true'); c.days.forEach((n, i) => { const b = el('i'); b.style.height = Math.max(6, n / m * 100) + '%'; if (!n) b.className = 'nil'; b.title = `${dayName(today - (DAYS - 1 - i) * DAY)}: ${n}`; w.append(b); }); return w; }
const trendText = c => !c.was ? 'New this week' : c.trend === 'flat' ? 'Steady' : `${c.trend === 'up' ? '▲' : '▼'} ${c.was} → ${c.now} reports`;
function renderList() {
  const q = $('search').value.trim().toLowerCase(), f = $('filters'); f.replaceChildren();
  for (const [id, n] of [['all', 'All'], ['up', 'Rising'], ['flat', 'Steady'], ['down', 'Easing']]) { const b = el('button', '', n); b.append(el('small', '', id === 'all' ? rows.length : rows.filter(r => r.trend === id).length)); b.setAttribute('aria-pressed', filter === id); b.onclick = () => { filter = id; renderList(); }; f.append(b); }
  const list = rows.filter(c => (filter === 'all' || c.trend === filter) && (c.name + c.label).toLowerCase().includes(q));
  $('list').replaceChildren(...list.map(c => {
    const li = el('li'), b = el('button', 'row lv' + c.lvl), m = el('span', 'mid'); m.append(el('b', '', c.name), el('small', c.trend, trendText(c)));
    const h = el('strong', '', c.heat); h.setAttribute('aria-label', `Heat ${c.heat}`); b.append(flags(c.f), m, bars(c, 'spark'), h); b.onclick = () => select(c.id); li.append(b); return li;
  }));
  if (!list.length && rows.length) $('list').append(el('li', 'empty', 'No conflict matches that.'));
}
function reportNode(x) {
  const d = el('article', 'rep'); d.append(el('small', '', dayName(x.t) + (x.topic ? ' · ' + cut(x.topic, 60) : '')), el('p', '', x.text)); const s = el('div', 'src');
  for (const [n, u] of x.s) { const h = safeUrl(u); if (!h) continue; const a = el('a', '', n); a.href = h; a.target = '_blank'; a.rel = 'noopener'; s.append(a); } d.append(s); return d;
}
function select(id, move = true) {
  const c = rows.find(r => r.id === id); if (!c) return; open = id; layer.sel = id; tab('active');
  const back = el('button', 'back', '← All conflicts'), h = el('div', 'd-head'), st = el('div', 'd-stats'); back.onclick = () => { open = layer.sel = null; $('detail').hidden = true; $('listView').hidden = false; kick(); };
  h.append(flags(c.f), el('h2', '', c.name)); for (const [n, v] of [['Heat', c.heat], ['Last 7 days', c.now], ['Since', c.since || 'Long-running']]) { const s = el('div'); s.append(el('small', '', n), el('b', '', v)); st.append(s); }
  $('detail').replaceChildren(back, h, st, el('small', 'cap', 'Reports per day, last 14 days'), bars(c, 'chart lv' + c.lvl), ...c.r.map(reportNode)); $('detail').hidden = false; $('listView').hidden = true; $('p-active').scrollTop = 0;
  if (move) id === 'iran' ? flyTo(30, 47.5, box.w < 600 ? 3.1 : 3.7) : flyTo(c.lat, c.lon, ['gaza', 'lebanon'].includes(id) ? 10 : 4); kick();
}
function tab(id) { layer.nukes = id === 'nukes'; $('legend').hidden = layer.nukes; $('popup').hidden = true; kick(); for (const t of TABS) { $('t-' + t).setAttribute('aria-selected', t === id); $('p-' + t).hidden = t !== id; } dispatchEvent(new Event(id === 'tv' ? 'tvopen' : 'tvclose')); }
for (const t of TABS) $('t-' + t).onclick = () => { tab(t); if (t === 'nukes') flyTo(46, 58, 0.86); };
$('nukeList').append(...NUKES.map(n => {
  const li = el('li'), b = el('button', 'row nuke'), m = el('span', 'mid'), bar = el('span', 'nbar'), i = el('i'); i.style.width = Math.max(1, n.total / 54.2) + '%'; bar.append(i);
  m.append(el('b', '', n.name), el('small', '', `${n.dep ? n.dep.toLocaleString('en-US') : 'None known'} ready · ${n.stock.toLocaleString('en-US')} in service`), bar); if (n.note) m.append(el('small', '', n.note));
  b.append(flags([n.id]), m, el('strong', '', n.total.toLocaleString('en-US'))); b.onclick = () => pickNuke(n); li.append(b); return li;
}));
function pickNuke(n) { layer.sel = n.id; flyTo(n.lat, n.lon, 1.9); }
$('search').oninput = renderList;
function render() {
  renderList(); if (open) { const y = $('p-active').scrollTop; select(open, false); $('p-active').scrollTop = y; }
  ticker(); say(); kick();
}
function ticker() {
  const top = news.length ? news.slice(0, 16).map(n => [n.title, n.source]) : reports.slice(0, 16).map(x => [cut(x.text, 110), '']), t = $('ticker'), key = top.join();
  if (t.dataset.key === key) return; t.dataset.key = key;
  t.replaceChildren(...[0, 1].flatMap(() => top.map(([x, s]) => { const n = el('span'); if (s) n.append(el('em', '', s)); n.append(x); return n; }))); t.style.animationDuration = top.length * 10 + 's';
}
let turn = 0; function say() { const l = news.length ? news.slice(0, 12).map(n => n.title) : reports.slice(0, 12).map(r => r.text); if (l.length) $('bubble').textContent = cut(l[turn++ % l.length], 105); }

/* ---------- THE WIRE ---------- */
let news = [], newsAt = 0, known = null; const arrived = new Map();
const ago = t => { const m = Math.max(0, Math.floor((Date.now() - t) / 6e4)); return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} hr ago` : `${Math.floor(m / 1440)} d ago`; };
function story(n, i) {
  const a = el('a', 'story' + (i ? '' : ' lead') + (known && !known.has(n.url) ? ' fresh' : '')), pic = el('span', 'pic', n.source), tx = el('span', 'tx'), by = el('span', 'by'), tm = el('time', '', ago(n.t)), src = safeUrl(n.img);
  a.href = safeUrl(n.url) || '#'; a.target = '_blank'; a.rel = 'noopener'; tm.dataset.t = n.t; tm.dateTime = new Date(n.t).toISOString();
  if (src) { const im = el('img'); im.alt = ''; im.loading = i < 6 ? 'eager' : 'lazy'; im.referrerPolicy = 'no-referrer'; im.onerror = () => im.remove(); im.src = src; pic.append(im); }
  if (known && !known.has(n.url)) arrived.set(n.url, Date.now()); if (Date.now() - (arrived.get(n.url) || 0) < 12e4) by.append(el('mark', '', 'NEW')); by.append(el('b', '', n.source), tm); tx.append(el('strong', '', n.title), by); a.append(pic, tx); return a;
}
function ages() { document.querySelectorAll('#wire time').forEach(t => t.textContent = ago(+t.dataset.t)); if (!newsAt) return; const s = Math.max(0, Math.round((Date.now() - newsAt) / 1000)); $('wireAge').textContent = s < 90 ? `Updated ${s} s ago` : `Updated ${Math.round(s / 60)} min ago`; $('p-wire').classList.toggle('stale', s > 900); }
async function pullNews() {
  try {
    const r = await fetch('api/news', { signal: AbortSignal.timeout(15000) }); if (!r.ok || !/json/.test(r.headers.get('content-type'))) throw new Error('no wire');
    const j = await r.json(); newsAt = j.at; const same = known && j.items.length === news.length && j.items.every((n, i) => n.url === news[i].url && n.title === news[i].title && n.img === news[i].img); news = j.items; feedMap(j.map || j.items);
    if (!same) { $('wire').replaceChildren(...news.map(story)); known = new Set(news.map(n => n.url)); ticker(); } if (!news.length) $('wire').replaceChildren(el('p', 'empty', 'No conflict headlines in the last 24 hours.'));
  } catch { if (!known) { $('t-wire').hidden = true; if (!$('p-wire').hidden) tab('active'); } }   // Static copies of the site have no wire.
  ages();
}

/* ---------- THE WIRE ON THE MAP ---------- */
let mapped = [], seenMap = null, queue = [], toastUntil = 0; const HAPPENED = /strikes? (on|in|against)|struck|attack|explosion|blast|missile|bomb|shell|drone|siren|kill|raid|fire|clash|invad|ceasefire|truce|launch|closes? .*airspace|closed its airspace|retaliat/i;
const TALK = /\b(condemn|denounc|slam|urge|promise|discuss|option|calls? (for|the|on)\b|reckless|legislation|poll|opinion|analysis|what we know|explain|how |why |threaten|funding|congress|senat|democrat|republican|accus|cannot|could|would|fears?|plann|cites|relying|mission to|according to polls|escalation|in secret|imperialist|lawmakers)/i;
const KIND = s => /ceasefire|truce|peace|prisoner/i.test(s) ? 'peace' : /clash|troops|ground|raid|militant|rebel/i.test(s) && !/strike|missile|bomb|drone/i.test(s) ? 'clash' : 'strike';
function locate(title) {
  if (!HAPPENED.test(title) || TALK.test(title)) return [];
  const city = PLACES.filter(p => new RegExp('\\b' + p[0] + '\\b', 'i').test(title)).map(p => ({ name: p[0], lat: p[1], lon: p[2] })); if (city.length) return city.slice(0, 3);
  const found = AREAS.map(a => ({ name: a[3] || a[0], lat: a[1], lon: a[2], i: title.search(new RegExp('\\b' + a[0], 'i')) })).filter(a => a.i >= 0);
  // "Israel strikes Iran" happened in Iran: a place named after on, in, against, across or a verb of force wins over the one that acts.
  const hit = found.filter(a => /\b(on|in|against|across|around|at|near|over|from|hits?|strikes?|striking|strike|rocks?|struck|bombs?|targets?|issued|facing)( (the|a|northern|southern|eastern|western|central|cities))*\s*$/i.test(title.slice(0, a.i)));
  return (hit.length ? hit : found.sort((a, b) => a.i - b.i)).slice(0, 1);
}
let baseStickers = [];
function mapNews() {
  const live = new Map();
  for (const n of mapped) for (const p of n.at) { const s = live.get(p.name) || { ...p, kind: KIND(n.title), t: n.t, in: 0, items: [], news: [] }; s.news.push(n); s.t = Math.max(s.t, n.t); s.in = Math.max(s.in, n.in || 0); live.set(p.name, s); }
  layer.live = [...live.values()]; const names = new Set(live.keys());
  layer.stickers = [...layer.live.map(s => { const b = baseStickers.find(x => x.name === s.name); return b ? { ...s, items: b.items, conf: b.conf } : s; }), ...baseStickers.filter(b => !names.has(b.name))]; kick();
}
function feedMap(list) {
  const old = new Map(mapped.map(n => [n.url, n])); mapped = list.filter(n => n.t > Date.now() - 6 * 36e5).map(n => ({ ...n, at: locate(n.title), in: old.get(n.url)?.in || 0 })).filter(n => n.at.length);
  if (seenMap) { const fresh = mapped.filter(n => !seenMap.has(n.url)); queue.push(...fresh.sort((a, b) => a.t - b.t).slice(-4)); queue = queue.slice(-6); }
  seenMap ??= new Set(); list.forEach(n => seenMap.add(n.url)); mapNews(); nextAlert();
}
// One alert at a time, so each gets its moment.
function nextAlert() {
  if (document.hidden || Date.now() < toastUntil) return; const b = $('alert'); if (!queue.length) { b.hidden = true; return; }
  const n = queue.shift(), p = n.at[0], go = () => flyTo(p.lat, p.lon, 4); toastUntil = Date.now() + 11e3; const m = mapped.find(x => x.url === n.url); if (m) m.in = Date.now(); mapNews();
  const k = el('b', '', 'Just in · ' + p.name), t = el('span', '', n.title), s = el('small', '', `${n.source} · ${ago(n.t)}`); b.replaceChildren(k, t, s); b.hidden = false; b.classList.remove('in'); void b.offsetWidth; b.classList.add('in'); b.onclick = go;
  // Only steer the globe when nobody is using it.
  if (idleFor() > 15e3 && $('popup').hidden && !layer.nukes) go();
}
setInterval(nextAlert, 1000);
function newsNode(n) { const d = el('article', 'rep'), a = el('a', '', 'Read at ' + n.source); a.href = safeUrl(n.url) || '#'; a.target = '_blank'; a.rel = 'noopener'; d.append(el('small', '', `${n.source} · ${ago(n.t)}`), el('p', '', n.title), a); return d; }

/* ---------- MAP CONTROLS ---------- */
function planeCard(h) {
  const p = $('popup'), x = el('button', 'x', '×'), d = el('article', 'rep'); x.setAttribute('aria-label', 'Close'); x.onclick = () => p.hidden = true;
  d.append(el('small', '', h.p.mil ? 'Registered as military' : 'Civil or other aircraft'), el('p', '', planeType(h.p)), el('small', '', planeFacts(h.p))); p.replaceChildren(x, el('h3', '', h.p.call || 'No callsign'), d); p.hidden = false;
  p.style.left = Math.max(10, Math.min(box.w - p.offsetWidth - 10, h.x + 24)) + 'px'; p.style.top = Math.max(10, Math.min(box.h - p.offsetHeight - 10, h.y - 40)) + 'px';
}
onPick(h => {
  if (h.n) return pickNuke(h.n);
  if (h.p) return planeCard(h);
  if (h.d) return select(h.d.id);
  if (h.s.length > 1 && view.z < 12) return flyTo(h.s[0].lat, h.s[0].lon, Math.min(16, view.z * 2.2));
  const p = $('popup'), x = el('button', 'x', '×'), items = [...new Set(h.s.flatMap(s => s.items))], wires = [...new Set(h.s.flatMap(s => s.news || []))].sort((a, b) => b.t - a.t); x.setAttribute('aria-label', 'Close'); x.onclick = () => p.hidden = true;
  p.replaceChildren(x, el('h3', '', h.s[0].name), ...wires.slice(0, 6).map(newsNode), ...items.slice(0, 4).map(reportNode)); p.hidden = false;
  p.style.left = Math.max(10, Math.min(box.w - p.offsetWidth - 10, h.x + h.r + 12)) + 'px'; p.style.top = Math.max(10, Math.min(box.h - p.offsetHeight - 10, h.y - 40)) + 'px';
});
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { if (b.dataset.go === 'world') flyTo(20, 30, 1); else if (b.dataset.go === 'nukes') $('t-nukes').click(); else select(b.dataset.go); });
for (const [id, k] of [['tLeaders', 'leaders'], ['tMissiles', 'missiles'], ['tPlanes', 'planes']]) $(id).onclick = () => { show[k] = !show[k]; $(id).setAttribute('aria-pressed', show[k]); kick(); };
$('srcBtn').onclick = () => $('sources').showModal();
addEventListener('keydown', e => { if (e.key === '/' && document.activeElement !== $('search')) { e.preventDefault(); tab('active'); $('search').focus(); } if (e.key === 'Escape') $('popup').hidden = true; });
const clock = () => $('clock').textContent = new Date().toISOString().slice(11, 19) + ' UTC'; clock(); setInterval(clock, 1000);
for (const l of LEADERS) {
  const card = el('article', 'meme'), c = el('img'), q = el('p', 'meme-q', leaderLine(l)), b = el('button', 'meme-b', 'New line'), r = el('div');
  c.src = portrait(l); c.alt = `3D block cartoon of ${l.name}`; q.setAttribute('aria-live', 'polite'); b.onclick = () => { q.textContent = leaderLine(l); c.classList.remove('hop'); void c.offsetWidth; c.classList.add('hop'); };
  r.append(q, el('h3', '', l.name), el('small', '', l.role), b); card.append(c, r); $('memeGrid').append(card);
}
refresh(); setInterval(refresh, 6e5); startMarket(tab); startExtras(); pullNews(); setInterval(() => { if (!document.hidden) pullNews(); }, 20e3); setInterval(ages, 1000); document.addEventListener('visibilitychange', () => { if (!document.hidden) pullNews(); }); setInterval(say, 8000);
