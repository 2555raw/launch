'use strict';
/* Aircraft from adsb.lol, an open network of volunteer receivers (data under ODbL). Military aircraft worldwide, plus all traffic around the war zones. */
const API = 'https://api.adsb.lol/v2/', KNOTS = 0.514444;
const ZONES = [[32.5, 36], [33, 46.5], [32.5, 55], [26, 52], [49, 33], [15.5, 43], [22.5, -80], [50, 23]];   // 250 nautical miles around each
const get = async p => { const r = await fetch(API + p, { headers: { 'user-agent': 'LiveStrikeNewsMap/1.0' }, signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(r.status); return (await r.json()).ac || []; };
const seen = new Map(); let next = 0, body = null, tried = 0, busy = null, asked = 0;
function add(list, now) {
  for (const a of list) {
    if (typeof a.lat !== 'number' || typeof a.lon !== 'number' || a.alt_baro === 'ground' || !(a.gs > 30)) continue;
    seen.set(a.hex, { id: a.hex, mil: !!(a.dbFlags & 1), call: (a.flight || a.r || '').trim(), type: a.t || '', reg: a.r || '', lat: +a.lat.toFixed(4), lon: +a.lon.toFixed(4), alt: typeof a.alt_baro === 'number' ? a.alt_baro : null, kn: Math.round(a.gs), dir: Math.round(a.track ?? a.true_heading ?? 0), t: Math.round(now - (a.seen_pos || 0) * 1000) });
  }
}
async function pull() {
  tried = Date.now(); let ok = 0; const jobs = ['mil', ...[0, 1, 2].map(i => ZONES[(next + i) % ZONES.length]).map(([a, b]) => `lat/${a}/lon/${b}/dist/250`)]; next = (next + 3) % ZONES.length;
  for (const j of jobs) { try { add(await get(j), Date.now()); ok++; } catch (e) { console.error('planes:', j, e.message); } await new Promise(r => setTimeout(r, 400)); }
  const now = Date.now(); for (const [k, p] of seen) if (now - p.t > (p.mil ? 120e3 : 150e3)) seen.delete(k);
  if (!ok) return; const all = [...seen.values()]; body = Buffer.from(JSON.stringify({ at: now, planes: [...all.filter(p => p.mil), ...all.filter(p => !p.mil).slice(0, 280)] }));
}
const run = () => busy ??= pull().catch(e => console.error('planes:', e.message)).finally(() => { busy = null; });
setInterval(() => { if (Date.now() - asked < 3 * 60e3) run(); }, 25e3).unref();   // Only while someone is watching.
module.exports = async () => { asked = Date.now(); if (Date.now() - tried > 40e3) run(); if (!body && busy) await busy; return body; };
