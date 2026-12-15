/* SHAO 芍 — server: serves the site and the data API.
 *
 *   GET  /api/state           live quotes, hero tickers, FX, universe counts
 *   GET  /api/indexes         every index (official + published) with returns and a sparkline
 *   GET  /api/index/:id       one index: full USD series and constituents
 *   POST /api/indexes         publish an index (wallet-signed)
 *   GET  /api/calls           calls with live / settled results  (?address=0x… to filter)
 *   POST /api/calls           make a call (wallet-signed); the entry price is taken here, now
 *   GET  /api/leaderboard     settled calls aggregated per address
 *   POST /api/follow          follow / unfollow an index (counter)
 *   GET  /api/stats           platform numbers for the Revenue page
 *   GET  /api/stock/:id       one stock: quote, a year of closes, events, indexes that hold it
 *   GET  /api/news?id=&lang=  news for a stock (id) or the market (id=market)
 *   GET  /api/calendar        report dates and dividends
 *   GET  /api/launches        tokens on the SHAO launchpad      GET /api/launch/:address  one token + trades
 *   POST /api/meta            token image / description / links → metaURI for createToken
 *   GET  /s/{index|call|token}/:id   share page (Open Graph card)  GET /og/…png  the card
 *
 * Quotes: Tencent (qt.gtimg.cn), every 20 s. Daily closes and FX: Yahoo chart API, every 6 h.
 * Indexes are computed in USD, equal to 1000 on BASE_DATE. Storage: one JSON file in DATA_DIR.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { verifyMessage } = require('ethers');
const D = require('./data.js');
const extras = require('./extras.js');

const PORT = +process.env.PORT || 8080;
const ROOT = __dirname;
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const BASE_DATE = '2025-12-01';          // every index = 1000 on the first trading day from here
const UA = 'Mozilla/5.0 (compatible; shao-site/1.0)';

/* ------------------------------------------------------------------ storage */
fs.mkdirSync(DATA_DIR, { recursive: true });
let db = { indexes: [], calls: [], follows: {}, launches: [], sigs: [], trades: {} };
try { db = Object.assign(db, JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))); } catch { /* first run */ }
// test entries made by the site owner while checking production (removed once, on start)
const TEST_CALLS = new Set(['p76vndbv']);
if (db.calls.some(c => TEST_CALLS.has(c.id))) { db.calls = db.calls.filter(c => !TEST_CALLS.has(c.id)); fs.writeFileSync(DB_FILE, JSON.stringify(db)); }
let saving = null;
function save() {
  clearTimeout(saving);
  saving = setTimeout(() => {
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db));
    fs.renameSync(tmp, DB_FILE);
  }, 200);
}

// USD price of one share of a listing (what an on-chain stock token tracks), from the live quotes
const refUsd = id => { const q = quotes[id]; return q && D.SB[id] ? priceUSD(id, q.p, liveFx()) : null; };
const chain = require('./chain.js').create({ db, save, DATA_DIR, refUsd, investable: () => D.INDEXES.filter(ix => ix.m.every(id => D.SB[id].chain)).map(ix => ix.id) });
const og = require('./og.js').create({ DATA_DIR });

/* ------------------------------------------------------------------ market data */
const quotes = {};        // id -> { p, pc, c, t }
const ticks = {};         // tencent/yahoo symbol -> { p, c }
const hist = {};          // id | 'CNY' | 'HKD' -> { dates: [], close: [] }
let quotesAt = 0, histAt = 0, histLoading = null;

async function get(url, enc) {
  const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(url + ' -> ' + r.status);
  if (enc) return new TextDecoder(enc).decode(await r.arrayBuffer());
  return r.json();
}

// The SHAO coin itself (launched on flap.sh). Market data from DexScreener's public API, cached 30 s.
const COIN = process.env.COIN_ADDRESS || '0x83105D4fC34EC6C623Ed13F37813c570e0A37777';
let coinCache = null, coinAt = 0;
async function coinInfo() {
  if (coinCache && Date.now() - coinAt < 30000) return coinCache;
  try {
    const d = await get('https://api.dexscreener.com/latest/dex/tokens/' + COIN);
    const pr = (d.pairs || []).filter(x => x.chainId === 'bsc' && x.baseToken && x.baseToken.address.toLowerCase() === COIN.toLowerCase())
      .sort((a, b) => ((b.liquidity || {}).usd || 0) - ((a.liquidity || {}).usd || 0))[0];
    coinCache = pr ? { address: COIN, name: pr.baseToken.name, symbol: pr.baseToken.symbol, priceUsd: +pr.priceUsd || null,
      mcap: pr.marketCap || pr.fdv || null, liqUsd: (pr.liquidity || {}).usd || null, vol24: (pr.volume || {}).h24 || 0,
      chg24: (pr.priceChange || {}).h24 ?? null, buys24: ((pr.txns || {}).h24 || {}).buys || 0, sells24: ((pr.txns || {}).h24 || {}).sells || 0,
      dex: pr.dexId, pair: pr.pairAddress, url: pr.url, created: pr.pairCreatedAt || null }
      : { address: COIN, none: true };
    coinAt = Date.now();
  } catch { if (!coinCache) return { address: COIN, error: true }; }
  return coinCache;
}

