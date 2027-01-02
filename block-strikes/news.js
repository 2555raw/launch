'use strict';
/* The news wire: public RSS feeds, filtered to armed conflict, newest first. Headline, photo and link only; the story stays with its outlet. */
const FEEDS = [
  ['BBC', 'https://feeds.bbci.co.uk/news/world/rss.xml'], ['New York Times', 'https://rss.nytimes.com/services/xml/rss/nyt/MiddleEast.xml'], ['New York Times', 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml'],
  ['Al Jazeera', 'https://www.aljazeera.com/xml/rss/all.xml'], ['The Guardian', 'https://www.theguardian.com/world/rss'], ['France 24', 'https://www.france24.com/en/rss'], ['Jerusalem Post', 'https://www.jpost.com/rss/rssfeedsfrontpage.aspx'],
  ['Sky News', 'https://feeds.skynews.com/feeds/rss/world.xml'], ['CBS News', 'https://www.cbsnews.com/latest/rss/world'], ['ABC News', 'https://abcnews.go.com/abcnews/internationalheadlines'], ['DW', 'https://rss.dw.com/rdf/rss-en-world']
];
const TTL = 60e3, DAY = 864e5, ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…' };
const decode = s => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => { if (e[0] !== '#') return ENT[e] ?? m; const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; });
const clean = s => decode(decode(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const tag = (x, t) => x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`, 'i'))?.[1] ?? '';
const https = u => { try { const x = new URL(u); if (x.protocol === 'http:') x.protocol = 'https:'; return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };
// Words that mean fighting on their own, and places that only count next to a word about force.
const FIGHT = /\b(air ?strikes?|missiles?|cease-?fire|truce|shelling|artillery|bomb(s|ed|ing|ings|ardment)?|militants?|insurgents?|rebels?|war|warplanes?|troops|drones?|hamas|hezbollah|houthis?|idf|irgc|prisoner swap|front ?line|paramilitary)\b/i;
const PLACE = /\b(iran|iranian|tehran|mashhad|israel|israeli|gaza|palestinian|west bank|lebanon|beirut|ukraine|ukrainian|kyiv|russia|russian|yemen|sudan|congo|cuba|syria|iraq|khamenei|hormuz|taiwan|mali|somalia|nigeria)\w*/i;
const FORCE = /\b(strikes?|struck|attack(s|ed)?|explosions?|blasts?|kill(s|ed|ing)?|military|army|navy|forces|sirens?|assassinat\w+|retaliat\w+|invasion|invade\w*|offensive|nuclear|evacuat\w+|hostages?|sanctions|soldiers?|airspace)\b/i;
const NOT = /\b(world war|cold war|trade war|star wars|price war|football|soccer|cricket|film|movie|box office|recipe|quiz|podcast|crossword)\b/i;
const relevant = t => !NOT.test(t) && (FIGHT.test(t) || (PLACE.test(t) && FORCE.test(t)));
function photo(x) {
  const all = [...x.matchAll(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*>/gi)].map(m => ({ u: m[0].match(/\burl=["']([^"']+)/i)?.[1], w: +(m[0].match(/\bwidth=["'](\d+)/i)?.[1] || 0), bad: /type=["'](video|audio)|medium=["']video/i.test(m[0]) })).filter(p => p.u && !p.bad).sort((a, b) => a.w - b.w);
  const u = (all.find(p => p.w >= 440) || all.at(-1))?.u || tag(x, 'image').trim() || decode(tag(x, 'description')).match(/<img[^>]+src=["']([^"']+)/i)?.[1] || '';
  if (/\/60x60\//.test(u)) return '';   // Too small to show.
  return https(decode(u)).replace(/(ichef\.bbci\.co\.uk\/ace\/standard\/)240\//, '$1480/').replace(/(images\.jpost\.com\/.*?)h_\d+,w_\d+/, '$1h_320,w_480').replace(/(s\.france24\.com\/.*?)w:1024/, '$1w:640');
}
function parse(source, xml) {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map(([x]) => ({ source, title: clean(tag(x, 'title')), url: https(clean(tag(x, 'link'))), t: Date.parse(clean(tag(x, 'pubDate') || tag(x, 'dc:date'))), img: photo(x) })).filter(i => i.title && i.url && i.t);
}
// Some feeds carry no usable photo. These outlets serve their article pages to us, so read the share photo (og:image) there, once per story.
const PAGES = /^https:\/\/www\.(cbsnews|aljazeera)\.com\//, shots = new Map();
async function shot(i) {
  const url = i.url.split('?')[0], hit = shots.get(url); if (hit && (hit.img || Date.now() - hit.at < 10 * 60e3)) return hit.img;
  let img = '';
  try {
    const r = await fetch(url, { headers: { 'user-agent': 'LiveStrikeNewsMap/1.0' }, signal: AbortSignal.timeout(8000) }), m = r.ok && (await r.text()).match(/<meta[^>]+og:image["'][^>]*>/i);
    img = https(decode(m?.[0].match(/content=["']([^"']+)/i)?.[1] || '')).replace(/(aljazeera\.com\/.*)\?.*/, '$1?resize=770%2C513');
  } catch (e) { console.error('photo', url, e.message); }
  if (shots.size > 400) shots.delete(shots.keys().next().value);
  shots.set(url, { img, at: Date.now() }); return img;
}
const store = FEEDS.map(() => []); let body = null, at = 0, tried = 0, busy = null;
async function pull() {
  tried = Date.now();
  const ok = await Promise.all(FEEDS.map(async ([name, url], i) => {
    try { const r = await fetch(url, { headers: { 'user-agent': 'LiveStrikeNewsMap/1.0' }, signal: AbortSignal.timeout(7000) }); if (!r.ok) throw new Error(r.status); const l = parse(name, await r.text()); if (!l.length) throw new Error('empty'); store[i] = l; return 1; } catch (e) { console.error('feed', name, e.message); return 0; }
  }));
  const n = ok.reduce((a, b) => a + b, 0); if (!n) return;
  const now = Date.now(), seen = new Set(), per = {}, all = store.flat().filter(i => i.t > now - DAY && i.t < now + 6e5 && relevant(i.title)).sort((a, b) => b.t - a.t).filter(i => { const k = i.title.toLowerCase().replace(/\W/g, '').slice(0, 60), u = i.url.split('?')[0]; if (seen.has(k) || seen.has(u)) return false;  seen.add(k).add(u); return true; }).map(i => ({ ...i, t: Math.min(i.t, now) }));
  await Promise.all(all.filter(i => !i.img && PAGES.test(i.url)).slice(0, 12).map(async i => { i.img = await shot(i); }));
  // Every story on the wire has its own photo, and no outlet takes over.
  const items = all.filter(i => i.img && (per[i.source] = (per[i.source] || 0) + 1) <= 12).slice(0, 40);
  at = now; body = Buffer.from(JSON.stringify({ at, feeds: n, items, map: all.filter(i => i.t > now - 6 * 36e5).slice(0, 80).map(({ source, title, url, t }) => ({ source, title, url, t })) }));
}
setInterval(() => { if (Date.now() - asked < 10 * 60e3) busy ??= pull().catch(e => console.error('news:', e.message)).finally(() => { busy = null; }); }, TTL).unref();   // Stays fresh while anyone is watching.
let asked = Date.now();
module.exports = async function news() {
  asked = Date.now();
  if (Date.now() - tried > (body ? TTL : 15e3)) busy ??= pull().finally(() => { busy = null; });
  if (!body && busy) await busy;   // Otherwise answer at once with what we have while it refreshes.
  return body;
};
