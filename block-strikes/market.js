'use strict';
/* War-sensitive prices. Hyperliquid's public API: perpetual contracts that trade day and night, weekends included. CoinGecko's public API: coin supply and the total crypto market. */
const TTL = 45e3, CAP_TTL = 5 * 60e3, HOUR = 36e5;
const GOLD_OZ = 7.0e9;   // All gold ever mined, about 218,000 tonnes (World Gold Council), in troy ounces.
const COINS = { bitcoin: 'BTC', ethereum: 'ETH', solana: 'SOL' };
const json = async (url, opt = {}) => { let r = await fetch(url, { ...opt, signal: AbortSignal.timeout(9000) }); if (r.status === 429) { await new Promise(ok => setTimeout(ok, 1500)); r = await fetch(url, { ...opt, signal: AbortSignal.timeout(9000) }); } if (!r.ok) throw new Error(new URL(url).host + ' ' + r.status); return r.json(); };
const hl = body => json('https://api.hyperliquid.xyz/info', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
let caps = {}, capsTried = 0;
async function loadCaps() {
  capsTried = Date.now();
  const h = { headers: { 'user-agent': 'LiveStrikeNewsMap/1.0' } }, [m, g] = await Promise.all([json('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=' + Object.keys(COINS), h), json('https://api.coingecko.com/api/v3/global', h)]);
  caps = { supply: Object.fromEntries(m.map(c => [COINS[c.id], c.circulating_supply])), total: g.data.total_market_cap.usd, btc: g.data.market_cap_percentage.btc };
}
let body = null, tried = 0, busy = null;
async function pull() {
  tried = Date.now();
  if (Date.now() - capsTried > CAP_TTL) await loadCaps().catch(e => console.error('caps:', e.message));
  const line = async (coin, interval, span) => (await hl({ type: 'candleSnapshot', req: { coin, interval, startTime: Date.now() - span, endTime: Date.now() } })).map(c => [c.t, +c.c]);
  const day = c => line(c, '15m', 24 * HOUR);
  const [xyz, main, oil, gold, btc, eth, sol] = await Promise.all([hl({ type: 'metaAndAssetCtxs', dex: 'xyz' }), hl({ type: 'metaAndAssetCtxs' }), line('xyz:BRENTOIL', '1h', 7 * 24 * HOUR), day('xyz:GOLD'), day('BTC'), day('ETH'), day('SOL')]);
  const quote = ([meta, ctx], name) => { const c = ctx[meta.universe.findIndex(u => u.name === name)], price = +c?.markPx, prev = +c?.prevDayPx; if (!(price > 0 && prev > 0)) throw new Error('no price for ' + name); return { price, change: (price / prev - 1) * 100 }; };
  const coin = (name, sym, pts) => { const q = quote(main, sym); return { name, ...q, cap: caps.supply?.[sym] ? caps.supply[sym] * q.price : null, pts }; }, g = quote(xyz, 'xyz:GOLD');
  body = Buffer.from(JSON.stringify({ at: Date.now(), oil: { ...quote(xyz, 'xyz:BRENTOIL'), pts: oil }, rows: [{ name: 'Gold', ...g, cap: g.price * GOLD_OZ, est: true, pts: gold }, coin('Bitcoin', 'BTC', btc), coin('Ethereum', 'ETH', eth), coin('Solana', 'SOL', sol)], total: caps.total, btcShare: caps.btc, tiles: [['Silver', quote(xyz, 'xyz:SILVER')], ['S&P 500', quote(xyz, 'xyz:SP500')], ['US crude', quote(xyz, 'xyz:CL')]] }));
}
module.exports = async function market() {
  if (Date.now() - tried > (body ? TTL : 15e3)) busy ??= pull().catch(e => console.error('market:', e.message)).finally(() => { busy = null; });
  if (!body && busy) await busy;
  return body;
};
