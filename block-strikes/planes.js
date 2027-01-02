'use strict';
/* Military aircraft in the air, from adsb.lol, an open network of volunteer receivers (data under ODbL), with the path each one flew in the last half hour. */
const API = 'https://api.adsb.lol/v2/mil', TTL = 20e3, KEEP = 30 * 60e3;
// Registered as military but not war aircraft: airliners, trainers, light planes and civil helicopters.
const NOT = /^(CRJ|DA\d|DV|C1[0-9]{2}$|C2[01]\d|P28|PA\d|SR2|G1\d\d|EC|S92|S76|A1[0-9]{2}$|B4\d\d|B06|BE[3-9]|PC12|PC21|PC7|TEX2|T38|GLID|R44|AS\d|H1[2-7]\d|A109|A119|B7[3478]|GL[0-9E]|GLF|DH8|C56X|F2TH|FA[5-8]|LJ)/;
const seen = new Map(); let body = null, tried = 0, busy = null, asked = 0;
async function pull() {
  tried = Date.now(); const r = await fetch(API, { headers: { 'user-agent': 'LiveStrikeNewsMap/1.0' }, signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(r.status); const now = Date.now();
  for (const a of (await r.json()).ac || []) {
    if (typeof a.lat !== 'number' || typeof a.lon !== 'number' || a.alt_baro === 'ground' || !(a.gs > 60) || NOT.test(a.t || '') || /^TGZ/.test(a.flight || '')) continue;
    const t = Math.round(now - (a.seen_pos || 0) * 1000), lat = +a.lat.toFixed(3), lon = +a.lon.toFixed(3), path = seen.get(a.hex)?.path || [];
    if (!path.length || t - path.at(-1)[2] > 45e3) path.push([lat, lon, t]);
    seen.set(a.hex, { id: a.hex, call: [a.flight, a.r, a.t].map(v => (v || '').trim()).find(v => /^[A-Z0-9-]+$/.test(v)) || '', type: a.t || '', reg: a.r || '', lat, lon, alt: typeof a.alt_baro === 'number' ? a.alt_baro : null, kn: Math.round(a.gs), dir: Math.round(a.track ?? a.true_heading ?? 0), t, path });
  }
  for (const [k, p] of seen) { p.path = p.path.filter(q => now - q[2] < KEEP); if (now - p.t > 150e3) seen.delete(k); }
  body = Buffer.from(JSON.stringify({ at: now, planes: [...seen.values()] }));
}
const run = () => busy ??= pull().catch(e => console.error('planes:', e.message)).finally(() => { busy = null; });
setInterval(() => { if (Date.now() - asked < 10 * 60e3) run(); }, TTL).unref();
module.exports = async () => { asked = Date.now(); if (Date.now() - tried > TTL * 1.5) run(); if (!body && busy) await busy; return body; };