async function loadQuotes() {
  if (Date.now() - quotesAt < 20000) return;
  quotesAt = Date.now();
  const byTq = Object.fromEntries(D.STOCKS.map(s => [D.tencent(s), s.id])), tickSet = new Set(D.TICKS.map(t => t.tq).filter(Boolean));
  const syms = [...new Set(D.STOCKS.map(D.tencent).concat([...tickSet]))];
  for (let i = 0; i < syms.length; i += 30) {
    try {
      const txt = await get('https://qt.gtimg.cn/q=' + syms.slice(i, i + 30).join(','), 'gbk');
      for (const m of txt.matchAll(/v_(\w+)="([^"]*)"/g)) {
        const f = m[2].split('~'); const p = +f[3], pc = +f[4], c = +f[32];
        if (!(p > 0)) continue;
        if (byTq[m[1]]) quotes[byTq[m[1]]] = { p, pc, c, t: f[30] };
        if (tickSet.has(m[1])) ticks[m[1]] = { p, c };
      }
    } catch (e) { console.warn('quotes', e.message); }
  }
  try {
    const j = await get('https://query1.finance.yahoo.com/v8/finance/chart/CNH=X?range=5d&interval=1d');
    const meta = j.chart.result[0].meta;
    ticks['CNH=X'] = { p: meta.regularMarketPrice, c: (meta.regularMarketPrice / meta.chartPreviousClose - 1) * 100 };
  } catch (e) { console.warn('cnh', e.message); }
}

async function history(sym) {
  const j = await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=2y&interval=1d`);
  const r = j.chart.result[0], ts = r.timestamp || [], qt = r.indicators.quote[0], cl = qt.close || [];
  const off = r.meta.gmtoffset || 0, dates = [], close = [], bars = [];
  ts.forEach((t, i) => { if (cl[i] != null) { dates.push(new Date((t + off) * 1000).toISOString().slice(0, 10)); close.push(cl[i]);
    // daily candle: open, high, low, close, volume (a missing field falls back to the close)
    const o = qt.open?.[i] ?? cl[i], h = qt.high?.[i] ?? Math.max(o, cl[i]), l = qt.low?.[i] ?? Math.min(o, cl[i]);
    bars.push([o, Math.max(h, o, cl[i]), Math.min(l, o, cl[i]), cl[i], qt.volume?.[i] || 0]); } });
  return { dates, close, bars };
}
/* Candles at any timeframe, straight from Yahoo, cached briefly. Times are shifted to the exchange's clock. */
const TF = { '1m': ['1m', '5d'], '5m': ['5m', '1mo'], '15m': ['15m', '1mo'], '30m': ['30m', '1mo'], '1h': ['60m', '6mo'], '4h': ['60m', '1y', 4], '1d': ['1d', '2y'], '1w': ['1wk', '10y'] };
const candleCache = new Map();
async function candles(id, tf) {
  const key = id + '|' + tf, c = candleCache.get(key), ttl = tf === '1d' || tf === '1w' ? 600e3 : 30e3;
  if (c && Date.now() - c.at < ttl) return c.v;
  const [iv, range, group] = TF[tf], sym = D.yahoo(D.SB[id]);
  const j = await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${range}&interval=${iv}`);
  const r = j.chart.result[0], ts = r.timestamp || [], qt = r.indicators.quote[0], off = r.meta.gmtoffset || 0;
  let bars = [];
  ts.forEach((t, i) => { const cl = qt.close?.[i]; if (cl == null) return;
    const o = qt.open?.[i] ?? cl, h = Math.max(qt.high?.[i] ?? cl, o, cl), l = Math.min(qt.low?.[i] ?? cl, o, cl);
    bars.push([iv === '1d' || iv === '1wk' ? Math.floor((t + off) / 86400) * 86400 : t + off, o, h, l, cl, qt.volume?.[i] || 0]); });
  if (group) {   // 4-hour candles from hourly ones, per trading day
    const out = []; let cur = null;
    for (const b of bars) { const day = Math.floor(b[0] / 86400), slot = day * 1e3 + Math.floor((b[0] % 86400) / (group * 3600));
      if (!cur || cur.slot !== slot) { cur = { slot, b: [...b] }; out.push(cur); }
      else { cur.b[2] = Math.max(cur.b[2], b[2]); cur.b[3] = Math.min(cur.b[3], b[3]); cur.b[4] = b[4]; cur.b[5] += b[5]; } }
    bars = out.map(x => x.b);
  }
  const seen = new Set(); bars = bars.filter(b => !seen.has(b[0]) && seen.add(b[0]));
  const v = { tf, off, bars }; candleCache.set(key, { at: Date.now(), v }); return v;
}
async function loadHistory(force) {
  if (!force && Date.now() - histAt < 6 * 3600e3) return;
  if (histLoading) return histLoading;
  histLoading = (async () => {
    const jobs = [['CNY', 'CNY=X'], ['HKD', 'HKD=X'], ...D.STOCKS.map(s => [s.id, D.yahoo(s)])];
    let n = 0;
    const work = async () => { while (jobs.length) { const [k, sym] = jobs.shift(); try { hist[k] = await history(sym); n++; } catch (e) { console.warn('history', sym, e.message); } } };
    await Promise.all([work(), work(), work(), work()]);
    histAt = Date.now(); seriesCache.clear();
    console.log(`history: ${n} series`);
  })().finally(() => { histLoading = null; });
  return histLoading;
}

/* ------------------------------------------------------------------ index maths */
const seriesCache = new Map();
const ff = h => { const m = new Map(); h?.dates.forEach((d, i) => m.set(d, h.close[i])); return m; };
function calendar() {
  const set = new Set();
  for (const k of ['CNY', 'HKD']) hist[k]?.dates.forEach(d => d >= BASE_DATE && set.add(d));
  return [...set].sort();
}
function priceUSD(id, local, fx) { const c = D.CCY[D.SB[id].mkt]; return c === 'USD' ? local : local / fx[c]; }
function liveFx() { return { CNY: ticks['CNH=X']?.p || last(hist.CNY) || 7.1, HKD: last(hist.HKD) || 7.8 }; }
function last(h) { return h && h.close.length ? h.close[h.close.length - 1] : null; }

