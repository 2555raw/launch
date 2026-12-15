/* SHAO 芍 — BNB Chain side of the server.
 * Follows the stock-paired launchpad (ShaoStockLaunchpad) and the PancakeSwap V3 pools it creates:
 * launches, swaps and fee collections go into the database. Keeps token metadata (image,
 * description, links) that is too big to put on chain, and knows the BNB and stock-token prices.
 * Does nothing when LAUNCHPAD_ADDRESS is not set.
 *
 * Env: CHAIN_ID (56 | 97 | 31337), BSC_RPC, LAUNCHPAD_ADDRESS, LAUNCHPAD_BLOCK, BASKET_ROUTER_ADDRESS,
 *      QUOTER_ADDRESS, USDT_ADDRESS, LOG_CHUNK
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { JsonRpcProvider, Contract, Interface, formatEther, parseEther, id: keccakId, getAddress, solidityPacked, ZeroAddress } = require('ethers');
const ABI = require('./abi.js');
const { CHAIN_STOCKS } = require('./data.js');

const NETS = {
  56: { name: 'BNB Chain', rpc: 'https://bsc-dataseed.bnbchain.org', explorer: 'https://bscscan.com', dex: 'https://pancakeswap.finance/swap?chain=bsc&outputCurrency=',
    quoter: '0xB048Bbc1Ee6b733FFfCFb9e9CeF7375518e25997', usdt: '0x55d398326f99059fF775485246999027B3197955',
    // United Stables (U), a dollar stablecoin with deep PancakeSwap V3 pools against WBNB: some stock tokens trade only against it
    u: '0xcE24439F2D9C6a2289F741120FE202248B666666' },
  97: { name: 'BNB Chain Testnet', rpc: 'https://data-seed-prebsc-1-s1.bnbchain.org:8545', explorer: 'https://testnet.bscscan.com', dex: 'https://pancakeswap.finance/swap?chain=bscTestnet&outputCurrency=',
    quoter: '0xbC203d7f83677c7ed3F7acEc959963E7F4ECC5C2', usdt: '' },
  31337: { name: 'Local', rpc: 'http://127.0.0.1:8545', explorer: '', dex: '', quoter: '', usdt: '' },
};
const CHAIN_ID = +process.env.CHAIN_ID || 56;
const NET = { ...(NETS[CHAIN_ID] || NETS[56]), id: CHAIN_ID };
// bsc-dataseed drops eth_getLogs, so mainnet reads go to a node that serves logs; wallets still get the official RPC
if (CHAIN_ID === 56) NET.rpc = 'https://bsc-rpc.publicnode.com';
if (process.env.BSC_RPC) NET.rpc = process.env.BSC_RPC;
const addr = v => { try { return v ? getAddress(v) : null; } catch { return null; } };
const LP = addr(process.env.LAUNCHPAD_ADDRESS);
const BR = addr(process.env.BASKET_ROUTER_ADDRESS);
const QUOTER = addr(process.env.QUOTER_ADDRESS) || addr(NET.quoter);
const USDT = addr(process.env.USDT_ADDRESS) || addr(NET.usdt);
const U_STABLE = addr(NET.u);
const CHUNK = +process.env.LOG_CHUNK || 2000;
const SITE_ID = Object.fromEntries(Object.entries(CHAIN_STOCKS).map(([id, s]) => [s.addr.toLowerCase(), id]));
const Q96 = 2 ** 96;
const tickPrice = t => Math.pow(1.0001, t);     // stock per token at a tick (both have 18 decimals)

function create({ db, save, DATA_DIR, investable, refUsd = () => null }) {
  const META_DIR = path.join(DATA_DIR, 'meta');
  fs.mkdirSync(META_DIR, { recursive: true });
  const provider = (LP || BR) ? new JsonRpcProvider(NET.rpc, CHAIN_ID, { staticNetwork: true, batchMaxCount: 20 }) : null;
  const iface = new Interface(ABI.launchpad);
  const poolIface = new Interface(ABI.pool);
  const SWAP_TOPICS = []; poolIface.forEachEvent(e => SWAP_TOPICS.push(e.topicHash));
  const lp = LP ? new Contract(LP, ABI.launchpad, provider) : null;
  const br = BR ? new Contract(BR, ABI.basket, provider) : null;
  const quoter = QUOTER && provider ? new Contract(QUOTER, ABI.quoter, provider) : null;

  // reset the chain data if the launchpad changed (new deploy, other network, other contract kind)
  if (!db.chain || db.chain.lp !== LP || db.chain.net !== CHAIN_ID || db.chain.kind !== 'v3') {
    db.chain = { kind: 'v3', lp: LP, net: CHAIN_ID, last: (+process.env.LAUNCHPAD_BLOCK || 1) - 1, tokens: {}, trades: {}, stocks: {}, params: null };
  }
  const C = db.chain;
  const status = { ok: !!LP, synced: false, error: null, head: 0 };
  let baskets = {};

  /* ---------------------------------------------------------------- params */
  async function loadParams() {
    if (!lp) return;
    if (!C.params) {
      const [npm, router, wbnb] = await Promise.all([lp.npm(), lp.router(), lp.wbnb()]);
      C.params = { npm, router, wbnb, launchFee: '0.005', treasury: null };
    }
    if (!C.params.at || Date.now() - C.params.at > 600e3) {
      try {
        const [f, tr] = await Promise.all([lp.launchFee(), lp.treasury()]);
        Object.assign(C.params, { launchFee: formatEther(f), treasury: tr, at: Date.now() });
      } catch { /* keep the last values */ }
    }
  }

  /* ---------------------------------------------------------------- indexer */
  const blockTime = new Map(), txFrom = new Map();
  async function timeOf(n) {
    if (!blockTime.has(n)) { const b = await provider.getBlock(n); blockTime.set(n, b.timestamp * 1000); if (blockTime.size > 5000) blockTime.delete(blockTime.keys().next().value); }
    return blockTime.get(n);
  }
  async function fromOf(h) {
    if (!txFrom.has(h)) { const tx = await provider.getTransaction(h); txFrom.set(h, tx ? tx.from.toLowerCase() : ''); if (txFrom.size > 5000) txFrom.delete(txFrom.keys().next().value); }
    return txFrom.get(h);
  }
  const num = v => +formatEther(v);
  const abs = v => (v < 0n ? -v : v);
  for (const [id, st] of Object.entries(C.alias || {})) SITE_ID[st.toLowerCase()] = id;
  const poolOf = {};    // pool -> token
  for (const k of Object.values(C.tokens)) poolOf[k.pool.toLowerCase()] = k.token;

  async function applyLp(ev, log, t) {
    const a = ev.args;
    if (ev.name === 'StockSet') {
      const st = getAddress(a.stock);
      C.stocks[st] = { enabled: a.enabled, startTick: Number(a.startTick) };
      // off mainnet, stand-in stock tokens are matched to the site's stocks by symbol
      if (CHAIN_ID !== 56 && !SITE_ID[st.toLowerCase()]) {
        try { const sym = await new Contract(st, ABI.token, provider).symbol(); const id = Object.keys(CHAIN_STOCKS).find(k => CHAIN_STOCKS[k].sym === sym); if (id) { (C.alias ||= {})[id] = st; SITE_ID[st.toLowerCase()] = id; } } catch { /* not an ERC-20 */ }
      }
    } else if (ev.name === 'Launched') {
      const token = getAddress(a.token), tk = new Contract(token, ABI.token, provider);
      const [name, symbol, meta] = await Promise.all([tk.name(), tk.symbol(), tk.metaURI()]);
      C.tokens[token] = { token, creator: a.creator.toLowerCase(), name, symbol, meta, stock: getAddress(a.stock), pool: getAddress(a.pool),
        tokenId: String(a.tokenId), floorTick: Number(a.floorTick), tokenIs0: a.tokenIs0, price: tickPrice(Number(a.floorTick)),
        at: t, block: log.blockNumber, tx: log.transactionHash, trades: 0, vol: 0, traders: [], fees: { token: 0, stock: 0 } };
      C.trades[token] = [];
      poolOf[a.pool.toLowerCase()] = token;
    } else if (ev.name === 'FeesCollected') {
      const k = C.tokens[getAddress(a.token)]; if (!k) return;
      k.fees.token += num(a.tokenToCreator); k.fees.stock += num(a.stockToCreator);
    } else if (ev.name === 'CreatorChanged') {
      const k = C.tokens[getAddress(a.token)]; if (k) k.creator = a.creator.toLowerCase();
    }
  }
  async function applySwap(ev, log, t) {
    const token = poolOf[log.address.toLowerCase()]; const k = token && C.tokens[token]; if (!k) return;
    const a = ev.args;
    const dTok = k.tokenIs0 ? a.amount0 : a.amount1, dStock = k.tokenIs0 ? a.amount1 : a.amount0;
    const r = Number(a.sqrtPriceX96) / Q96, p = r * r;
    k.price = k.tokenIs0 ? p : 1 / p;
    const stockAmt = num(abs(dStock)), who = await fromOf(log.transactionHash);
    k.trades++; k.vol += stockAmt;
    if (who && !k.traders.includes(who) && k.traders.length < 5000) k.traders.push(who);
    const list = C.trades[token];
    list.push({ t, buy: dTok < 0n, stock: stockAmt, amt: num(abs(dTok)), p: k.price, who, tx: log.transactionHash });
    if (list.length > 3000) list.splice(0, list.length - 3000);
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
          if (ev) await applyLp(ev, log, await timeOf(log.blockNumber));
        }
        const pools = Object.keys(poolOf);
        let swaps = [];
        for (let j = 0; j < pools.length; j += 200) {   // RPCs cap the address list
          swaps = swaps.concat(await provider.getLogs({ address: pools.slice(j, j + 200).map(getAddress), topics: [SWAP_TOPICS], fromBlock: from, toBlock: to }));
        }
        swaps.sort((x, y) => x.blockNumber - y.blockNumber || x.index - y.index);
        for (const log of swaps) {
          let ev; try { ev = poolIface.parseLog(log); } catch { continue; }
          if (ev) await applySwap(ev, log, await timeOf(log.blockNumber));
        }
        C.last = to;
        if (logs.length || swaps.length) save();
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

  /* ---------------------------------------------------------------- prices */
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

  // Best PancakeSwap V3 route from WBNB to each stock token (and its USD price), found with the quoter.
  // A stock token can be bought with BNB in one PancakeSwap V3 swap (`tokens`/`fees`), or only on
  // another venue (`ext`: Uniswap V3 or PancakeSwap V2), or not at all; then the launch still pairs
  // with it and trades are paid in the stock token. A pool whose price is far from the share price
  // (empty or broken pools) does not count as a route.
  const UNI = CHAIN_ID === 56 ? { quoter: '0x78D78E420Da98ad378D7799bE8f4AF69033EB077' } : null;
  const V2 = CHAIN_ID === 56 ? '0x10ED43C718714eb63d5aA57B78B54704E256024E' : null;
  const uniQuoter = UNI && provider ? new Contract(UNI.quoter, ABI.quoter, provider) : null;
  // Uniswap v4: some stock tokens trade only in v4 pools against USDT (no hooks). Pool keys were read on-chain
  // from the pool ids (PositionManager.poolKeys, checked against keccak256 of the key); the deepest pool per token
  // without hooks (pools with unknown hook contracts are left out).
  // Bought BNB -> USDT on Uniswap V3, then USDT -> stock in the v4 pool, in one Universal Router transaction.
  const V4 = CHAIN_ID === 56 ? { quoter: '0x9f75dd27d6664c475b90e105573e550ff69437b0' } : null;
  const V4_POOLS = CHAIN_ID === 56 ? {
    '0xE92bE960aE64F6a914Ca77014CaC9E56DE7f36C1': ['0x55d398326f99059fF775485246999027B3197955', '0xE92bE960aE64F6a914Ca77014CaC9E56DE7f36C1', 49980, 500],   // JDon
    '0x467e59ce5D5fe01686D4A80dd1E1DAE13549AA6c': ['0x467e59ce5D5fe01686D4A80dd1E1DAE13549AA6c', '0x55d398326f99059fF775485246999027B3197955', 49980, 500],   // BIDUon
    '0x6459303F58244Ff1E7A42b90aA3782Dfb6Ca6969': ['0x55d398326f99059fF775485246999027B3197955', '0x6459303F58244Ff1E7A42b90aA3782Dfb6Ca6969', 70000, 700],   // TCOMon
    '0x9810beac9af3C30d14cFB61cDd557E160f60FD50': ['0x55d398326f99059fF775485246999027B3197955', '0x9810beac9af3C30d14cFB61cDd557E160f60FD50', 50000, 500],   // LIon
    '0xC6f9eDbeE6042a237D72493bBdA3eE2c3c62F708': ['0x55d398326f99059fF775485246999027B3197955', '0xC6f9eDbeE6042a237D72493bBdA3eE2c3c62F708', 49000, 490],   // NIOon
    '0x282973969118F9fe39bf2FF3D8DD1EFEE82CCb11': ['0x282973969118F9fe39bf2FF3D8DD1EFEE82CCb11', '0x55d398326f99059fF775485246999027B3197955', 50000, 500],   // NTESon
  } : {};
  const v4q = V4 && provider ? new Contract(V4.quoter, ['function quoteExactInputSingle(((address currency0, address currency1, uint24 fee, int24 tickSpacing, address hooks) poolKey, bool zeroForOne, uint128 exactAmount, bytes hookData) params) returns (uint256 amountOut, uint256 gasEstimate)'], provider) : null;
  async function bestV4(W, stock) {
    const k = V4_POOLS[getAddress(stock)]; if (!k || !v4q || !uniQuoter || !USDT) return null;
    let hop = null;   // BNB -> USDT on Uniswap V3
    for (const f of [100, 500, 3000]) { const o = await uniQuoter.quoteExactInput.staticCall(pathOf([W, USDT], [f]), parseEther('0.1')).then(r => r[0], () => 0n); if (o > 0n && (!hop || o > hop.out)) hop = { f, out: o }; }
    if (!hop) return null;
    const key = { currency0: k[0], currency1: k[1], fee: k[2], tickSpacing: k[3], hooks: '0x0000000000000000000000000000000000000000' }, zeroForOne = getAddress(k[0]) === getAddress(USDT);
    const [out] = await v4q.quoteExactInputSingle.staticCall({ poolKey: key, zeroForOne, exactAmount: hop.out, hookData: '0x' });
    return { kind: 'v4', tokens: [W, USDT, stock], fees: [hop.f], key: [k[0], k[1], k[2], k[3]], fee: k[2], out };
  }
  const v2 = V2 && provider ? new Contract(V2, ['function getAmountsOut(uint256, address[]) view returns (uint256[])'], provider) : null;
  const refOf = stock => { const id = SITE_ID[stock.toLowerCase()]; return id && CHAIN_STOCKS[id].ref ? refUsd(CHAIN_STOCKS[id].ref) : null; };
  const routes = {};  // stock -> { tokens, fees, perBnb, ext, usd, src, at }
  const pathOf = (tokens, fees) => solidityPacked(fees.flatMap((f, i) => i ? ['uint24', 'address'] : ['address', 'uint24', 'address']), fees.flatMap((f, i) => i ? [f, tokens[i + 1]] : [tokens[0], f, tokens[1]]));
  async function bestV3(q, W, stock) {
    const cands = [];
    for (const f of [2500, 500, 100, 10000, 3000]) {
      cands.push({ tokens: [W, stock], fees: [f] });
      if (USDT) for (const f0 of [100, 500]) cands.push({ tokens: [W, USDT, stock], fees: [f0, f] });
      if (U_STABLE) cands.push({ tokens: [W, U_STABLE, stock], fees: [500, f] });
    }
    const outs = await Promise.all(cands.map(c => q.quoteExactInput.staticCall(pathOf(c.tokens, c.fees), parseEther('0.1')).then(r => r[0], () => 0n)));
    let best = null; outs.forEach((o, i) => { if (o > 0n && (!best || o > best.out)) best = { ...cands[i], out: o }; });
    return best;
  }
  async function route(stock) {
    const r = routes[stock];
    if (r && Date.now() - r.at < (r.tokens ? 120e3 : 300e3)) return r;
    if (!quoter || !C.params) return r || null;
    const W = C.params.wbnb, usd = await bnbUsd(), ref = refOf(stock);
    // a route is only kept if 0.1 BNB buys within 25% of the share price
    const sane = out => { if (!out) return false; const px = usd ? usd / (num(out) * 10) : null; return !ref || !px || Math.abs(px / ref - 1) < 0.25; };
    const pcs = await bestV3(quoter, W, stock).catch(() => null);
    let ext = null;
    if (!(pcs && sane(pcs.out))) {
      const uni = uniQuoter ? await bestV3(uniQuoter, W, stock).catch(() => null) : null;
      if (uni && sane(uni.out)) ext = { kind: 'uni', tokens: uni.tokens, fees: uni.fees, out: uni.out };
      if (!ext) { const v4r = await bestV4(W, stock).catch(() => null); if (v4r && sane(v4r.out)) ext = v4r; }
      if (!ext && v2) for (const path of [[W, stock], ...(USDT ? [[W, USDT, stock]] : [])]) {
        try { const a = await v2.getAmountsOut(parseEther('0.1'), path); const out = a[a.length - 1]; if (sane(out) && (!ext || out > ext.out)) ext = { kind: 'v2', tokens: path, fees: null, out }; } catch { /* no pair */ }
      }
    }
    const ok = pcs && sane(pcs.out), best = ok ? pcs.out : ext ? ext.out : null;
    const perBnb = best ? num(best) * 10 : null;
    routes[stock] = {
      tokens: ok ? pcs.tokens : null, fees: ok ? pcs.fees : null,
      ext: ext ? { kind: ext.kind, tokens: ext.tokens, fees: ext.fees, ...(ext.key ? { key: ext.key, fee: ext.fee } : {}) } : null,
      perBnb, usd: perBnb && usd ? usd / perBnb : ref, src: ok ? 'pcs' : ext ? ext.kind : ref ? 'ref' : null, at: Date.now(),
    };
    return routes[stock];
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
    const meta = getMeta(k.meta) || {};
    const r = routes[k.stock] || {}, sUsd = r.usd || null;
    const list = C.trades[k.token] || [], dayAgo = Date.now() - 864e5;
    const floor = tickPrice(k.floorTick);
    const old = list.find(x => x.t >= dayAgo), before = list.filter(x => x.t < dayAgo).pop();
    const ref = before ? before.p : (old ? floor : null);
    const id = SITE_ID[k.stock.toLowerCase()] || meta.stock || '';
    return {
      token: k.token, creator: k.creator, name: k.name, symbol: k.symbol, at: k.at, tx: k.tx,
      desc: meta.desc || '', img: meta.img ? '/api/img/' + k.meta.slice(5) : '', x: meta.x || '', tg: meta.tg || '', web: meta.web || '',
      stock: id, stockAddr: k.stock, stockSym: (CHAIN_STOCKS[id] || {}).sym || '', pool: k.pool, positionId: k.tokenId, tokenIs0: k.tokenIs0,
      price: k.price, floor, aboveFloor: (k.price / floor - 1) * 100, priceUsd: sUsd ? k.price * sUsd : null, floorUsd: sUsd ? floor * sUsd : null,
      mcap: k.price * 1e9, mcapUsd: sUsd ? k.price * 1e9 * sUsd : null, priceBnb: r.perBnb ? k.price / r.perBnb : null,
      trades: k.trades, vol: k.vol, volUsd: sUsd ? k.vol * sUsd : null, holders: k.traders.length, c24: ref ? (k.price / ref - 1) * 100 : null,
      vol24: list.filter(x => x.t >= dayAgo).reduce((a, x) => a + x.stock, 0), last: list.length ? list[list.length - 1].t : k.at,
      fees: k.fees, feesUsd: sUsd ? k.fees.stock * sUsd + k.fees.token * k.price * sUsd : null,
    };
  }
  async function warm(ks) { await Promise.all([...new Set(ks.map(k => k.stock))].map(s => route(s).catch(() => null))); }
  // Tokens the site does not list: the team's own test launches before going live, plus HIDE_TOKENS (comma-separated).
  // They stay on chain and can still be traded directly; the site just does not show them.
  const HIDDEN = new Set(['0x85F1b1e2b7d305F23dAc9Dc409Ccb2E9eE79c3Be', ...(process.env.HIDE_TOKENS || '').split(',')]
    .map(x => x.trim().toLowerCase()).filter(Boolean));
  const shown = () => Object.values(C.tokens).filter(k => !HIDDEN.has(k.token.toLowerCase()));
  async function launches(trader) {
    const usd = await bnbUsd(), t = (trader || '').toLowerCase();
    const ks = shown().filter(k => !t || k.traders.includes(t) || k.creator === t);
    await warm(ks);
    return ks.map(k => view(k, usd));
  }
  async function launch(token) {
    const a = addr(token); const k = a && !HIDDEN.has(a.toLowerCase()) && C.tokens[a]; if (!k) return null;
    await warm([k]);
    return { ...view(k, await bnbUsd()), trades: (C.trades[a] || []).slice(-1000) };
  }
  async function stockList() {
    // every stock the site knows, with the contract's allow-list state and a WBNB route when one exists
    const out = [];
    for (const [id, s] of Object.entries(CHAIN_STOCKS)) {
      const a = getAddress((C.alias && C.alias[id]) || s.addr), st = C.stocks[a];
      const r = await route(a).catch(() => null);
      out.push({ id, sym: s.sym, issuer: s.issuer, addr: a, enabled: !!(st && st.enabled), startTick: st ? st.startTick : null,
        floor: st ? tickPrice(st.startTick) : null, route: r && r.tokens ? { tokens: r.tokens, fees: r.fees } : null, ext: r ? r.ext : null,
        usd: r ? r.usd : refOf(a), src: r ? r.src : (refOf(a) ? 'ref' : null), perBnb: r ? r.perBnb : null });
    }
    return out;
  }
  async function info() {
    return {
      id: NET.id, name: NET.name, rpc: (NETS[NET.id] || NETS[56]).rpc, explorer: NET.explorer, dex: NET.dex,
      launchpad: LP, basketRouter: BR, quoter: QUOTER, params: C.params, synced: status.synced, error: status.error,
      stocks: LP ? await stockList() : [], baskets: Object.keys(baskets), bnbUsd: await bnbUsd(),
    };
  }
  function stats() {
    const ks = shown(), P = C.params;
    if (!P) return { launches: 0, volUsd: 0, feesUsd: 0, launchFeesBNB: 0 };
    const vs = ks.map(k => view(k, null));
    return { launches: ks.length, volUsd: vs.reduce((a, v) => a + (v.volUsd || 0), 0), feesUsd: vs.reduce((a, v) => a + (v.volUsd || 0), 0) * 0.0068,   // 1% pool fee less PancakeSwap's 32% protocol share
      launchFeesBNB: ks.length * +P.launchFee };
  }

  function start() {
    if (lp) loop();
    if (br) { loadBaskets(); setInterval(loadBaskets, 600e3).unref(); }
  }
  /* A swap made on the site, read back from the chain: which stock tokens the sender received or sent in that
     transaction. Nothing is taken on trust from the client but the transaction hash. */
  const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
  async function readTrade(hash) {
    if (!provider || !/^0x[0-9a-fA-F]{64}$/.test(hash || '')) return null;
    const rc = await provider.getTransactionReceipt(hash); if (!rc || rc.status !== 1) return null;
    const from = rc.from.toLowerCase(), blk = await provider.getBlock(rc.blockNumber), out = {};
    for (const lg of rc.logs) {
      const id = SITE_ID[lg.address.toLowerCase()]; if (!id || lg.topics[0] !== TRANSFER || lg.topics.length < 3) continue;
      const a = '0x' + lg.topics[1].slice(26), b = '0x' + lg.topics[2].slice(26), v = num(BigInt(lg.data));
      const k = out[id] ||= { id, sym: CHAIN_STOCKS[id].sym, net: 0 };
      if (b === from) k.net += v; if (a === from) k.net -= v;
    }
    return { from, at: blk ? blk.timestamp * 1000 : Date.now(), tx: hash.toLowerCase(), moves: Object.values(out).filter(k => Math.abs(k.net) > 0) };
  }

  /* Stock tokens that exist on chain but have no usable market yet (BABAon). Every few hours: list its Uniswap v4
     pools (GeckoTerminal), read each pool's key on chain, skip pools with hooks, and simulate a $50 buy and a small
     sell. "ready" means a pool sells within 10% of the share price and can be sold back within 10%. */
  const PENDING = CHAIN_ID === 56 ? [{ sym: 'BABAon', addr: '0xd5964f3fcee8D649995AB88F04b8982539c282D2', ref: 'baba' }] : [];
  const v4pm = provider ? new Contract('0x7a4a5c919ae2541aed11041a1aeee68f1287f95b', ['function poolKeys(bytes25) view returns (address currency0, address currency1, uint24 fee, int24 tickSpacing, address hooks)'], provider) : null;
  let pend = { at: 0, list: [] };
  async function pending() {
    if (!v4q || !v4pm || !USDT || Date.now() - pend.at < 4 * 3600e3) return pend.list;
    const list = [];
    for (const t of PENDING) {
      const ref = refUsd(t.ref), pools = [];
      try {
        const r = await fetch(`https://api.geckoterminal.com/api/v2/networks/bsc/tokens/${t.addr}/pools`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
        const ids = ((await r.json()).data || []).filter(p => /uniswap-v4/.test(p.relationships?.dex?.data?.id || '')).map(p => p.attributes.address);
        for (const id of ids) {
          const k = await v4pm.poolKeys(id.slice(0, 52)).catch(() => null); if (!k || k[0] === ZeroAddress && k[1] === ZeroAddress) continue;
          const key = { currency0: k[0], currency1: k[1], fee: k[2], tickSpacing: k[3], hooks: k[4] };
          if (key.hooks !== ZeroAddress || ![k[0], k[1]].map(getAddress).includes(getAddress(USDT))) continue;
          const z = getAddress(k[0]) === getAddress(USDT);
          const buy = await v4q.quoteExactInputSingle.staticCall({ poolKey: key, zeroForOne: z, exactAmount: parseEther('50'), hookData: '0x' }).then(o => 50 / num(o[0]), () => null);
          const sell = await v4q.quoteExactInputSingle.staticCall({ poolKey: key, zeroForOne: !z, exactAmount: parseEther('0.5'), hookData: '0x' }).then(o => num(o[0]) / 0.5, () => null);
          pools.push({ fee: Number(key.fee) / 1e4, buy, sell, buyOver: buy && ref ? +((buy / ref - 1) * 100).toFixed(1) : null, sellUnder: sell && ref ? +((1 - sell / ref) * 100).toFixed(1) : null });
        }
      } catch { /* try again next time */ }
      const ok = pools.filter(p => p.buyOver != null && p.sellUnder != null && p.buyOver <= 10 && p.sellUnder <= 10);
      list.push({ sym: t.sym, addr: t.addr, shareUsd: ref, ready: ok.length > 0, pools: pools.sort((a, b) => (a.buyOver ?? 1e9) - (b.buyOver ?? 1e9)) });
    }
    pend = { at: Date.now(), list }; return list;
  }

  return { start, info, launches, launch, putMeta, getMeta, image, stats, bnbUsd, readTrade, pending, NET };
}
module.exports = { create };
