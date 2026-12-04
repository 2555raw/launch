/* SHAO 芍 — BNB Chain side of the server.
 * Follows the launchpad's events (tokens created, trades, graduations) into the database,
 * keeps token metadata (image, description, links) that is too big to put on chain,
 * and knows the BNB price. Does nothing when LAUNCHPAD_ADDRESS is not set.
 *
 * Env: CHAIN_ID (56 | 97 | 31337), BSC_RPC, LAUNCHPAD_ADDRESS, LAUNCHPAD_BLOCK, BASKET_ROUTER_ADDRESS, LOG_CHUNK
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { JsonRpcProvider, Contract, Interface, formatEther, id: keccakId, getAddress } = require('ethers');
const ABI = require('./abi.js');

const NETS = {
  56: { name: 'BNB Chain', rpc: 'https://bsc-dataseed.bnbchain.org', explorer: 'https://bscscan.com', dex: 'https://pancakeswap.finance/swap?chain=bsc&outputCurrency=' },
  97: { name: 'BNB Chain Testnet', rpc: 'https://data-seed-prebsc-1-s1.bnbchain.org:8545', explorer: 'https://testnet.bscscan.com', dex: 'https://pancakeswap.finance/swap?chain=bscTestnet&outputCurrency=' },
  31337: { name: 'Local', rpc: 'http://127.0.0.1:8545', explorer: '', dex: '' },
};
const CHAIN_ID = +process.env.CHAIN_ID || 56;
const NET = { ...(NETS[CHAIN_ID] || NETS[56]), id: CHAIN_ID };
if (process.env.BSC_RPC) NET.rpc = process.env.BSC_RPC;
const addr = v => { try { return v ? getAddress(v) : null; } catch { return null; } };
const LP = addr(process.env.LAUNCHPAD_ADDRESS);
const BR = addr(process.env.BASKET_ROUTER_ADDRESS);
const CHUNK = +process.env.LOG_CHUNK || 2000;

function create({ db, save, DATA_DIR, investable }) {
  const META_DIR = path.join(DATA_DIR, 'meta');
  fs.mkdirSync(META_DIR, { recursive: true });
  const provider = (LP || BR) ? new JsonRpcProvider(NET.rpc, CHAIN_ID, { staticNetwork: true, batchMaxCount: 20 }) : null;
  const iface = new Interface(ABI.launchpad);
  const lp = LP ? new Contract(LP, ABI.launchpad, provider) : null;
  const br = BR ? new Contract(BR, ABI.basket, provider) : null;

  // reset the chain data if the launchpad changed (new deploy, other network)
  if (!db.chain || db.chain.lp !== LP || db.chain.net !== CHAIN_ID) {
    db.chain = { lp: LP, net: CHAIN_ID, last: (+process.env.LAUNCHPAD_BLOCK || 1) - 1, tokens: {}, trades: {}, params: null };
  }
  const C = db.chain;
  const status = { ok: !!LP, synced: false, error: null, head: 0 };
  let baskets = {};

  /* ---------------------------------------------------------------- params */
  async function loadParams() {
    if (C.params || !lp) return;
    const [initVBNB, initVTok, curveSupply, tradeFeeBps, gradFeeBps, createFee] = await Promise.all(
      ['initVBNB', 'initVTok', 'curveSupply', 'tradeFeeBps', 'gradFeeBps', 'createFee'].map(f => lp[f]()));
    C.params = { initVBNB: formatEther(initVBNB), initVTok: formatEther(initVTok), curveSupply: formatEther(curveSupply),
      tradeFeeBps: Number(tradeFeeBps), gradFeeBps: Number(gradFeeBps), createFee: formatEther(createFee) };
    save();
  }
  async function refreshFees() {   // fees can change, the curve shape cannot
    if (!lp || !C.params) return;
    try {
      const [t, g, c] = await Promise.all([lp.tradeFeeBps(), lp.gradFeeBps(), lp.createFee()]);
      Object.assign(C.params, { tradeFeeBps: Number(t), gradFeeBps: Number(g), createFee: formatEther(c) });
    } catch { /* keep the last values */ }
  }

  /* ---------------------------------------------------------------- indexer */
  const blockTime = new Map();
  async function timeOf(n) {
    if (!blockTime.has(n)) { const b = await provider.getBlock(n); blockTime.set(n, b.timestamp * 1000); if (blockTime.size > 5000) blockTime.delete(blockTime.keys().next().value); }
    return blockTime.get(n);
  }
  const num = v => +formatEther(v);
  function apply(ev, log, t) {
    const a = ev.args, token = getAddress(a.token);
    if (ev.name === 'Created') {
      const P = C.params;
      C.tokens[token] = { token, creator: a.creator.toLowerCase(), name: a.name, symbol: a.symbol, meta: a.metaURI, pair: a.pair,
        at: t, block: log.blockNumber, tx: log.transactionHash, vBNB: +P.initVBNB, vTok: +P.initVTok, real: 0, graduated: false, gradAt: null,
        trades: 0, vol: 0, traders: [] };
      C.trades[token] = [];
    } else if (ev.name === 'Trade') {
      const k = C.tokens[token]; if (!k) return;
      Object.assign(k, { vBNB: num(a.vBNB), vTok: num(a.vTok), real: num(a.realBNB) });
      k.trades++; k.vol += num(a.bnb);
      const who = a.trader.toLowerCase(); if (!k.traders.includes(who) && k.traders.length < 5000) k.traders.push(who);
      const list = C.trades[token];
      list.push({ t, buy: a.isBuy, bnb: num(a.bnb), amt: num(a.amount), p: k.vBNB / k.vTok, who, tx: log.transactionHash });
      if (list.length > 3000) list.splice(0, list.length - 3000);
    } else if (ev.name === 'Graduated') {
      const k = C.tokens[token]; if (!k) return;
      Object.assign(k, { graduated: true, gradAt: t, gradRaised: k.real, real: 0 });
    }
  }
  async function poll() {
    if (!lp) return;
    try {
      await loadParams();
      const head = await provider.getBlockNumber(); status.head = head;
      for (let i = 0; i < 25 && C.last < head; i++) {
        const from = C.last + 1, to = Math.min(head, from + CHUNK - 1);
        const logs = await provider.getLogs({ address: LP, fromBlock: from, toBlock: to });
        for (const log of logs) {
          let ev; try { ev = iface.parseLog(log); } catch { continue; }
          if (ev) apply(ev, log, await timeOf(log.blockNumber));
        }
        C.last = to;
        if (logs.length) save();
      }
      status.synced = C.last >= head; status.error = null;
      if (!status.synced) save();
    } catch (e) { status.error = String(e.shortMessage || e.message).slice(0, 200); }
  }
  async function loop() { await poll(); setTimeout(loop, status.synced ? 4000 : 500).unref(); }

  async function loadBaskets() {
    if (!br) return;
    const next = {};
    for (const id of investable()) {
      try { const b = await br.getBasket(keccakId(id)); if (b.active) next[id] = { tokens: [...b.tokens], weights: b.weights.map(Number) }; } catch { /* not set */ }
    }
    baskets = next;
  }

  /* ---------------------------------------------------------------- BNB price */
  let bnb = { usd: null, at: 0 };
  async function bnbUsd() {
    if (Date.now() - bnb.at < 60000) return bnb.usd;
    bnb.at = Date.now();
    const tries = [
      ['https://api.coingecko.com/api/v3/simple/price?ids=binancecoin&vs_currencies=usd', j => j.binancecoin.usd],
      ['https://api.binance.com/api/v3/ticker/price?symbol=BNBUSDT', j => +j.price],
      ['https://api.kraken.com/0/public/Ticker?pair=BNBUSD', j => +Object.values(j.result)[0].c[0]],
    ];
    for (const [u, pick] of tries) {
      try { const r = await fetch(u, { signal: AbortSignal.timeout(8000) }); if (r.ok) { const v = pick(await r.json()); if (v > 0) { bnb.usd = v; break; } } } catch { /* next */ }
    }
    return bnb.usd;
  }

  /* ---------------------------------------------------------------- metadata */
  const IMG = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
  const url = v => typeof v === 'string' && /^https:\/\/[^\s"<>]{3,200}$/.test(v.trim()) ? v.trim() : '';
  function putMeta(body) {
    const desc = typeof body.desc === 'string' ? body.desc.trim().slice(0, 280) : '';
    const stock = typeof body.stock === 'string' && /^[a-z0-9]{2,12}$/.test(body.stock) ? body.stock : '';
    let img = '';
    if (body.img) {
      const m = IMG.exec(body.img); if (!m) throw Object.assign(new Error('image must be a jpeg, png or webp data URL'), { status: 400 });
      if (m[2].length > 270000) throw Object.assign(new Error('image too large'), { status: 413 });
      img = body.img;
    }
    const meta = { desc, img, x: url(body.x), tg: url(body.tg), web: url(body.web), stock };
    const hash = crypto.createHash('sha256').update(JSON.stringify(meta)).digest('hex').slice(0, 40);
    const f = path.join(META_DIR, hash + '.json');
    if (!fs.existsSync(f)) fs.writeFileSync(f, JSON.stringify(meta));
    return { uri: 'shao:' + hash };
  }
  const metaCache = new Map();
  function getMeta(uri) {
    const m = /^shao:([0-9a-f]{40})$/.exec(uri || ''); if (!m) return null;
    if (!metaCache.has(m[1])) { try { metaCache.set(m[1], JSON.parse(fs.readFileSync(path.join(META_DIR, m[1] + '.json'), 'utf8'))); } catch { return null; } }
    return metaCache.get(m[1]);
  }
  function image(hash) {
    const meta = getMeta('shao:' + hash); const m = meta && IMG.exec(meta.img);
    return m ? { type: 'image/' + m[1], buf: Buffer.from(m[2], 'base64') } : null;
  }

  /* ---------------------------------------------------------------- views */
  function view(k, usd) {
    const P = C.params, sold = +P.initVTok - k.vTok, price = k.vBNB / k.vTok;
    const meta = getMeta(k.meta) || {};
    const list = C.trades[k.token] || [], dayAgo = Date.now() - 864e5;
    const old = list.find(x => x.t >= dayAgo), before = list.filter(x => x.t < dayAgo).pop();
    const ref = before ? before.p : (old ? +P.initVBNB / +P.initVTok : null);
    return {
      token: k.token, creator: k.creator, name: k.name, symbol: k.symbol, pair: k.pair, at: k.at, tx: k.tx,
      desc: meta.desc || '', img: meta.img ? '/api/img/' + k.meta.slice(5) : '', x: meta.x || '', tg: meta.tg || '', web: meta.web || '', stock: meta.stock || '',
      price, priceUsd: usd ? price * usd : null, vBNB: k.vBNB, vTok: k.vTok, mcap: price * 1e9, mcapUsd: usd ? price * 1e9 * usd : null,
      raised: k.graduated && k.gradRaised != null ? k.gradRaised : k.real, progress: k.graduated ? 100 : Math.min(100, sold / +P.curveSupply * 100), graduated: k.graduated, gradAt: k.gradAt,
      trades: k.trades, vol: k.vol, holders: k.traders.length, c24: ref ? (price / ref - 1) * 100 : null,
      vol24: list.filter(x => x.t >= dayAgo).reduce((a, x) => a + x.bnb, 0), last: list.length ? list[list.length - 1].t : k.at,
    };
  }
  async function launches(trader) {
    const usd = await bnbUsd(), t = (trader || '').toLowerCase();
    return Object.values(C.tokens).filter(k => !t || k.traders.includes(t) || k.creator === t).map(k => view(k, usd));
  }
  async function launch(token) {
    const a = addr(token); const k = a && C.tokens[a]; if (!k) return null;
    return { ...view(k, await bnbUsd()), trades: (C.trades[a] || []).slice(-1000) };
  }
  async function info() {
    return {
      id: NET.id, name: NET.name, rpc: (NETS[NET.id] || NETS[56]).rpc, explorer: NET.explorer, dex: NET.dex,
      launchpad: LP, basketRouter: BR, params: C.params, synced: status.synced, error: status.error,
      baskets: Object.keys(baskets), bnbUsd: await bnbUsd(),
    };
  }
  function stats() {
    const ks = Object.values(C.tokens), P = C.params;
    if (!P) return { launches: 0, graduated: 0, volBNB: 0, feesBNB: 0 };
    const vol = ks.reduce((a, k) => a + k.vol, 0);
    return { launches: ks.length, graduated: ks.filter(k => k.graduated).length, volBNB: vol,
      feesBNB: ks.length * +P.createFee + vol * P.tradeFeeBps / 10000 };
  }

  function start() {
    if (lp) loop();
    if (br) { loadBaskets(); setInterval(loadBaskets, 600e3).unref(); }
    if (lp) setInterval(refreshFees, 600e3).unref();
  }
  return { start, info, launches, launch, putMeta, getMeta, image, stats, bnbUsd, NET };
}
module.exports = { create };