/* Daily (or weekly) candles of an index: each constituent's open / high / low / close, in USD and rebased
   exactly like the level, weighted and summed. The high and low are the weighted sums of the constituents'
   highs and lows (they need not happen at the same moment), kept around the open and close. */
const ixCandleCache = new Map();
function ixCandles(ix, tf) {
  const key = ix.id + '|' + tf + '|' + histAt; const c = ixCandleCache.get(key); if (c) return c;
  const cal = calendar(), m = ix.m, w = ix.w, W = w.reduce((a, b) => a + b, 0);
  const fxm = { CNY: ff(hist.CNY), HKD: ff(hist.HKD) }, lastFx = { CNY: null, HKD: null };
  const bars = m.map(id => { const h = hist[id], mp = new Map(); h?.dates.forEach((d, i) => h.bars && mp.set(d, h.bars[i])); return mp; });
  const first = m.map(id => { const h = hist[id]; if (!h) return null; const i = h.dates.findIndex(d => d >= BASE_DATE); return i >= 0 ? h.close[i] : null; });
  const lastC = m.map(() => null), base = m.map(() => null); let out = [];
  for (const d of cal) {
    for (const cc of ['CNY', 'HKD']) if (fxm[cc].has(d)) lastFx[cc] = fxm[cc].get(d);
    if (!lastFx.CNY || !lastFx.HKD) continue;
    const agg = [0, 0, 0, 0]; let ok = true, real = 0;
    m.forEach((id, i) => {
      const b = bars[i].get(d), prev = lastC[i] ?? first[i]; if (b) real++;
      const ohlc = b ? [b[0], b[1], b[2], b[3]] : prev != null ? [prev, prev, prev, prev] : null;
      if (!ohlc) { ok = false; return; }
      if (base[i] == null) base[i] = priceUSD(id, prev ?? ohlc[3], lastFx);
      ohlc.forEach((v, j) => { agg[j] += (w[i] / W) * priceUSD(id, v, lastFx) / base[i]; });
      lastC[i] = ohlc[3];
    });
    if (!ok || !real) continue;   // a day no constituent traded (holiday, or today before the open)
    const [o, h, l, cl] = agg.map(v => +(v * 1000).toFixed(2));
    out.push([Math.floor(Date.parse(d + 'T00:00:00Z') / 1000), o, Math.max(h, o, cl), Math.min(l, o, cl), cl, 0]);
  }
  if (tf === '1w') {   // weeks starting Monday
    const wk = []; for (const b of out) { const day = new Date(b[0] * 1000).getUTCDay(), start = b[0] - ((day + 6) % 7) * 86400, last = wk[wk.length - 1];
      if (!last || last[0] !== start) wk.push([start, b[1], b[2], b[3], b[4], 0]); else { last[2] = Math.max(last[2], b[2]); last[3] = Math.min(last[3], b[3]); last[4] = b[4]; } }
    out = wk;
  }
  const v = { tf, off: 0, bars: out }; ixCandleCache.set(key, v); return v;
}
/* [[date, level], …] for any constituents and weights, plus a live point for today */
function series(m, w) {
  const key = m.join(',') + '|' + w.join(',');
  let out = seriesCache.get(key);
  if (!out) {
    const cal = calendar(); if (!cal.length) return [];
    const fxm = { CNY: ff(hist.CNY), HKD: ff(hist.HKD) }, maps = m.map(id => ff(hist[id]));
    const W = w.reduce((a, b) => a + b, 0), lastP = m.map(() => null), base = m.map(() => null), lastFx = { CNY: null, HKD: null };
    // a stock listed after the base date counts at its first price until it trades
    const first = m.map(id => { const h = hist[id]; if (!h) return null; const i = h.dates.findIndex(d => d >= BASE_DATE); return i >= 0 ? h.close[i] : null; });
    out = [];
    for (const d of cal) {
      for (const c of ['CNY', 'HKD']) if (fxm[c].has(d)) lastFx[c] = fxm[c].get(d);
      if (!lastFx.CNY || !lastFx.HKD) continue;
      let lvl = 0, ok = true;
      m.forEach((id, i) => {
        if (maps[i].has(d)) lastP[i] = maps[i].get(d);
        const p = lastP[i] ?? first[i];
        if (p == null) { ok = false; return; }
        const usd = priceUSD(id, p, lastFx);
        if (base[i] == null) base[i] = usd;
        lvl += (w[i] / W) * usd / base[i];
      });
      if (ok) out.push([d, +(lvl * 1000).toFixed(2)]);
    }
    out.base = base; out.lastP = lastP;
    seriesCache.set(key, out);
  }
  // live point from the latest quotes
  if (!out.length || !out.base) return out;
  const fx = liveFx(), W = w.reduce((a, b) => a + b, 0);
  let lvl = 0;
  m.forEach((id, i) => { const p = quotes[id]?.p ?? out.lastP[i]; lvl += (w[i] / W) * priceUSD(id, p, fx) / out.base[i]; });
  const today = new Date().toISOString().slice(0, 10), pts = out.slice();
  if (pts[pts.length - 1][0] === today) pts.pop();
  pts.push([today, +(lvl * 1000).toFixed(2)]);
  return pts;
}
function backDays(pts, days) {
  const cut = new Date(Date.parse(pts[pts.length - 1][0]) - days * 864e5).toISOString().slice(0, 10);
  return pts.findIndex(p => p[0] >= cut);
}
function retOver(pts, days) { const i = backDays(pts, days); return i < 0 ? 0 : (pts[pts.length - 1][1] / pts[i][1] - 1) * 100; }
function sample(pts, n) { if (pts.length <= n) return pts.map(p => p[1]); const o = []; for (let i = 0; i < n; i++) o.push(pts[Math.round(i * (pts.length - 1) / (n - 1))][1]); return o; }

