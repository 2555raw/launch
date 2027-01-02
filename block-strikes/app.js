'use strict';
/* ---------- EDIT THESE WHEN THE COIN IS LIVE ---------- */
const CONFIG = {
  contract: '',   // Solana contract address
  x: '',          // https://x.com/...
  pump: '',       // leave empty to build it from the contract
  chart: ''       // leave empty to build it from the contract
};

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const safeUrl = u => { try { const x = new URL(u, 'https://en.wikipedia.org'); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SNAP = 'Jan 2, 2027';   // date of the hand-written stickers below

/* ---------- SNAPSHOT: hand-checked against the linked reports ---------- */
const S = {
  aje: ['Axios', 'https://www.axios.com/2027/01/01/us-strikes-iran-major-combat'],
  abc: ['ABC News (AU)', 'https://www.abc.net.au/news/2027-01-02/explosions-heard-iran-tehran-mashhad-donald-trump-us/107551110'],
  toi: ['Times of Israel', 'https://timesofisrael.com/liveblog-january-2-2027'],
  toi1: ['Times of Israel', 'https://timesofisrael.com/liveblog-january-1-2027'],
  nbc: ['NBC News', 'https://nbcnews.com/world/middle-east/live-blog/live-updates-iran-trump-us-israel-launch-attack-mojtaba-khamenei-rcna617414'],
  gaza: ['The New Arab', 'https://www.newarab.com/news/israel-kills-20-gaza-iran-host-six-way-talks-avert-war'],
  ua: ['RTÉ', 'https://www.rte.ie/news/2027/0101/1604451-ukraine-russia/'],
  wtop: ['WTOP', 'https://wtop.com/world/2027/01/russia-and-ukraine-enter-2-day-new-year-ceasefire-set-to-swap-more-prisoners/'],
  cw: ['CrisisWatch', 'https://www.crisisgroup.org/crisiswatch'],
  f24: ['France 24', 'https://www.france24.com/en/africa/']
};
const EVENTS = [
  { k: 'strike', f: 'iran', lat: 35.69, lon: 51.39, n: 'Tehran', t: 'Explosions in Tehran', d: 'Blasts reported in the capital as the US and Israel launched joint strikes on Iran.', s: [S.aje, S.abc] },
  { k: 'strike', f: 'iran', lat: 35.84, lon: 50.94, n: 'Karaj', t: 'Explosions in Karaj', d: 'Blasts reported west of Tehran during the US-Israeli strikes.', s: [S.toi1] },
  { k: 'strike', f: 'iran', lat: 34.64, lon: 50.88, n: 'Qom', t: 'Explosions in Qom', d: 'Multiple explosions heard in the city, according to early reports.', s: [S.toi1] },
  { k: 'strike', f: 'iran', lat: 32.65, lon: 51.67, n: 'Isfahan', t: 'Strikes reported in Isfahan', d: 'Iranian state media listed Isfahan among the cities hit.', s: [S.abc] },
  { k: 'strike', f: 'iran', lat: 36.3, lon: 59.6, n: 'Mashhad', t: 'Explosions in Mashhad', d: 'Blasts reported in Iran\'s north-east.', s: [S.abc] },
  { k: 'missile', f: 'iran', lat: 32.08, lon: 34.78, n: 'Tel Aviv', t: 'Iran fires missiles at Israel', d: 'Around 30 ballistic missiles launched at Israel, by Israeli military count. Explosions were heard in Tel Aviv.', s: [S.toi] },
  { k: 'sea', f: 'iran', lat: 26.57, lon: 56.5, n: 'Strait of Hormuz', t: 'Tankers reported hit by mines', d: 'Iran\'s navy says four oil tankers exploded after hitting mines around the strait. This is one side\'s claim.', s: [S.nbc] },
  { k: 'strike', f: 'gaza', lat: 31.42, lon: 34.36, n: 'Gaza', t: 'Deadly New Year\'s Day in Gaza', d: 'At least 20 Palestinians were reported killed by Israeli strikes and gunfire.', s: [S.gaza] },
  { k: 'peace', f: 'ukraine', lat: 48.3, lon: 37.6, n: 'Eastern Ukraine', t: 'New Year truce, violations claimed', d: 'A 48-hour truce began January 1, due to end at midnight Moscow time on January 2. Both sides accuse the other of breaking it. 700 prisoners were exchanged.', s: [S.ua, S.wtop] },
  { k: 'drone', f: 'sudan', lat: 13.6, lon: 25.4, n: 'Sudan', t: 'Drone warfare rising', d: 'UN agencies protested a sharp increase in drone attacks and the toll on civilians.', s: [S.cw] },
  { k: 'peace', f: 'congo', lat: -1.68, lon: 29.0, n: 'Eastern DR Congo', t: 'Month-long ceasefire agreed', d: 'The government and a rebel alliance agreed to a month-long humanitarian truce, France 24 reported.', s: [S.f24] }
];
// Illustrative paths: the start points are not reported launch sites.
const TRACKS = [
  ...[[35.69, 51.39], [32.65, 51.67], [34.64, 50.88]].map(to => ({ a: [31.3, 34.9], b: to, c: '#4da3ff' })),
  ...[[36.3, 59.6], [32.65, 51.67]].map(to => ({ a: [23.5, 61.5], b: to, c: '#4da3ff' })),
  ...[[34.3, 47.1], [33.5, 48.4], [32.6, 47.9]].map(from => ({ a: from, b: [32.08, 34.78], c: '#ff3b3b' }))
];
const KINDS = {
  strike: ['💥', '#e3121b', 'STRIKE'], missile: ['🚀', '#ff7a00', 'MISSILES'], sea: ['⚓', '#1d6fe0', 'AT SEA'],
  drone: ['🛸', '#7b3ff2', 'DRONES'], peace: ['🕊️', '#1f9d4d', 'CEASEFIRE'], news: ['📰', '#1b2152', 'LIVE REPORT']
};
const FRONTS = [
  { id: 'iran', name: 'US · Israel vs Iran', st: 'hot', label: 'ESCALATING', v: [30.5, 44, 5.6], d: 'Joint strikes on several Iranian cities. Iran answers with missiles at Israel.', re: /\biran|tehran|isfahan|hormuz|israel(?!i settle)/i },
  { id: 'ukraine', name: 'Russia vs Ukraine', st: 'calm', label: 'SHAKY TRUCE', v: [49, 34, 14], d: 'A short New Year truce, a big prisoner swap and a long list of claimed violations.', re: /ukrain|russia|kyiv|crimea|donetsk/i },
  { id: 'gaza', name: 'Gaza', st: 'hot', label: 'ACTIVE', v: [31.6, 34.8, 50], d: 'Deadly strikes continue despite the ceasefire signed in October 2025.', re: /gaza|palestin|hamas|west bank/i },
  { id: 'sudan', name: 'Sudan', st: 'active', label: 'ACTIVE', v: [14.5, 29, 13], d: 'Drone attacks are climbing and civilians are paying for it.', re: /sudan|darfur|khartoum|rapid support/i },
  { id: 'congo', name: 'DR Congo', st: 'calm', label: 'CEASEFIRE', v: [-2, 27, 13], d: 'A month-long truce was agreed so aid can reach the east.', re: /congo|\bm23\b|goma|kinshasa|kivu/i },
  { id: 'other', name: 'Rest of the world', st: 'active', label: 'WATCHING', v: [15, 20, 0], d: 'Everything else on the wire, from the Sahel to Myanmar.', re: null }
];
const frontOf = t => (['gaza', 'ukraine', 'sudan', 'congo', 'iran'].find(id => FRONTS.find(f => f.id === id).re.test(t))) || 'other';
const PLACES = [
  ['tehran', 35.69, 51.39], ['isfahan', 32.65, 51.67], ['tel aviv', 32.08, 34.78], ['jerusalem', 31.78, 35.2], ['gaza', 31.45, 34.4], ['west bank', 32, 35.3],
  ['kyiv', 50.45, 30.5], ['kharkiv', 50, 36.2], ['odesa', 46.5, 30.7], ['donetsk', 48, 37.8], ['zaporizhzhia', 47.8, 35.2], ['crimea', 45.3, 34.4], ['moscow', 55.75, 37.6], ['belgorod', 50.6, 36.6],
  ['khartoum', 15.5, 32.5], ['darfur', 13.5, 24.5], ['goma', -1.68, 29.2], ['kivu', -3, 28.5], ['south sudan', 7.5, 30],
  ['ukrain', 49, 32], ['iran', 32.5, 54], ['israel', 31.4, 34.9], ['lebanon', 33.9, 35.8], ['syria', 35, 38.5], ['iraq', 33, 43.7], ['yemen', 15.5, 47], ['jordan', 31, 36.5], ['kuwait', 29.3, 47.7], ['qatar', 25.3, 51.2], ['bahrain', 26, 50.5], ['saudi', 24, 45],
  ['emirates', 24, 54], ['afghan', 34, 66], ['pakistan', 30, 69], ['india', 22, 79], ['myanmar', 21, 96], ['thailand', 15, 101], ['cambodia', 12.5, 105], ['philippines', 12, 123],
  ['sudan', 15, 30], ['congo', -3, 24], ['somalia', 5, 46], ['ethiopia', 9, 39.5], ['nigeria', 9.5, 8], ['niger', 17, 9], ['mali', 17, -3], ['burkina', 12.3, -1.7], ['cameroon', 6, 12.5], ['mozambique', -13, 39],
  ['haiti', 18.9, -72.5], ['colombia', 4, -73], ['venezuela', 7.5, -66], ['mexico', 23, -102], ['russia', 56, 44]
];

/* ---------- LINKS ---------- */
const pump = CONFIG.pump || (CONFIG.contract && 'https://pump.fun/coin/' + CONFIG.contract);
const chart = CONFIG.chart || (CONFIG.contract && 'https://dexscreener.com/solana/' + CONFIG.contract);
const link = (ids, url) => ids.forEach(id => {
  const a = $(id);
  if (url) { a.href = url; return; }
  if (!a.classList.contains('btn')) { a.hidden = true; return; }
  a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); a.append(el('small', '', 'SOON'));
});
link(['btnPump', 'footPump'], pump); link(['btnX', 'navX', 'footX'], CONFIG.x); link(['btnChart', 'footChart'], chart);
if (CONFIG.contract) $('caText').textContent = CONFIG.contract; else $('caCopy').disabled = true;
$('caCopy').onclick = async () => {
  try { await navigator.clipboard.writeText(CONFIG.contract); $('caCopy').textContent = 'COPIED'; }
  catch { getSelection().selectAllChildren($('caText')); $('caCopy').textContent = 'SELECTED'; }
  setTimeout(() => $('caCopy').textContent = 'COPY', 1500);
};

/* ---------- MAP ---------- */
const MW = 1440, MH = 720, cv = $('warmap'), cx = cv.getContext('2d'), wrap = $('mapWrap');
const base = document.createElement('canvas'); base.width = MW; base.height = MH;
const coarse = document.createElement('canvas'); coarse.width = MW / 4; coarse.height = MH / 4;
let land = null, W = 0, H = 0, dpr = 1, wire = [], hits = [], visible = true, queued = false;
const cam = { x: 800, y: 300, z: 1 }; let fly = null;
const toMap = (lat, lon) => [(lon + 180) * 4, (90 - lat) * 4];
const toScr = (mx, my) => [(mx - cam.x) * cam.z + W / 2, (my - cam.y) * cam.z + H / 2];
const minZ = () => Math.max(W / MW, H / (MH * 0.86));
const MAXZ = 60;
function clampCam() {
  cam.z = Math.min(MAXZ, Math.max(minZ(), cam.z));
  const hw = W / 2 / cam.z, hh = H / 2 / cam.z;
  cam.x = Math.min(MW - hw, Math.max(hw, cam.x)); cam.y = Math.min(MH - hh, Math.max(hh, cam.y));
}
const box = (la, lo, a, b, c, d) => la > a && la < b && lo > c && lo < d;
const desert = (a, o) => [[15, 33, -19, 36], [13, 32, 34, 60], [26, 36, 50, 66], [-31, -19, 117, 143], [37, 46, 78, 112], [-28, -18, 13, 24]].some(b => box(a, o, ...b));
function paintBase(img) {
  const t = document.createElement('canvas'); t.width = MW; t.height = MH;
  const tx = t.getContext('2d', { willReadFrequently: true }); tx.drawImage(img, 0, 0);
  const px = tx.getImageData(0, 0, MW, MH).data; land = new Uint8Array(MW * MH);
  for (let i = 0; i < land.length; i++) land[i] = px[i * 4] > 127 ? 1 : 0;
  const bx = base.getContext('2d'), out = bx.createImageData(MW, MH), o = out.data;
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const i = y * MW + x, la = 90 - y / 4, lo = x / 4 - 180; let c;
    const wob = Math.sin(x * 0.19) * 1.3 + Math.sin(y * 0.23 + x * 0.07) * 1.5, la2 = la + wob, lo2 = lo + Math.sin(y * 0.17) * 1.6 + wob;
    const n = ((x * 73856093 ^ y * 19349663) >>> 0) % 13 - 6;
    if (land[i]) {
      if (la > 72 || la < -60 || (la > 60 && lo > -56 && lo < -18 && !box(la, lo, 62, 67, -25, -13))) c = [238, 244, 255];
      else if (desert(la2, lo2)) c = [240, 205, 125];
      else if (la < 12 && la > -14) c = [45, 158, 66];
      else c = la > 56 ? [122, 190, 120] : [83, 190, 76];
      c = [c[0] + n, c[1] + n, c[2] + n];
    } else {
      let near = 0;
      for (const [a, b] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) { const yy = y + b, xx = x + a; if (yy >= 0 && yy < MH && xx >= 0 && xx < MW && land[yy * MW + xx]) near = 1; }
      c = near ? [72, 176, 240] : [32, 128, 214];
    }
    o[i * 4] = c[0]; o[i * 4 + 1] = c[1]; o[i * 4 + 2] = c[2]; o[i * 4 + 3] = 255;
  }
  bx.putImageData(out, 0, 0);
  // Chunkier one-degree blocks for the far view.
  const q = coarse.getContext('2d'); q.imageSmoothingEnabled = false; q.drawImage(base, 0, 0, MW / 4, MH / 4);
}
function resize() {
  const r = wrap.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); clampCam(); kick();
}
const quad = (a, c, b, t) => [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];
function drawTrack(tr, i, now) {
  const a = toScr(...toMap(...tr.a)), b = toScr(...toMap(...tr.b)), dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (dist < 14) return;
  const c = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - dist * 0.32], t = calm ? 1 : ((now / 2800 + i * 0.29) % 1.35), e = Math.min(1, t);
  const sz = Math.max(3, Math.min(8, dist / 32)), steps = Math.max(8, Math.min(34, dist / 12 | 0));
  cx.fillStyle = tr.c;
  for (let s = 0; s <= steps; s++) { const p = s / steps; if (p > e) break; const q = quad(a, c, b, p); cx.globalAlpha = 0.35 + 0.5 * p / (e || 1); cx.fillRect(q[0] - sz / 4, q[1] - sz / 4, sz / 2, sz / 2); }
  cx.globalAlpha = 1;
  if (t < 1) { const q = quad(a, c, b, e); cx.fillStyle = '#fff'; cx.fillRect(q[0] - sz / 2 - 1, q[1] - sz / 2 - 1, sz + 2, sz + 2); cx.fillStyle = tr.c; cx.fillRect(q[0] - sz / 2, q[1] - sz / 2, sz, sz); }
  else if (!calm) { // block burst
    const p = (t - 1) / 0.35; cx.globalAlpha = 1 - p;
    for (let k = 0; k < 10; k++) { const an = k * 0.628, r = sz * 5 * p, s = sz * (1.5 - p); cx.fillStyle = k % 2 ? '#ffd23f' : '#ff5a1f'; cx.fillRect(b[0] + Math.cos(an) * r - s / 2, b[1] + Math.sin(an) * r - s / 2, s, s); }
    cx.globalAlpha = 1;
  }
}
function sticker(ev, now) {
  const [x, y] = toScr(...toMap(ev.lat, ev.lon)); if (x < -40 || y < -40 || x > W + 40 || y > H + 40) return;
  const [icon, col] = KINDS[ev.k], live = ev.k === 'news', r = (live ? 9 : 13) + Math.min(8, cam.z * 0.5);
  // Merge stickers that would sit on top of each other until you zoom in.
  const near = hits.find(h => Math.hypot(h.x - x, h.y - y) < (h.r + r) * 0.8);
  if (near) { near.evs.push(ev); return; }
  hits.push({ x, y, r, evs: [ev] });
  if (ev.k === 'strike' && !calm) { const p = (now / 1500 + ev.lon) % 1; cx.globalAlpha = (1 - p) * 0.7; cx.strokeStyle = '#ff2a2a'; cx.lineWidth = 3; const q = r * (1 + p * 1.4); cx.strokeRect(x - q, y - q, q * 2, q * 2); cx.globalAlpha = 1; }
  cx.fillStyle = 'rgba(0,0,0,.4)'; cx.fillRect(x - r - 2, y - r + 3, r * 2 + 4, r * 2 + 4);
  cx.fillStyle = '#fff'; cx.fillRect(x - r - 2, y - r - 2, r * 2 + 4, r * 2 + 4);
  cx.fillStyle = col; cx.fillRect(x - r, y - r, r * 2, r * 2);
  cx.fillStyle = 'rgba(255,255,255,.28)'; cx.fillRect(x - r, y - r, r * 2, 4);
  cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.font = `${r * 1.15}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; cx.fillText(icon, x, y + 1);
}
function mapLeader(l, i, now) {
  const [x, y] = toScr(...toMap(l.lat, l.lon)); if (x < -60 || x > W + 60 || y < -20 || y > H + 110 || cam.z < 2.6) return;
  const s = Math.min(6, 1.7 + cam.z * 0.24), bob = calm ? 0 : Math.sin(now / 320 + i * 2) * 0.35;
  drawLeader(cx, l, x, y, s, bob);
  // One of them talks at a time.
  if (cam.z < 4.5 || Math.floor(now / 5000) % 3 !== i) return;
  const text = l.lines[Math.floor(now / 15000) % l.lines.length]; cx.font = '600 12px Inter,sans-serif'; cx.textAlign = 'left'; cx.textBaseline = 'top';
  const rows = []; let row = ''; for (const w of text.split(' ')) { if (cx.measureText(row + w).width > 165) { rows.push(row.trim()); row = ''; } row += w + ' '; } rows.push(row.trim());
  const bw = 185, bh = rows.length * 16 + 32, bx = Math.max(6, Math.min(W - bw - 6, x - bw / 2)), by = Math.max(6, y - 20 * s - bh - 8);
  cx.fillStyle = 'rgba(0,0,0,.35)'; cx.fillRect(bx, by + 4, bw, bh); cx.fillStyle = '#fff'; cx.fillRect(bx, by, bw, bh); cx.fillRect(x - 5, by + bh, 10, 7);
  cx.fillStyle = l.color; cx.font = '12px "Lilita One",sans-serif'; cx.fillText(l.name + ' · PARODY', bx + 10, by + 8);
  cx.fillStyle = '#0b0f2a'; cx.font = '600 12px Inter,sans-serif'; rows.forEach((r, n) => cx.fillText(r, bx + 10, by + 25 + n * 16));
}
function draw(now) {
  queued = false; if (!land) return;
  if (fly) {
    const p = Math.min(1, (now - fly.t0) / 900), e = 1 - (1 - p) ** 3;
    cam.x = fly.a.x + (fly.b.x - fly.a.x) * e; cam.y = fly.a.y + (fly.b.y - fly.a.y) * e; cam.z = fly.a.z * (fly.b.z / fly.a.z) ** e;
    clampCam(); if (p === 1) fly = null;
  }
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.imageSmoothingEnabled = false;
  const far = cam.z < 3.2, src = far ? coarse : base, k = far ? 4 : 1, [ox, oy] = toScr(0, 0);
  cx.fillStyle = '#2080d6'; cx.fillRect(0, 0, W, H);
  cx.drawImage(src, ox, oy, MW * cam.z, MH * cam.z);
  // Bevel and stud on every land block.
  const cell = k * cam.z;
  if (cell >= 5) {
    const x0 = Math.max(0, (-ox / cell) | 0), y0 = Math.max(0, (-oy / cell) | 0), x1 = Math.min(MW / k - 1, ((W - ox) / cell) | 0), y1 = Math.min(MH / k - 1, ((H - oy) / cell) | 0), e = Math.max(1, cell * 0.14);
    const on = (x, y) => land[(y * k + (k >> 1)) * MW + x * k + (k >> 1)];
    for (const pass of [0, 1, 2]) {
      cx.fillStyle = ['rgba(0,0,0,.2)', 'rgba(255,255,255,.28)', 'rgba(255,255,255,.2)'][pass]; if (pass === 2 && cell < 12) break;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (!on(x, y)) continue; const sx = ox + x * cell, sy = oy + y * cell;
        if (pass === 0) { cx.fillRect(sx, sy + cell - e, cell, e); cx.fillRect(sx + cell - e, sy, e, cell); }
        else if (pass === 1) cx.fillRect(sx, sy, cell, e);
        else cx.fillRect(sx + cell * 0.32, sy + cell * 0.32, cell * 0.36, cell * 0.36);
      }
    }
  }
  TRACKS.forEach((t, i) => drawTrack(t, i, now));
  hits = []; EVENTS.forEach(e => sticker(e, now)); wire.forEach(e => e.lat != null && sticker(e, now));
  LEADERS.forEach((l, i) => mapLeader(l, i, now));
  cx.textAlign = 'center'; cx.textBaseline = 'middle';
  for (const h of hits) {
    const ev = h.evs[0];
    if (h.evs.length > 1) { cx.fillStyle = '#ffd23f'; cx.fillRect(h.x + h.r - 6, h.y - h.r - 8, 18, 16); cx.fillStyle = '#0b0f2a'; cx.font = '13px "Lilita One",sans-serif'; cx.fillText(h.evs.length, h.x + h.r + 3, h.y - h.r + 1); }
    if (cam.z > 6 && ev.n) { cx.font = '15px "Lilita One",sans-serif'; cx.lineWidth = 4; cx.lineJoin = 'round'; cx.strokeStyle = '#0b0f2a'; cx.strokeText(ev.n, h.x, h.y + h.r + 14); cx.fillStyle = '#fff'; cx.fillText(ev.n, h.x, h.y + h.r + 14); }
  }
  if (fly || (visible && !calm)) kick();
}
function kick() { if (!queued) { queued = true; requestAnimationFrame(draw); } }
new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }).observe(wrap);

function zoomAt(f, x = W / 2, y = H / 2) {
  fly = null; const mx = cam.x + (x - W / 2) / cam.z, my = cam.y + (y - H / 2) / cam.z;
  cam.z = Math.min(MAXZ, Math.max(minZ(), cam.z * f)); cam.x = mx - (x - W / 2) / cam.z; cam.y = my - (y - H / 2) / cam.z; clampCam(); closePop(); tip(1); kick();
}
function flyTo(lat, lon, z) { const [x, y] = toMap(lat, lon); fly = { a: { ...cam }, b: { x, y, z: Math.max(minZ(), z * Math.min(1, W / 800)) }, t0: performance.now() }; closePop(); kick(); }
const focus = id => { const f = FRONTS.find(x => x.id === id); flyTo(...(id === 'africa' ? [7, 27, 7] : f ? f.v : [15, 20, 0])); };

const ptrs = new Map(); let moved = 0, pinch = 0;
const local = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(-Math.max(-120, Math.min(120, e.deltaMode ? e.deltaY * 30 : e.deltaY)) * 0.0022), ...local(e)); }, { passive: false });
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); if (!ptrs.size) moved = 0; ptrs.set(e.pointerId, local(e)); pinch = 0; fly = null; cv.classList.add('dragging'); });
cv.addEventListener('pointermove', e => {
  const p = local(e), old = ptrs.get(e.pointerId);
  if (!old) { cv.style.cursor = hits.some(h => Math.hypot(h.x - p[0], h.y - p[1]) < h.r + 6) ? 'pointer' : ''; return; }
  ptrs.set(e.pointerId, p); moved += Math.hypot(p[0] - old[0], p[1] - old[1]);
  if (ptrs.size === 2) { moved = 99; const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; }
  else if (moved > 5) { cam.x -= (p[0] - old[0]) / cam.z; cam.y -= (p[1] - old[1]) / cam.z; clampCam(); closePop(); tip(2); kick(); }
});
const up = e => {
  const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId); pinch = 0; if (!ptrs.size) cv.classList.remove('dragging');
  if (e.type !== 'pointerup' || !p || moved > 5) return;
  const h = hits.find(h => Math.hypot(h.x - p[0], h.y - p[1]) < h.r + 8);
  if (!h) return closePop();
  if (h.evs.length > 1 && cam.z < 20) return flyTo(h.evs[0].lat, h.evs[0].lon, Math.min(24, cam.z * 2.6));
  tip(3); openPop(h);
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

function sources(node, list) { for (const [name, url] of list) { const u = safeUrl(url); if (!u) continue; const a = el('a', '', name); a.href = u; a.target = '_blank'; a.rel = 'noopener'; node.append(a, ' '); } }
function openPop(h) {
  const ev = h.evs[0], k = KINDS[ev.k], p = $('popup');
  $('popTag').textContent = k[2]; $('popTag').style.background = k[1]; $('popTitle').textContent = ev.t; $('popText').textContent = ev.d || '';
  $('popMeta').textContent = (ev.date || SNAP) + ' · '; sources($('popMeta'), ev.s || []);
  p.hidden = false; p.style.left = Math.max(10, Math.min(W - p.offsetWidth - 60, h.x + h.r + 10)) + 'px'; p.style.top = Math.max(10, Math.min(H - p.offsetHeight - 10, h.y - 30)) + 'px';
}
function closePop() { $('popup').hidden = true; }
$('popX').onclick = closePop;
$('zoomIn').onclick = () => zoomAt(1.6); $('zoomOut').onclick = () => zoomAt(1 / 1.6);
const setFull = on => { wrap.classList.toggle('full', on); document.body.style.overflow = on ? 'hidden' : ''; resize(); };
$('fullBtn').onclick = () => setFull(!wrap.classList.contains('full'));
addEventListener('keydown', e => { if (e.key === 'Escape') { closePop(); setFull(false); } });
document.querySelectorAll('[data-focus]').forEach(b => b.onclick = () => focus(b.dataset.focus));
const TIPS = ['Scroll or pinch to zoom', 'Drag to move the map', 'Tap a sticker to read it']; let step = 0;
function tip(done) { if (done !== step + 1) return; step = done; if (step > 2) return $('mapTip').classList.add('hide'); $('mapTip').firstElementChild.textContent = `${step + 1}/3`; $('tipText').textContent = TIPS[step]; }
$('tipSkip').onclick = () => $('mapTip').classList.add('hide');
new ResizeObserver(resize).observe(wrap);
const img = new Image(); img.onload = () => { paintBase(img); resize(); focus('iran'); }; img.src = 'land.png';

/* ---------- WIRE ---------- */
let items = [], filter = 'all';
const snapshot = EVENTS.map(e => ({ text: `${e.t}. ${e.d}`, head: e.t, front: e.f, date: SNAP, s: e.s, lat: e.lat, lon: e.lon }));
function parseDay(html, date) {
  const doc = new DOMParser().parseFromString(html, 'text/html'), out = [];
  const head = [...doc.querySelectorAll('p,b,h2,h3,h4,dt,[role=heading]')].find(n => /^armed conflicts? and attacks?$/i.test(n.textContent.trim()));
  if (!head) return out;
  let ul = (head.closest('p') || head).nextElementSibling; while (ul && ul.tagName !== 'UL') ul = ul.nextElementSibling;
  if (!ul) return out;
  for (const li of ul.querySelectorAll('li')) {
    if (li.querySelector('ul')) continue;
    const c = li.cloneNode(true), s = [...c.querySelectorAll('a.external')].map(a => [a.textContent.replace(/[()]/g, '').trim() || 'Source', a.getAttribute('href')]);
    c.querySelectorAll('a.external,sup,style').forEach(n => n.remove());
    const text = c.textContent.replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').trim(); if (text.length < 25) continue;
    const topic = li.parentElement.closest('li')?.querySelector('a')?.textContent || '', low = text.toLowerCase();
    const pl = PLACES.find(p => low.includes(p[0])) || PLACES.find(p => topic.toLowerCase().includes(p[0]));
    out.push({ text, head: text.length > 95 ? text.slice(0, 92).replace(/\s\S*$/, '') + '…' : text, front: frontOf(topic + ' ' + text), date, s, lat: pl?.[1], lon: pl?.[2] });
  }
  return out;
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
async function loadWire() {
  const days = [0, 1, 2, 3].map(n => new Date(Date.now() - n * 864e5));
  const res = await Promise.allSettled(days.map(async d => {
    const page = `Portal:Current_events/${d.getUTCFullYear()}_${MONTHS[d.getUTCMonth()]}_${d.getUTCDate()}`;
    const r = await fetch('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'parse', page, prop: 'text', format: 'json', formatversion: '2', origin: '*' }), { signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json(); return j.parse ? parseDay(j.parse.text, `${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()}, ${d.getUTCFullYear()}`) : [];
  }));
  const live = res.flatMap(r => r.status === 'fulfilled' ? r.value : []);
  if (live.length) {
    items = live; const seen = {};
    wire = live.filter(i => i.lat != null).map(i => { const k = i.lat + ',' + i.lon, n = seen[k] = (seen[k] || 0) + 1; return { k: 'news', lat: i.lat - 0.35 * n, lon: i.lon + 0.45 * n, t: i.head, d: i.text === i.head ? '' : i.text, date: i.date, s: i.s }; });
    $('wireStatus').textContent = `${live.length} live reports, checked ${new Date().toUTCString().slice(17, 22)} UTC. Refreshes every 10 minutes.`;
  } else if (!items.length || items === snapshot) {
    items = snapshot; $('wireStatus').textContent = `The live wire is not answering. Showing our saved reports from ${SNAP}.`;
  }
  const on = items !== snapshot; document.querySelectorAll('[data-live]').forEach(n => n.textContent = on ? n.dataset.live : 'SNAPSHOT');
  $('hudReports').textContent = wire.length ? live.length || items.length : '—';
  renderAll(); kick();
}
function renderWire() {
  const list = $('wireList'); list.replaceChildren();
  const show = items.filter(i => filter === 'all' || i.front === filter);
  if (!show.length) list.append(el('li', '', 'No reports for this front right now.'));
  for (const i of show) {
    const li = el('li'), m = el('div', 'w-meta'); m.append(el('span', 'w-front', FRONTS.find(f => f.id === i.front).name), el('span', '', i.date));
    if (i.lat != null) { const b = el('button', 'w-map', 'Show on map'); b.onclick = () => { $('map').scrollIntoView(); flyTo(i.lat, i.lon, 20); }; m.append(b); }
    const s = el('div', 'w-src'); sources(s, i.s); li.append(m, el('p', 'w-text', i.text), s); list.append(li);
  }
}
function renderAll() {
  const fb = $('filters'); fb.replaceChildren();
  for (const [id, n] of [['all', 'All'], ...FRONTS.map(f => [f.id, f.name])]) { const b = el('button', id === filter ? 'on' : '', n); b.setAttribute('aria-pressed', id === filter); b.onclick = () => { filter = id; renderAll(); }; fb.append(b); }
  renderWire();
  const count = id => items.filter(i => i.front === id).length, max = Math.max(1, ...FRONTS.map(f => count(f.id))), g = $('frontGrid'); g.replaceChildren();
  for (const f of FRONTS) {
    const c = el('button', 'front'), top = el('div', 'f-top'), hp = el('div', 'hp'), bar = el('i'); bar.style.width = count(f.id) / max * 100 + '%'; hp.append(bar);
    top.append(el('h3', '', f.name), el('span', 'status ' + f.st, f.label));
    c.append(top, el('p', '', f.d), hp, el('small', '', `${count(f.id)} report${count(f.id) === 1 ? '' : 's'} on the wire · status as of ${SNAP}`));
    c.onclick = () => { $('map').scrollIntoView(); focus(f.id); }; g.append(c);
  }
  const t = $('tickerMove'); t.replaceChildren(); const heads = items.slice(0, 14);
  for (let r = 0; r < 2; r++) for (const i of heads) t.append(el('span', '', i.head));
  t.style.animationDuration = Math.max(40, heads.length * 9) + 's'; say();
}
let turn = 0;
function say() { if (!items.length) return; const i = items[turn++ % items.length]; $('bubbleText').textContent = i.head; $('liveHeadline').textContent = i.head; }
const countK = k => EVENTS.filter(e => e.k === k).length;
$('hudStrikes').textContent = countK('strike'); $('hudMissiles').textContent = TRACKS.length; $('hudPeace').textContent = countK('peace');
items = snapshot; renderAll(); loadWire(); setInterval(loadWire, 6e5); setInterval(say, 7000);
const clock = () => $('utcClock').textContent = new Date().toISOString().slice(11, 19) + ' UTC'; clock(); setInterval(clock, 1000);
async function price() { try { const r = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd', { signal: AbortSignal.timeout(8000) }), v = (await r.json()).solana.usd; $('solPrice').textContent = '$' + v.toFixed(2); } catch { /* keep the last price */ } }
price(); setInterval(price, 12e4);
