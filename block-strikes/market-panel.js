/* The markets column: war clocks, Brent, countdown, gold and crypto, the site's own coin. */
const NS = 'http://www.w3.org/2000/svg', BARRELS = 104e6, COLORS = { Oil: '#ff4b54', Gold: '#ffd23f', Bitcoin: '#ff8a1f', Ethereum: '#8aa0ff', Solana: '#b57bff' };
const usd = (n, d = n < 1000 ? 2 : 0) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const big = n => n >= 1e12 ? `$${(n / 1e12).toFixed(2)}T` : n >= 1e9 ? `$${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${(n / 1e3).toFixed(1)}K`;
function move(c) { const up = c >= 0, b = el('b', 'mv ' + (up ? 'up' : 'dn'), `${up ? '▲' : '▼'} ${Math.abs(c).toFixed(2)}%`); b.setAttribute('aria-label', `${up ? 'up' : 'down'} ${Math.abs(c).toFixed(2)} percent in 24 hours`); return b; }
function area(name, pts, w, h, label) {
  const box = el('div', 'area'), s = document.createElementNS(NS, 'svg'), c = COLORS[name], v = pts.map(p => p[1]), lo = Math.min(...v), hi = Math.max(...v), X = i => i / (pts.length - 1) * (w - 8) + 1, Y = p => h - 5 - (p - lo) / (hi - lo || 1) * (h - 12);
  const add = (t, a) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); s.append(n); return n; }, line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('');
  s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `${label}: from ${usd(v[0])} to ${usd(v.at(-1))}, low ${usd(lo)}, high ${usd(hi)}`);
  add('path', { d: `${line}L${X(pts.length - 1)} ${h}L1 ${h}Z`, fill: c, 'fill-opacity': .2 }); add('path', { d: line, fill: 'none', stroke: c, 'stroke-width': 2, 'stroke-linejoin': 'round' });
  const rule = add('line', { y1: 0, y2: h, stroke: '#fff', 'stroke-opacity': 0 }), dot = add('circle', { r: 4, fill: '#fff' }), tip = el('span', 'tip'), rest = () => { dot.setAttribute('cx', X(pts.length - 1)); dot.setAttribute('cy', Y(v.at(-1))); rule.setAttribute('stroke-opacity', 0); tip.hidden = true; }; rest();
  box.onpointermove = e => { const r = box.getBoundingClientRect(), i = Math.max(0, Math.min(pts.length - 1, Math.round((e.clientX - r.left) / r.width * (pts.length - 1)))), x = X(i); dot.setAttribute('cx', x); dot.setAttribute('cy', Y(v[i])); rule.setAttribute('x1', x); rule.setAttribute('x2', x); rule.setAttribute('stroke-opacity', .4); tip.hidden = false; tip.textContent = `${usd(v[i])} · ${new Date(pts[i][0]).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}`; tip.style.left = Math.max(0, Math.min(r.width - tip.offsetWidth, x / w * r.width - tip.offsetWidth / 2)) + 'px'; };
  box.onpointerleave = rest; box.append(s, tip); return box;
}
const icon = (n, c) => { const i = el('img', c); i.src = `icons/${n}.svg`; i.alt = ''; return i; };
const head = (t, s, i) => { const d = el('div', 'w-head'), h = el('h2', '', t); if (i) h.prepend(icon(i, 'ic')); d.append(h, el('small', '', s)); return d; };