function allIndexes() { return D.INDEXES.concat(db.indexes); }
function summary(ix) {
  const pts = series(ix.m, ix.w), days = ix.per === '3M' ? 91 : 365;
  const from = Math.max(0, backDays(pts.length ? pts : [['', 0]], days));
  return {
    id: ix.id, name: ix.name, tk: ix.tk, desc: ix.desc, m: ix.m, w: ix.w, n: ix.m.length, mk: ix.mk, sector: ix.sector,
    inv: ix.m.every(id => D.SB[id].chain), official: !!ix.official, creator: ix.creator || null, created: ix.created || null,
    live: ix.live, per: ix.per || '1Y', bt: ix.official ? ix.live > (pts[from]?.[0] || '') : false,
    fol: db.follows[ix.id] || 0, made: ix.created ? Date.parse(ix.created) : 0,
    lvl: pts.length ? pts[pts.length - 1][1] : null, ret: pts.length ? retOver(pts, days) : null,
    r3m: pts.length ? retOver(pts, 91) : null, r1y: pts.length ? retOver(pts, 365) : null,
    spark: pts.length ? sample(pts.slice(from), 80) : [], sparkLive: pts.length ? Math.max(0, pts.slice(from).findIndex(p => p[0] >= ix.live)) / Math.max(1, pts.length - from - 1) : 0,
    summary: ix.summary || null,
  };
}

/* ------------------------------------------------------------------ calls */
const assetName = a => a.startsWith('stock:') ? D.SB[a.slice(6)] : allIndexes().find(i => i.id === a.slice(6));
function assetPrice(asset) {
  const [kind, id] = asset.split(':');
  if (kind === 'stock') return quotes[id]?.p ?? last(hist[id]);
  const ix = allIndexes().find(i => i.id === id); if (!ix) return null;
  const pts = series(ix.m, ix.w); return pts.length ? pts[pts.length - 1][1] : null;
}
function priceOn(asset, date) {   // first close on or after date
  const [kind, id] = asset.split(':');
  if (kind === 'stock') { const h = hist[id]; if (!h) return null; const i = h.dates.findIndex(d => d >= date); return i >= 0 ? h.close[i] : null; }
  const ix = allIndexes().find(i => i.id === id); if (!ix) return null;
  const p = series(ix.m, ix.w).find(x => x[0] >= date && x[0] !== new Date().toISOString().slice(0, 10)); return p ? p[1] : null;
}
function callView(c) {
  const due = Date.now() >= Date.parse(c.settleAt);
  let exit = null, settled = false;
  if (due) { exit = priceOn(c.asset, c.settleAt.slice(0, 10)); settled = exit != null; }
  if (!settled) exit = assetPrice(c.asset);
  const ret = exit ? (exit / c.entry - 1) * 100 * (c.dir === 'long' ? 1 : -1) : null;
  const hit = c.target ? (c.dir === 'long' ? exit >= c.target : exit <= c.target) : null;
  return { ...c, exit, ret, settled, hit };
}

/* ------------------------------------------------------------------ signed requests */
function checkSigned(body, action) {
  const { message, signature } = body || {};
  if (typeof message !== 'string' || typeof signature !== 'string' || message.length > 6000) throw err(400, 'bad signature payload');
  const lines = message.split('\n');
  if (lines[0] !== 'SHAO 芍 · ' + action) throw err(400, 'wrong action');
  const time = Date.parse(lines[lines.length - 1]);
  if (!(Math.abs(Date.now() - time) < 10 * 60e3)) throw err(400, 'signature expired');
  if (db.sigs.includes(signature)) throw err(409, 'already used');
  let address;
  try { address = verifyMessage(message, signature).toLowerCase(); } catch { throw err(400, 'invalid signature'); }
  let payload; try { payload = JSON.parse(lines.slice(1, -1).join('\n')); } catch { throw err(400, 'bad payload'); }
  db.sigs.push(signature); if (db.sigs.length > 5000) db.sigs.splice(0, 1000);
  return { address, payload };
}
const err = (status, msg) => Object.assign(new Error(msg), { status });
const str = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';

