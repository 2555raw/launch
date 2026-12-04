/* SHAO 芍 — share cards. Each index, call and token gets a 1200×630 PNG that X, Telegram
 * and others show when its link is shared. Drawn as SVG, rendered with resvg.
 * Chinese needs a CJK font: Noto Sans SC is downloaded once into DATA_DIR/fonts. */
'use strict';
const fs = require('fs');
const path = require('path');

function create({ DATA_DIR }) {
  let Resvg = null;
  try { ({ Resvg } = require('@resvg/resvg-js')); } catch { /* cards fall back to og.png */ }
  const FONT_DIR = path.join(DATA_DIR, 'fonts');
  fs.mkdirSync(FONT_DIR, { recursive: true });
  let fonts = null, fontLoading = null;

  async function loadFonts() {
    const want = { 400: 'NotoSansSC-Regular.ttf', 700: 'NotoSansSC-Bold.ttf' };
    const have = () => Object.values(want).map(f => path.join(FONT_DIR, f)).filter(f => fs.existsSync(f));
    if (have().length === 2) return have();
    const css = await (await fetch('https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;700', { signal: AbortSignal.timeout(15000) })).text();
    for (const [w, file] of Object.entries(want)) {
      const m = new RegExp(`font-weight: ${w};[\\s\\S]*?src: url\\((https://[^)]+\\.ttf)\\)`).exec(css);
      if (!m) continue;
      const buf = Buffer.from(await (await fetch(m[1], { signal: AbortSignal.timeout(60000) })).arrayBuffer());
      fs.writeFileSync(path.join(FONT_DIR, file), buf);
    }
    return have();
  }
  async function fontFiles() {
    if (fonts) return fonts;
    fontLoading ||= loadFonts().then(f => (fonts = f)).catch(e => { console.error('og fonts', e.message); fontLoading = null; return []; });
    return fontLoading;
  }

  const x = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const UP = '#ff5a5f', DOWN = '#1fbf75';

  function sparkPath(vals, x0, y0, w, h) {
    if (!vals || vals.length < 2) return '';
    const min = Math.min(...vals), max = Math.max(...vals);
    const pts = vals.map((v, i) => [x0 + i / (vals.length - 1) * w, y0 + (1 - (v - min) / ((max - min) || 1)) * h]);
    return pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
  }

  /** card: { kicker, title, sub, big, change (number|null), changeLabel, rows: [[k, v]], spark: [numbers], img: {type, buf} } */
  const clip = (s, n) => [...String(s)].length > n ? [...String(s)].slice(0, n - 1).join('') + '…' : String(s);
  function svg(card) {
    card = { ...card, title: clip(card.title, card.img ? 18 : 22), sub: clip(card.sub, 40) };
    const up = (card.change ?? 0) >= 0, col = up ? UP : DOWN;
    const sp = sparkPath(card.spark, 640, 250, 500, 230);
    const img = card.img ? `<clipPath id="ci"><rect x="70" y="150" width="96" height="96" rx="14"/></clipPath><image href="data:${card.img.type};base64,${card.img.buf.toString('base64')}" x="70" y="150" width="96" height="96" clip-path="url(#ci)" preserveAspectRatio="xMidYMid slice"/>` : '';
    const tx = card.img ? 190 : 70;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="g" cx="0.85" cy="0.1" r="0.8"><stop offset="0" stop-color="#ff3d8b" stop-opacity=".55"/><stop offset=".5" stop-color="#e0173f" stop-opacity=".22"/><stop offset="1" stop-color="#1c1c1c" stop-opacity="0"/></radialGradient>
    <linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".28"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>
  </defs>
  <rect width="1200" height="630" fill="#1c1c1c"/><rect width="1200" height="630" fill="url(#g)"/>
  <linearGradient id="tri" x1="0" x2="1"><stop offset="0" stop-color="#e0173f"/><stop offset=".5" stop-color="#ff3d8b"/><stop offset="1" stop-color="#ff3d8b"/></linearGradient><rect x="0" y="0" width="1200" height="6" fill="url(#tri)"/>
  <text x="70" y="95" font-family="Noto Sans SC" font-size="30" font-weight="700" fill="#fff"><tspan fill="#aaa">[</tspan><tspan fill="#ff3d8b">芍</tspan><tspan fill="#aaa">]</tspan> SHAO</text>
  <text x="1130" y="95" text-anchor="end" font-family="Noto Sans SC" font-size="22" fill="#9a9a9a">${x(card.kicker)}</text>
  ${img}
  <text x="${tx}" y="200" font-family="Noto Sans SC" font-size="${card.title.length > 14 ? 44 : 56}" font-weight="700" fill="#fff">${x(card.title)}</text>
  <text x="${tx}" y="240" font-family="Noto Sans SC" font-size="24" fill="#9a9a9a">${x(card.sub)}</text>
  <text x="70" y="390" font-family="Noto Sans SC" font-size="92" fill="#fff">${x(card.big)}</text>
  ${card.change != null ? `<text x="70" y="450" font-family="Noto Sans SC" font-size="38" font-weight="700" fill="${col}">${card.change > 0 ? '+' : ''}${card.change.toFixed(2)}%<tspan dx="14" font-size="24" font-weight="400" fill="#9a9a9a">${x(card.changeLabel || '')}</tspan></text>` : ''}
  ${(card.rows || []).map(([k, v], i) => `<text x="${70 + i * 190}" y="545" font-family="Noto Sans SC" font-size="20" fill="#8a8a8a">${x(k)}</text><text x="${70 + i * 190}" y="578" font-family="Noto Sans SC" font-size="26" fill="#fff">${x(v)}</text>`).join('')}
  ${sp ? `<path d="${sp}L1140,480L640,480Z" fill="url(#f)"/><path d="${sp}" fill="none" stroke="${col}" stroke-width="4" stroke-linejoin="round"/>` : ''}
</svg>`;
  }

  const cache = new Map();
  async function png(key, card) {
    const hit = cache.get(key); if (hit && Date.now() - hit.at < 300e3) return hit.buf;
    if (!Resvg) return null;
    const fontFilesList = await fontFiles();
    const r = new Resvg(svg(card), { font: { fontFiles: fontFilesList, loadSystemFonts: false, defaultFontFamily: 'Noto Sans SC' }, fitTo: { mode: 'width', value: 1200 } });
    const buf = r.render().asPng();
    cache.set(key, { at: Date.now(), buf }); if (cache.size > 300) cache.delete(cache.keys().next().value);
    return buf;
  }

  /** HTML page a share link points to: carries the card for crawlers, sends people to the site. */
  function page({ title, desc, image, target, base }) {
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${x(title)}</title>
<meta name="description" content="${x(desc)}">
<meta property="og:type" content="website"><meta property="og:title" content="${x(title)}"><meta property="og:description" content="${x(desc)}">
<meta property="og:image" content="${base}${image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${x(title)}"><meta name="twitter:description" content="${x(desc)}"><meta name="twitter:image" content="${base}${image}">
<meta http-equiv="refresh" content="0;url=${x(target)}"><link rel="canonical" href="${base}${x(target)}"></head>
<body style="background:#1c1c1c;color:#fff;font-family:sans-serif"><a style="color:#ff3d8b" href="${x(target)}">${x(title)}</a></body></html>`;
  }

  return { png, page, warm: fontFiles };
}
module.exports = { create };