const CITIES = [['New York', 'America/New_York'], ['Tel Aviv', 'Asia/Jerusalem'], ['Tehran', 'Asia/Tehran']].map(([n, timeZone]) => { const d = el('div'), b = el('b'); d.append(b, el('small', '', n)); $('mClocks').append(d); return [b, new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit' })]; });
// Gold and oil futures rest from Friday 17:00 to Sunday 18:00 in New York.
const NY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }), WEEK = 604800;
const nySec = t => { const p = Object.fromEntries(NY.formatToParts(t).map(x => [x.type, x.value])); return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) * 86400 + p.hour * 3600 + p.minute * 60 + +p.second; };
function reopens(now = Date.now()) { const s = nySec(now), open = 18 * 3600; if (s >= open && s < 5 * 86400 + 17 * 3600) return 0; let left = (open - s + WEEK) % WEEK; left += open - nySec(now + left * 1000); return left; }
let at = 0;
function tick() {
  for (const [b, f] of CITIES) b.textContent = f.format(new Date());
  const s = reopens(); $('mCount').hidden = !s; if (s) $('mLeft').replaceChildren(...[[Math.floor(s / 3600), 'h'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 'sec']].flatMap(([n, u]) => [el('b', '', String(n).padStart(2, '0')), el('small', '', u)]));
  if (at) { const a = Math.round((Date.now() - at) / 1000); $('mAge').textContent = a < 90 ? `Updated ${Math.max(0, a)} s ago` : `Updated ${Math.round(a / 60)} min ago`; }
}
function paint(m) {
  const o = m.oil, top = el('div', 'oil'), side = el('div'), burn = el('p', 'burn'); side.append(move(o.change), el('small', '', 'in 24 hours')); top.append(el('strong', '', usd(o.price)), side); burn.append(el('span', '', 'The world burns this much a day, about'), el('b', '', big(o.price * BARRELS)));
  $('mOil').replaceChildren(head('Brent oil', '7 days, trades 24/7', 'oil'), top, area('Oil', o.pts, 324, 84, 'Brent oil, 7 days'), burn);
  $('mRows').replaceChildren(head('Gold and crypto', 'Price, 24 hours'), ...m.rows.map(r => { const d = el('div', 'asset'), a = el('div'), p = el('div', 'px'), n = el('b', '', r.name); a.append(n); if (r.cap) a.append(el('strong', '', big(r.cap)), el('small', '', r.est ? 'market cap, est.' : 'market cap')); p.append(el('strong', '', usd(r.price)), move(r.change)); d.append(icon(r.name.toLowerCase(), 'logo'), a, area(r.name, r.pts, 96, 46, r.name + ', 24 hours'), p); return d; }));
  if (m.total) { const t = el('div', 'total'), l = el('div'), bar = el('i'), f = el('i'); f.style.width = m.btcShare + '%'; bar.append(f); l.append(el('span', '', 'All crypto, market cap'), el('b', '', big(m.total))); t.append(l, bar, el('small', '', `Bitcoin is ${m.btcShare.toFixed(1)}% of it`)); $('mRows').append(t); }
  const tiles = el('div', 'tiles'); for (const [n, q] of m.tiles) { const d = el('div'); d.append(icon({ Silver: 'silver', 'S&P 500': 'sp500', 'US crude': 'crude' }[n], 'ic'), el('small', '', n), el('strong', '', n === 'S&P 500' ? usd(q.price).slice(1) : usd(q.price)), move(q.change)); tiles.append(d); } $('mRows').append(tiles);
}
async function pull() { try { const r = await fetch('api/market', { signal: AbortSignal.timeout(15000) }); if (!r.ok || !/json/.test(r.headers.get('content-type'))) throw 0; const m = await r.json(); if (m.at !== at && !document.querySelector('#market .area:hover')) { paint(m); at = m.at; } } catch { if (!at) { $('mAge').textContent = 'Prices are not available right now'; setTimeout(pull, 12e3); } } tick(); }

const coin = CONFIG.contract;
async function own() {   // The site's own coin, once it trades.
  if (!coin) return; try { const j = await (await fetch('https://api.dexscreener.com/latest/dex/tokens/' + coin, { signal: AbortSignal.timeout(9000) })).json(), p = (j.pairs || []).filter(x => x.baseToken?.address === coin).sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0], cap = p?.marketCap || p?.fdv; if (cap) $('mCap').textContent = big(cap); } catch { /* keeps the last value */ }
}
if (coin) { $('mCoin').hidden = false; $('mCopy').textContent = `${coin.slice(0, 4)}…${coin.slice(-4)}, copy`; $('mCopy').onclick = async () => { const t = $('mCopy').textContent; try { await navigator.clipboard.writeText(coin); $('mCopy').textContent = 'Copied'; setTimeout(() => $('mCopy').textContent = t, 1500); } catch { /* the address is also in the top bar */ } }; }

export function startMarket(tab) {
  const wide = matchMedia('(min-width:1320px)'), place = () => { (wide.matches ? document.querySelector('.mkt') : $('p-market')).append($('market')); if (wide.matches && (!$('p-market').hidden || !$('p-tv').hidden)) tab('wire'); }; place(); wide.addEventListener('change', place);
  tick(); setInterval(tick, 1000); pull(); own(); setInterval(() => { if (!document.hidden) { pull(); own(); } }, 45e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); });
}