function publishIndex(body) {
  const { address, payload: p } = checkSigned(body, 'publish-index');
  const name = str(p.name, 24), tk = str(p.tk, 8).toUpperCase();
  if (!name) throw err(400, 'name required');
  if (!/^[A-Z0-9]{2,8}$/.test(tk)) throw err(400, 'ticker: 2–8 letters or digits');
  if (allIndexes().some(i => i.tk === tk)) throw err(409, 'ticker taken');
  const sectors = ['ai', 'ev', 'robotics', 'semis', 'tech', 'consumer', 'financials', 'mixed'];
  const picks = Array.isArray(p.picks) ? p.picks : [];
  if (picks.length < 2 || picks.length > 20) throw err(400, '2–20 constituents');
  const m = picks.map(x => String(x.id)), w = picks.map(x => +x.w);
  if (new Set(m).size !== m.length || m.some(id => !D.SB[id])) throw err(400, 'unknown constituent');
  if (w.some(x => !(x > 0 && x <= 100)) || Math.abs(w.reduce((a, b) => a + b, 0) - 100) > 0.05) throw err(400, 'weights must total 100%');
  const mine = db.indexes.filter(i => i.creator === address && Date.now() - Date.parse(i.created) < 864e5).length;
  if (mine >= 5) throw err(429, 'at most 5 indexes a day');
  const summaryText = str(p.summary, 80), thesis = str(p.thesis, 1200);
  const now = new Date().toISOString();
  const ix = {
    id: 'u-' + tk.toLowerCase(), name: { en: name, zh: name }, tk, desc: { en: summaryText, zh: summaryText }, thesis,
    m, w, mk: [...new Set(m.map(id => D.SB[id].mkt))], sector: sectors.includes(p.sector) ? p.sector : 'mixed',
    creator: address, created: now, live: now.slice(0, 10), per: '1Y',
  };
  db.indexes.push(ix); save();
  return summary(ix);
}
function makeCall(body) {
  const { address, payload: p } = checkSigned(body, 'make-call');
  const asset = String(p.asset || '');
  if (!/^(stock|index):[\w-]+$/.test(asset) || !assetName(asset)) throw err(400, 'unknown asset');
  const dir = p.dir === 'short' ? 'short' : 'long', days = [7, 30, 90].includes(+p.days) ? +p.days : 30;
  const entry = assetPrice(asset); if (!entry) throw err(503, 'no price yet, try again shortly');
  const today = db.calls.filter(c => c.address === address && Date.now() - Date.parse(c.at) < 864e5).length;
  if (today >= 5) throw err(429, 'at most 5 calls a day');
  const target = +p.target > 0 ? +p.target : null;
  if (target && (dir === 'long' ? target <= entry : target >= entry)) throw err(400, 'target must be on the side of your call');
  const at = new Date();
  const c = { id: Math.random().toString(36).slice(2, 10), address, asset, dir, days, target, note: str(p.note, 140), entry, at: at.toISOString(), settleAt: new Date(+at + days * 864e5).toISOString() };
  db.calls.unshift(c); save();
  return callView(c);
}
function leaderboard() {
  const by = {};
  for (const c of db.calls.map(callView)) {
    const a = by[c.address] ||= { address: c.address, calls: 0, settled: 0, wins: 0, sum: 0, open: 0 };
    a.calls++;
    if (c.settled) { a.settled++; a.sum += c.ret; if (c.ret > 0) a.wins++; } else a.open++;
  }
  return Object.values(by).map(a => ({ ...a, win: a.settled ? a.wins / a.settled * 100 : null, avg: a.settled ? a.sum / a.settled : null }))
    .sort((x, y) => (y.settled ? y.avg : -1e9) - (x.settled ? x.avg : -1e9) || y.calls - x.calls);
}

