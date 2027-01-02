'use strict';
/* Which news channels are live on YouTube right now. Videos play in YouTube's own player. */
const CHANNELS = [['AP', 'AssociatedPress', true], ['Reuters', 'Reuters', true], ['Sky News', 'SkyNews'], ['Al Jazeera', 'aljazeeraenglish'], ['DW', 'dwnews']];
const WAR = /iran|israel|jerusalem|tel aviv|tehran|gaza|ukrain|kyiv|lebanon|beirut|cuba|war|strike|missile|skyline/i, TTL = 5 * 60e3;
function* walk(o) { if (!o || typeof o !== 'object') return; if (o.videoRenderer) yield o.videoRenderer; if (o.lockupViewModel) yield o.lockupViewModel; for (const v of Object.values(o)) yield* walk(v); }
async function channel([name, handle, filter]) {
  const r = await fetch(`https://www.youtube.com/@${handle}/streams`, { headers: { 'user-agent': 'LiveStrikeNewsMap/1.0', 'accept-language': 'en', cookie: 'SOCS=CAI' }, signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error(r.status);
  const m = (await r.text()).match(/var ytInitialData = (\{.*?\});<\/script>/s); if (!m) throw new Error('no data'); const out = [];
  for (const v of walk(JSON.parse(m[1]))) { if (!/BADGE_STYLE_TYPE_LIVE|THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE|"style":"LIVE"/.test(JSON.stringify(v))) continue; const id = v.videoId || v.contentId, title = v.title?.runs?.[0]?.text || v.metadata?.lockupMetadataViewModel?.title?.content || ''; if (/^[\w-]{11}$/.test(id) && (!filter || WAR.test(title)) && !out.some(x => x.id === id)) out.push({ id, title: title.replace(/^\W*LIVE:?\s*/i, ''), source: name }); }
  return out.slice(0, filter ? 3 : 1);
}
const store = CHANNELS.map(() => []); let body = null, tried = 0, busy = null;
async function pull() { tried = Date.now(); let ok = 0; await Promise.all(CHANNELS.map(async (c, i) => { try { store[i] = await channel(c); ok++; } catch (e) { console.error('tv:', c[0], e.message); } })); if (ok) body = Buffer.from(JSON.stringify({ at: Date.now(), live: store.flat() })); }
module.exports = async () => { if (Date.now() - tried > (body ? TTL : 30e3)) busy ??= pull().catch(e => console.error('tv:', e.message)).finally(() => { busy = null; }); if (!body && busy) await busy; return body; };