/* ------------------------------------------------------------------ http */
// Tokenized stocks are not offered to US persons or in comprehensively sanctioned countries: the site still
// shows prices there, but does not connect a wallet. Country by IP, from MaxMind GeoLite2 data
// (this product includes GeoLite2 data created by MaxMind, https://www.maxmind.com).
const geoip = (() => { try { return require('geoip-country'); } catch { return null; } })();
const BLOCKED_CC = new Set(['US', 'CU', 'IR', 'KP', 'SY']);
const hits = new Map();
function limited(ip, n = 40) {
  const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 3600e3);
  arr.push(now); hits.set(ip, arr); return arr.length > n;
}
// forget IPs with no writes in the last hour, so the table cannot grow without bound
setInterval(() => { const now = Date.now(); for (const [ip, arr] of hits) if (!arr.some(t => now - t < 3600e3)) hits.delete(ip); }, 600e3).unref();
// The client can put anything in X-Forwarded-For; the proxy in front (Railway) appends the real address
// at the end and also sets X-Real-IP. Never trust the first entry.
// Behind Railway's edge proxy the real client is the LAST X-Forwarded-For entry (the proxy appends it;
// anything before it is client-supplied). Without a proxy those headers are client-controlled, so
// they are only trusted on Railway or with TRUST_PROXY=1.
const TRUST_PROXY = !!(process.env.TRUST_PROXY === '1' || process.env.RAILWAY_ENVIRONMENT);
function clientIp(req) {
  if (TRUST_PROXY) {
    const xff = String(req.headers['x-forwarded-for'] || '').split(',').map(x => x.trim()).filter(Boolean);
    if (xff.length) return xff[xff.length - 1];
  }
  return req.socket.remoteAddress || '';
}
const SEC = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};
const CSP = ["default-src 'self'", "script-src 'self' 'unsafe-inline'", "frame-src https://www.tradingview-widget.com https://s.tradingview.com https://www.tradingview.com", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com", "img-src 'self' data: https:", "connect-src 'self' https: wss: http://127.0.0.1:8545 http://localhost:8545",
  "frame-ancestors 'self'", "base-uri 'self'", "form-action 'self'", "object-src 'none'"].join('; ');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const PUBLIC = /^\/(index\.html|docs\.html|deploy\.html|styles\.css|app\.js|data\.js|i18n\.js|abi\.js|og\.png|vendor\/(?:ethers\.umd\.min|lightweight-charts)\.js|assets\/(?:logos|tiles)\/[\w-]+\.png|assets\/brand\/icon(?:-\d+\.png|\.svg))$/;

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { ...SEC, 'Content-Type': type, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req, max = 20000) {
  return new Promise((ok, bad) => {
    let s = '', over = false;
    req.on('data', c => { if (over) return; s += c; if (s.length > max) { over = true; s = ''; bad(err(413, 'too large')); req.pause(); } });
    req.on('end', () => { if (over) return; try { ok(s ? JSON.parse(s) : {}); } catch { bad(err(400, 'bad json')); } });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), p = url.pathname;
  const ip = clientIp(req);
  if (req.headers['x-forwarded-proto'] === 'https') res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  try {
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'GET,POST' }); return res.end(); }
    if (p === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('ok'); }
    if (p.startsWith('/api/')) {
      await loadQuotes(); loadHistory();
      if (!histAt) await loadHistory();
      if (req.method === 'GET' && p === '/api/state') {
        const fx = liveFx(), count = m => D.STOCKS.filter(s => m.includes(s.mkt)).length;
        return send(res, 200, {
          quotes, fx, updated: quotesAt,
          ticks: D.TICKS.map(t => ({ k: t.k, ...(ticks[t.tq || t.yh] || { p: t.fb[0], c: t.fb[1], stale: true }) })),
          universe: { ashare: count(['SH', 'SZ']), hk: count(['HK']), us: count(['US']), chain: D.STOCKS.filter(s => s.chain).length },
          chain: await chain.info(),
        });
      }
      /* pool watch: for every stock token, is there still a market, and how far is the pool price
         (a ~0.1 BNB buy) from the real share price? Read daily by a scheduled check. */
      if (req.method === 'GET' && p === '/api/coin') {   // the SHAO coin's market (DexScreener), for the home card
        return send(res, 200, await coinInfo());
      }
      if (req.method === 'GET' && p === '/api/geo') {   // country from the IP (GeoLite2), for the trading restriction
        const g = geoip ? geoip.lookup(ip) : null, country = g ? g.country : null;
        return send(res, 200, { country, blocked: BLOCKED_CC.has(country) });
      }
      if (req.method === 'GET' && p.startsWith('/api/trades/')) {
        const w = p.slice(12).toLowerCase(); if (!/^0x[0-9a-f]{40}$/.test(w)) return send(res, 400, { error: 'bad address' });
        return send(res, 200, { trades: db.trades[w] || [] });
      }
      if (req.method === 'GET' && p === '/api/pools') {
        const st = (await chain.info()).stocks || [], WARN = 15;
        const rows = st.map(c => {
          const cs = require('./data.js').CHAIN_STOCKS[c.id], ref = cs?.ref ? refUsd(cs.ref) : null, live = c.src && c.src !== 'ref';
          const dev = live && ref && c.usd ? +((c.usd / ref - 1) * 100).toFixed(1) : null;
          const flags = []; if (!live) flags.push('no_market'); if (dev != null && Math.abs(dev) > WARN) flags.push('price_off');
          return { id: c.id, sym: c.sym, venue: live ? c.src : null, poolUsd: live ? +c.usd.toFixed(4) : null, shareUsd: ref ? +ref.toFixed(4) : null, devPct: dev, flags };
        });
        // stock tokens with no usable market yet: "ready" turns true once a fair pool appears
        const pending = await chain.pending().catch(() => []);
        return send(res, 200, { at: new Date().toISOString(), warnPct: WARN, ok: rows.filter(r => !r.flags.length).length, total: rows.length, alerts: rows.filter(r => r.flags.length), rows, pending });
      }
      if (req.method === 'GET' && p === '/api/indexes') return send(res, 200, allIndexes().map(summary));
      if (req.method === 'GET' && p.startsWith('/api/index/')) {
        const ix = allIndexes().find(i => i.id === decodeURIComponent(p.slice(11)));
        if (!ix) return send(res, 404, { error: 'not found' });
        const pts = series(ix.m, ix.w), fx = liveFx();
        const cons = ix.m.map((id, i) => {
          const q = quotes[id], h = hist[id], first = h ? h.close[Math.max(0, h.dates.findIndex(d => d >= pts[0]?.[0]))] : null;
          return { id, w: ix.w[i], p: q?.p ?? last(h), c: q?.c ?? null, usd: q ? priceUSD(id, q.p, fx) : null, since: first && q ? (q.p / first - 1) * 100 : null };
        });
        return send(res, 200, { ...summary(ix), thesis: ix.thesis || null, series: pts, cons, calls: db.calls.filter(c => c.asset === 'index:' + ix.id).slice(0, 20).map(callView) });
      }
      if (req.method === 'GET' && p === '/api/backtest') {
        const m = (url.searchParams.get('m') || '').split(','), w = (url.searchParams.get('w') || '').split(',').map(Number);
        if (m.length < 2 || m.length > 20 || m.length !== w.length || m.some(id => !D.SB[id]) || w.some(x => !(x > 0))) return send(res, 400, { error: 'bad constituents' });
        return send(res, 200, { series: series(m, w) });
      }
      if (req.method === 'GET' && p === '/api/calls') {
        const a = (url.searchParams.get('address') || '').toLowerCase();
        return send(res, 200, db.calls.filter(c => !a || c.address === a).slice(0, 300).map(callView));
      }
      if (req.method === 'GET' && p === '/api/leaderboard') return send(res, 200, leaderboard().slice(0, 100));
      if (req.method === 'GET' && p === '/api/stats') {
        const cs = chain.stats();
        return send(res, 200, {
          indexes: db.indexes.length, calls: db.calls.length, launches: cs.launches, volUsd: cs.volUsd,
          addresses: new Set(db.calls.map(c => c.address).concat(db.indexes.map(i => i.creator))).size,
          feesUsd: cs.feesUsd, launchFeesBNB: cs.launchFeesBNB, bnbUsd: await chain.bnbUsd(),
        });
      }
      if (req.method === 'GET' && p.startsWith('/api/index-candles/')) {
        const ix = allIndexes().find(i => i.id === decodeURIComponent(p.slice(19))), tf = url.searchParams.get('tf') === '1w' ? '1w' : '1d';
        if (!ix) return send(res, 404, { error: 'not found' });
        return send(res, 200, ixCandles(ix, tf));
      }
      if (req.method === 'GET' && p.startsWith('/api/candles/')) {
        const id = decodeURIComponent(p.slice(13)), tf = url.searchParams.get('tf') || '1d';
        if (!D.SB[id] || !TF[tf]) return send(res, 404, { error: 'not found' });
        try { return send(res, 200, await candles(id, tf)); } catch (e) { return send(res, 502, { error: 'no data' }); }
      }
      if (req.method === 'GET' && p.startsWith('/api/stock/')) {
        const id = decodeURIComponent(p.slice(11)), s = D.SB[id]; if (!s) return send(res, 404, { error: 'not found' });
        const h = hist[id], q = quotes[id], cut = new Date(Date.now() - 366 * 864e5).toISOString().slice(0, 10);
        const pts = h ? h.dates.map((d, i) => [d, h.close[i]]).filter(x => x[0] >= cut) : [];
        const today = new Date().toISOString().slice(0, 10);
        if (q && pts.length && pts[pts.length - 1][0] < today) pts.push([today, q.p]);
        const closes = pts.map(x => x[1]);
        const ohlc = h && h.bars ? h.dates.map((d, i) => [d, ...h.bars[i]]).filter(x => x[0] >= cut) : [];
        return send(res, 200, {
          id, quote: q || null, usd: q ? priceUSD(id, q.p, liveFx()) : null, series: pts, ohlc,
          hi52: closes.length ? Math.max(...closes) : null, lo52: closes.length ? Math.min(...closes) : null,
          r1y: closes.length > 1 ? (closes[closes.length - 1] / closes[0] - 1) * 100 : null,
          events: (await extras.calendar()).filter(e => e.id === id),
          indexes: allIndexes().filter(ix => ix.m.includes(id)).map(ix => ({ id: ix.id, name: ix.name, tk: ix.tk, w: ix.w[ix.m.indexOf(id)] })),
          calls: db.calls.filter(c => c.asset === 'stock:' + id).slice(0, 20).map(callView),
        });
      }
      if (req.method === 'GET' && p === '/api/news') {
        const id = url.searchParams.get('id') || 'market';
        if (id !== 'market' && !D.SB[id]) return send(res, 404, { error: 'not found' });
        return send(res, 200, await extras.news(id, url.searchParams.get('lang') === 'en' ? 'en' : 'zh'));
      }
      if (req.method === 'GET' && p === '/api/calendar') return send(res, 200, await extras.calendar());
      if (req.method === 'GET' && p === '/api/launches') return send(res, 200, await chain.launches(url.searchParams.get('trader')));
      if (req.method === 'GET' && p.startsWith('/api/launch/')) {
        const k = await chain.launch(p.slice(12)); return k ? send(res, 200, k) : send(res, 404, { error: 'not found' });
      }
      if (req.method === 'GET' && p.startsWith('/api/img/')) {
        const im = /^[0-9a-f]{40}$/.test(p.slice(9)) && chain.image(p.slice(9));
        if (!im) return send(res, 404, 'not found', 'text/plain');
        res.writeHead(200, { 'Content-Type': im.type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=31536000, immutable' }); return res.end(im.buf);
      }
      if (req.method === 'POST') {
        if (limited(ip)) return send(res, 429, { error: 'too many requests' });
        const body = await readBody(req, p === '/api/meta' ? 400000 : 20000);
        if (p === '/api/meta') return send(res, 201, chain.putMeta(body));
        if (p === '/api/indexes') return send(res, 201, publishIndex(body));
        if (p === '/api/trade') {   // a swap made on the site: verified on chain, then kept for the wallet that sent it
          const r = await chain.readTrade(String(body.tx || '')).catch(() => null);
          if (!r || !r.moves.length) return send(res, 400, { error: 'no stock token trade in that transaction' });
          const list = db.trades[r.from] ||= [];
          for (const m of r.moves) {
            if (list.some(x => x.tx === r.tx && x.sym === m.sym)) continue;
            const sb = D.STOCKS.find(s => (s.chain || '').split(' ')[0] === m.sym);
            list.push({ tx: r.tx, sym: m.sym, side: m.net > 0 ? 'buy' : 'sell', amt: Math.abs(m.net), usd: sb ? refUsd(sb.id) : null, at: r.at });
          }
          db.trades[r.from] = list.slice(-500); save();
          return send(res, 201, { trades: db.trades[r.from] });
        }
        if (p === '/api/calls') return send(res, 201, makeCall(body));
        if (p === '/api/follow') {
          const id = String(body.id || ''); if (!allIndexes().some(i => i.id === id)) return send(res, 404, { error: 'not found' });
          db.follows[id] = Math.max(0, (db.follows[id] || 0) + (body.on ? 1 : -1)); save();
          return send(res, 200, { fol: db.follows[id] });
        }
      }
      return send(res, 404, { error: 'not found' });
    }
    if (req.method === 'GET' && (p.startsWith('/s/') || p.startsWith('/og/'))) return share(req, res, p);
    const file = p === '/' ? '/index.html' : p === '/docs' || p === '/docs/' ? '/docs.html' : p === '/deploy' ? '/deploy.html' : p;
    if (!PUBLIC.test(file)) return send(res, 404, 'not found', 'text/plain');
    fs.readFile(path.join(ROOT, file), (e, buf) => {
      if (e) return send(res, 404, 'not found', 'text/plain');
      const html = file.endsWith('.html');
      res.writeHead(200, { ...SEC, ...(html ? { 'Content-Security-Policy': CSP, 'X-Frame-Options': 'SAMEORIGIN' } : {}), 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': file.startsWith('/assets/') ? 'public, max-age=86400' : 'no-cache' });
      res.end(buf);
    });
  } catch (e) {
    send(res, e.status || 500, { error: e.status ? e.message : 'server error' });
    if (!e.status) console.error(e);
  }
});

/* ------------------------------------------------------------------ share links */
function baseUrl(req) {
  const proto = (req.headers['x-forwarded-proto'] || 'http').split(',')[0];
  return process.env.PUBLIC_URL || `${proto}://${req.headers['x-forwarded-host'] || req.headers.host}`;
}
const pctS = v => v == null ? '—' : (v > 0 ? '+' : '') + v.toFixed(2) + '%';
const fmtN = (v, d = 2) => v == null ? '—' : (+v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
async function shareCard(kind, id) {
  if (kind === 'index') {
    const ix = allIndexes().find(i => i.id === id); if (!ix) return null;
    const s = summary(ix);
    return { title: `${ix.name.zh} · $${ix.tk}`, desc: `${ix.name.en} — ${ix.desc?.en || ''}`, target: '/#index-' + ix.id,
      card: { kicker: '指数 · INDEX', title: ix.name.zh === ix.name.en ? ix.name.zh : `${ix.name.zh} ${ix.name.en}`, sub: `$${ix.tk} · ${ix.m.length} 成分股 · USD`, big: fmtN(s.lvl),
        change: s.ret, changeLabel: ix.per === '3M' ? '3M' : '1Y', spark: s.spark, rows: [['3M', pctS(s.r3m)], ['1Y', pctS(s.r1y)], ['基准', '1000']] } };
  }
  if (kind === 'call') {
    const c = db.calls.find(x => x.id === id); if (!c) return null;
    const v = callView(c), a = assetName(c.asset), nm = c.asset.startsWith('stock:') ? a.name : a.name, dirZh = c.dir === 'long' ? '做多' : '做空';
    return { title: `${dirZh} ${nm.zh} · ${pctS(v.ret)}`, desc: `${c.dir === 'long' ? 'Long' : 'Short'} ${nm.en}, ${c.days} days — entry ${fmtN(c.entry)} recorded by the SHAO server.`, target: '/#call-' + c.id,
      card: { kicker: '喊单 · CALL', title: `${dirZh} ${nm.zh}`, sub: `${c.address.slice(0, 6)}…${c.address.slice(-4)} · ${c.days} 天 · ${c.at.slice(0, 10)}`, big: fmtN(v.exit), change: v.ret, changeLabel: v.settled ? '已结算' : '进行中',
        rows: [['入场', fmtN(c.entry)], ['目标', c.target ? fmtN(c.target) : '—'], ['结算日', c.settleAt.slice(0, 10)]] } };
  }
  if (kind === 'token') {
    const k = await chain.launch(id); if (!k) return null;
    const pts = k.trades.map(t => t.p);
    return { title: `${k.name} ($${k.symbol})`, desc: k.desc || `${k.name} on the SHAO launchpad`, target: '/#token-' + k.token,
      card: { kicker: '发射台 · LAUNCHPAD', title: k.name, sub: `$${k.symbol} / ${k.stockSym || '—'} · 高于底价 ${k.aboveFloor >= 0 ? '+' : ''}${k.aboveFloor.toFixed(1)}%`,
        big: k.mcapUsd ? '$' + fmtN(k.mcapUsd, 0) : fmtN(k.mcap, 2) + ' ' + (k.stockSym || ''), change: k.c24, changeLabel: '24h', spark: pts.length > 1 ? pts : null,
        img: k.img ? chain.image(k.img.slice(9)) : null, rows: [['持有人', String(k.holders)], ['成交', String(k.trades)], ['成交额', k.volUsd != null ? '$' + fmtN(k.volUsd, 0) : fmtN(k.vol, 2) + ' ' + (k.stockSym || '')]] } };
  }
  return null;
}
async function share(req, res, p) {
  const m = /^\/(s|og)\/(index|call|token)\/([\w-]{1,64}?)(\.png)?$/.exec(p);
  if (!m) return send(res, 404, 'not found', 'text/plain');
  await loadQuotes(); if (!histAt) await loadHistory();
  const sc = await shareCard(m[2], m[3]);
  if (!sc) return send(res, 404, 'not found', 'text/plain');
  if (m[1] === 'og') {
    let buf = null; try { buf = await og.png(p, sc.card); } catch (e) { console.error('og', e.message); }
    if (!buf) buf = fs.readFileSync(path.join(ROOT, 'og.png'));
    res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=300' }); return res.end(buf);
  }
  return send(res, 200, og.page({ ...sc, image: `/og/${m[2]}/${m[3]}.png`, base: baseUrl(req) }), 'text/html; charset=utf-8');
}

server.listen(PORT, () => {
  console.log('SHAO on :' + PORT);
  chain.start(); og.warm(); extras.calendar();
  loadQuotes().then(() => loadHistory(true));
  setInterval(() => loadHistory(), 3600e3).unref();
});
