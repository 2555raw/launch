'use strict';
/* Block globe: a WebGL sphere whose surface is cut into lat/lon blocks, plus a 2D layer for markers. */
const MW = 1440, MH = 720, RAD = Math.PI / 180;
const stage = $('stage'), over = $('over'), cx = over.getContext('2d'), gl = $('globe').getContext('webgl', { antialias: false, alpha: false });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const view = { lat: 24, lon: 36, z: 1 }, show = { leaders: true, missiles: true };
let W = 0, H = 0, dpr = 1, fly = null, hits = [], borders = [], prog = null, queued = false, idle = 0, layer = { dots: [], stickers: [], tracks: [], sel: null, nukes: false }, onPick = () => {};
const R = () => Math.min(W, H) * 0.43 * view.z, LV = ['#4da3ff', '#ffd23f', '#ff8a1f', '#ff2e3a'];

const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;uniform vec2 res;uniform float R,cell,dpr;uniform vec2 c;uniform sampler2D map;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 q=gl_FragCoord.xy-res*.5;vec2 p=q/R;float r=length(p);
 vec3 bg=mix(vec3(.02,.03,.10),vec3(.05,.07,.20),gl_FragCoord.y/res.y);
 vec2 b=floor(gl_FragCoord.xy/(3.*dpr));if(h(b)>.9985)bg+=.25+.6*h(b+7.);
 float px=1.5/R;
 if(r>1.){vec2 s=(floor(q/(7.*dpr))+.5)*7.*dpr/R;float g=max(0.,1.-(length(s)-1.)*5.);gl_FragColor=vec4(bg+vec3(.16,.42,1.)*floor(g*g*6.)/6.*.75,1.);return;}
 float z=sqrt(1.-r*r),s0=sin(c.x),c0=cos(c.x);
 float la=asin(clamp(z*s0+p.y*c0,-1.,1.)),lo=c.y+atan(p.x,z*c0-p.y*s0);
 vec2 uv=vec2(mod(degrees(lo)+540.,360.),90.-degrees(la))/cell;vec2 f=fract(uv);vec2 k=(floor(uv)+.5)*cell/vec2(360.,180.);
 vec4 t=texture2D(map,k);vec3 col=t.rgb;
 float ppc=R*cell*0.01745/dpr,a=smoothstep(3.,7.,ppc);
 if(t.a>.5){float e=.13;col*=1.+a*(.28*step(f.y,e)+.14*step(f.x,e)*step(e,f.y)-.3*step(1.-e,f.y)-.2*step(1.-e,f.x)*step(f.y,1.-e));
  float d=length(f-.5);col*=1.+smoothstep(12.,18.,ppc)*(.16*step(d,.24)-.14*step(.24,d)*step(d,.3));}
 else col*=1.-a*.08*step(.92,max(f.x,f.y));
 col*=.42+.66*pow(z,.55);col+=vec3(.2,.45,1.)*pow(1.-z,4.)*.7;
 gl_FragColor=vec4(mix(col,bg+vec3(.16,.42,1.)*.75,smoothstep(1.-px*2.,1.,r)),1.);}`;
function initGL(img) {
  const t = document.createElement('canvas'); t.width = MW; t.height = MH; const tx = t.getContext('2d', { willReadFrequently: true }); tx.drawImage(img, 0, 0);
  const src = tx.getImageData(0, 0, MW, MH).data, land = i => src[i * 4] > 127, o = new Uint8Array(MW * MH * 4);
  const dry = [[15, 33, -19, 36], [13, 32, 34, 60], [26, 36, 50, 66], [-31, -19, 117, 143], [37, 46, 78, 112], [-28, -18, 13, 24]];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const i = y * MW + x, la = 90 - y / 4, lo = x / 4 - 180, n = ((x * 73856093 ^ y * 19349663) >>> 0) % 17 - 8; let c;
    if (land(i)) {
      const w = Math.sin(x * 0.19) * 1.3 + Math.sin(y * 0.23 + x * 0.07) * 1.5, a = la + w, b = lo + w + Math.sin(y * 0.17) * 1.6;
      if (la > 73 || la < -60 || (la > 60 && lo > -56 && lo < -25)) c = [236, 243, 255];
      else if (dry.some(d => a > d[0] && a < d[1] && b > d[2] && b < d[3])) c = [238, 200, 118];
      else c = a < 12 && a > -14 ? [40, 150, 62] : a > 56 ? [112, 182, 118] : [78, 186, 74];
      c = c.map(v => Math.max(0, Math.min(255, v + n)));
    } else {
      const near = [[3, 0], [-3, 0], [0, 3], [0, -3]].some(([dx, dy]) => { const yy = y + dy; return yy >= 0 && yy < MH && land(yy * MW + (x + dx + MW) % MW); });
      c = near ? [52, 150, 228] : [24, 96, 184];
    }
    o.set([c[0], c[1], c[2], land(i) ? 255 : 0], i * 4);
  }
  prog = gl.createProgram();
  for (const [ty, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const sh = gl.createShader(ty); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); gl.attachShader(prog, sh); }
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, MW, MH, 0, gl.RGBA, gl.UNSIGNED_BYTE, o);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  for (const n of ['res', 'R', 'cell', 'dpr', 'c']) prog[n] = gl.getUniformLocation(prog, n);
}
/* lat/lon to screen; h lifts the point off the surface. Returns [x, y, depth]. */
function proj(lat, lon, h = 1) {
  const a = lat * RAD, b = (lon - view.lon) * RAD, c = view.lat * RAD, r = R() * h;
  return [W / 2 + r * Math.cos(a) * Math.sin(b), H / 2 - r * (Math.sin(a) * Math.cos(c) - Math.cos(a) * Math.sin(c) * Math.cos(b)), Math.sin(a) * Math.sin(c) + Math.cos(a) * Math.cos(c) * Math.cos(b)];
}
const seen = p => p[2] > 0.06 && p[0] > -60 && p[0] < W + 60 && p[1] > -60 && p[1] < H + 130;
const block = (x, y, s, col) => { cx.fillStyle = col; cx.fillRect(x - s / 2, y - s / 2, s, s); };
function drawBorders() {
  cx.beginPath();
  for (const l of borders) { let on = false; for (let i = 0; i < l.length; i += 2) { const p = proj(l[i + 1] / 10, l[i] / 10), v = p[2] > 0.05; if (v) on ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]); on = v; } }
  cx.strokeStyle = 'rgba(8,14,44,.5)'; cx.lineWidth = Math.min(2.5, 0.8 + view.z * 0.25); cx.stroke();
}
function drawTrack(t, i, now) {
  const at = p => { const [la, lo] = [t.a[0] + (t.b[0] - t.a[0]) * p, t.a[1] + (t.b[1] - t.a[1]) * p]; return proj(la, lo, 1 + Math.sin(p * Math.PI) * 0.055); };
  const A = at(0), B = at(1), len = Math.hypot(A[0] - B[0], A[1] - B[1]); if (!seen(A) && !seen(B) || len < 18) return;
  const k = calm ? 1 : (now / 2600 + i * 0.37) % 1.4, e = Math.min(1, k), s = Math.max(3, Math.min(9, len / 30)), n = Math.max(8, Math.min(40, len / 10 | 0));
  for (let j = 0; j <= n * e; j++) { const q = at(j / n); if (q[2] < 0) continue; cx.globalAlpha = 0.3 + 0.6 * j / (n * e || 1); block(q[0], q[1], s * 0.55, t.c); }
  cx.globalAlpha = 1; const q = at(e); if (q[2] < 0) return;
  if (k < 1) { block(q[0], q[1], s + 3, '#fff'); block(q[0], q[1], s, t.c); }
  else if (!calm) { const p = (k - 1) / 0.4; cx.globalAlpha = 1 - p; for (let j = 0; j < 10; j++) block(q[0] + Math.cos(j * 0.628) * s * 5 * p, q[1] + Math.sin(j * 0.628) * s * 5 * p, s * (1.5 - p), j % 2 ? '#ffd23f' : '#ff5a1f'); cx.globalAlpha = 1; }
}
const label = (t, x, y, size) => { cx.font = `${size}px "Lilita One",sans-serif`; cx.lineJoin = 'round'; cx.lineWidth = 4; cx.strokeStyle = '#0b1030'; cx.strokeText(t, x, y); cx.fillStyle = '#fff'; cx.fillText(t, x, y); };
function drawMarkers(now) {
  hits = []; const placed = []; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  if (view.z > 2.6) for (const s of layer.stickers) {
    const p = proj(s.lat, s.lon); if (!seen(p)) continue; const r = Math.min(21, 11 + view.z * 0.7);
    const o = hits.find(h => h.s && Math.hypot(h.x - p[0], h.y - p[1]) < r * 1.7); if (o) { o.s.push(s); continue; }
    hits.push({ x: p[0], y: p[1], r, s: [s] });
  }
  for (const h of hits) {
    const s = h.s[0], r = h.r, n = h.s.reduce((a, b) => a + b.items.length, 0);
    if (s.kind === 'strike' && !calm) { const p = (now / 1500 + s.lon) % 1; cx.globalAlpha = (1 - p) * 0.8; cx.strokeStyle = '#ff2e3a'; cx.lineWidth = 3; const q = r * (1 + p * 1.3); cx.strokeRect(h.x - q, h.y - q, q * 2, q * 2); cx.globalAlpha = 1; }
    block(h.x, h.y + 4, r * 2 + 4, 'rgba(0,0,0,.45)'); block(h.x, h.y, r * 2 + 4, '#fff'); block(h.x, h.y, r * 2, { strike: '#e3121b', peace: '#1f9d4d', clash: '#5b3fd0' }[s.kind]); icon(s.kind, h.x, h.y, r / 8);
    if (n > 1) { cx.fillStyle = '#ffd23f'; cx.fillRect(h.x + r - 7, h.y - r - 9, 19, 17); cx.fillStyle = '#0b1030'; cx.font = '13px "Lilita One",sans-serif'; cx.fillText(n, h.x + r + 2.5, h.y - r); }
    label(s.name, h.x, h.y + r + 13, 15); placed.push([h.x, h.y]);
  }
  for (const d of layer.dots) {
    const p = proj(d.lat, d.lon); if (!seen(p)) continue; const sel = layer.sel === d.id, s = (d.lvl > 1 ? 15 : 11) + (sel ? 5 : 0);
    if (view.z > 2.6 && placed.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 34)) continue;
    if ((d.lvl === 3 || sel) && !calm) { const k = (now / 1800 + d.lon / 50) % 1; cx.globalAlpha = (1 - k) * 0.6; block(p[0], p[1], s * (1 + k * 1.8), LV[d.lvl]); cx.globalAlpha = 1; }
    block(p[0], p[1] + 3, s + 5, 'rgba(0,0,0,.45)'); block(p[0], p[1], s + 5, '#fff'); block(p[0], p[1], s, LV[d.lvl]);
    hits.push({ x: p[0], y: p[1], r: 13, d });
    if ((d.lvl > 1 || sel || view.z > 2.2) && !placed.some(q => Math.abs(q[0] - p[0]) < 62 && Math.abs(q[1] - p[1] + 18) < 22)) { label(d.label, p[0], p[1] - s - 7, 15); placed.push([p[0], p[1]]); }
  }
}
/* A tower of blocks per country. Height follows the square root of the arsenal. */
function drawNukes() {
  hits = []; cx.textAlign = 'center'; cx.textBaseline = 'middle'; const s = Math.min(26, 13 + view.z * 2) * (W < 600 ? 0.7 : 1);
  const list = NUKES.map(n => ({ n, p: proj(n.lat, n.lon) })).filter(o => seen(o.p)).sort((a, b) => a.p[1] - b.p[1]);
  for (const { n, p } of list) {
    const c = Math.max(1, Math.round(Math.sqrt(n.total / 5420) * 11)), sel = layer.sel === n.id;
    cx.fillStyle = 'rgba(0,0,0,.4)'; cx.fillRect(p[0] - s * 0.8, p[1] - s * 0.2, s * 1.6, s * 0.5);
    for (let i = 0; i < c; i++) { const y = p[1] - i * s * 0.72 - s * 0.36; cx.fillStyle = '#0b1030'; cx.fillRect(p[0] - s / 2 - 2, y - s * 0.36 - 2, s + 4, s * 0.72 + 4); cx.fillStyle = sel ? '#fff' : i % 2 ? '#ffd23f' : '#f0b400'; cx.fillRect(p[0] - s / 2, y - s * 0.36, s, s * 0.72 - 1); cx.fillStyle = 'rgba(0,0,0,.18)'; cx.fillRect(p[0] + s * 0.25, y - s * 0.36, s * 0.25, s * 0.72 - 1); }
    const top = p[1] - c * s * 0.72; hits.push({ x: p[0], y: (p[1] + top) / 2, r: Math.max(16, (p[1] - top) / 2), n });
    label(n.total.toLocaleString('en-US'), p[0], top - 11, W < 600 ? 15 : 20); label(n.short || n.name, p[0], p[1] + 14, W < 600 ? 12 : 14);
  }
}
/* Tiny pixel icons, so they look the same on every system. */
const ICONS = { strike: ['#ffd23f', '...#....', '.#.##.#.', '..####..', '.######.', '######..', '..#####.', '.#.##.#.', '....#...'], peace: ['#fff', '........', '##....#.', '.##..###', '.######.', '..#####.', '...###..', '..##....', '.##.....'], clash: ['#fff', '#......#', '##....##', '.##..##.', '..####..', '...##...', '#.####.#', '.##..##.', '##.##.##'] };
function icon(k, x, y, u) { const [c, ...rows] = ICONS[k]; u *= 1.5; cx.fillStyle = c; rows.forEach((r, j) => [...r].forEach((v, i) => v === '#' && cx.fillRect(x + (i - 4) * u, y + (j - 4) * u, u + 0.4, u + 0.4))); }
function mapLeader(l, i, now) {
  const p = proj(l.lat, l.lon); if (!seen(p) || view.z < 1.7) return;
  const [x, y] = p, s = Math.min(6.5, 1.6 + view.z * 0.5); drawLeader(cx, l, x, y, s, calm ? 0 : Math.sin(now / 320 + i * 2) * 0.35);
}
function leaderTalk(l, i, now) {
  const p = proj(l.lat, l.lon); if (!seen(p)) return; const [x, y] = p, s = Math.min(6.5, 1.6 + view.z * 0.5);
  if (view.z < 2.6 || Math.floor(now / 5000) % 3 !== i) return;
  const text = l.lines[Math.floor(now / 15000) % l.lines.length], rows = []; let row = ''; cx.font = '700 13px Nunito,sans-serif'; cx.textAlign = 'left'; cx.textBaseline = 'top';
  for (const w of text.split(' ')) { if (cx.measureText(row + w).width > 175) { rows.push(row.trim()); row = ''; } row += w + ' '; } rows.push(row.trim());
  const bw = 196, bh = rows.length * 17 + 34, bx = Math.max(8, Math.min(W - bw - 8, x - bw / 2)), by = Math.max(60, y - 20 * s - bh - 8);
  cx.fillStyle = 'rgba(0,0,0,.4)'; cx.fillRect(bx, by + 4, bw, bh); cx.fillStyle = '#fff'; cx.fillRect(bx, by, bw, bh); cx.fillRect(x - 5, by + bh, 10, 7);
  cx.fillStyle = l.color; cx.font = '13px "Lilita One",sans-serif'; cx.fillText(l.name.split(' ').pop() + ' (parody)', bx + 10, by + 8);
  cx.fillStyle = '#0b1030'; cx.font = '700 13px Nunito,sans-serif'; rows.forEach((r, n) => cx.fillText(r, bx + 10, by + 26 + n * 17));
}
function frame(now) {
  queued = false;
  if (fly) { const p = Math.min(1, (now - fly.t) / 1100), e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2; view.lat = fly.a.lat + (fly.b.lat - fly.a.lat) * e; view.lon = fly.a.lon + fly.d * e; view.z = fly.a.z * (fly.b.z / fly.a.z) ** e; if (p === 1) fly = null; }
  else if (!calm && view.z < 1.25 && !ptrs.size && now - idle > 6000) view.lon += 0.03;
  if (prog) {
    const r = R(), ppd = r * RAD, cell = ppd * 0.25 >= 10 ? 0.25 : ppd * 0.5 >= 10 ? 0.5 : 1;
    gl.viewport(0, 0, W * dpr, H * dpr); gl.uniform2f(prog.res, W * dpr, H * dpr); gl.uniform1f(prog.R, r * dpr); gl.uniform1f(prog.cell, cell); gl.uniform1f(prog.dpr, dpr); gl.uniform2f(prog.c, view.lat * RAD, view.lon * RAD); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); drawBorders();
  if (layer.nukes) { drawNukes(); if (!calm || fly) kick(); return; }
  if (show.missiles) layer.tracks.forEach((t, i) => drawTrack(t, i, now));
  if (show.leaders) LEADERS.forEach((l, i) => mapLeader(l, i, now));
  drawMarkers(now);
  if (show.leaders) LEADERS.forEach((l, i) => leaderTalk(l, i, now));
  if (!calm || fly) kick();
}
function kick() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
function size() { const r = stage.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; for (const c of [over, $('globe')]) { c.width = W * dpr; c.height = H * dpr; } kick(); }
new ResizeObserver(size).observe(stage);

const clamp = () => { view.lat = Math.max(-85, Math.min(85, view.lat)); view.z = Math.max(0.8, Math.min(40, view.z)); };
function touch() { fly = null; idle = performance.now(); clamp(); $('popup').hidden = true; kick(); }
function zoomBy(f, x = W / 2, y = H / 2) { const k = (1 - 1 / f) / (R() * RAD); view.lon += (x - W / 2) * k / Math.cos(view.lat * RAD); view.lat -= (y - H / 2) * k; view.z *= f; touch(); }
function flyTo(lat, lon, z) { const d = ((lon - view.lon) % 360 + 540) % 360 - 180; fly = { a: { ...view }, b: { lat, z }, d, t: performance.now() }; idle = performance.now() + 2e4; $('popup').hidden = true; kick(); }
const ptrs = new Map(); let moved = 0, pinch = 0;
const local = e => { const r = over.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const hitAt = p => hits.find(h => Math.hypot(h.x - p[0], h.y - p[1]) < h.r + 7);
over.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(-Math.max(-120, Math.min(120, e.deltaMode ? e.deltaY * 30 : e.deltaY)) * 0.0024), ...local(e)); }, { passive: false });
over.addEventListener('pointerdown', e => { over.setPointerCapture(e.pointerId); if (!ptrs.size) moved = 0; ptrs.set(e.pointerId, local(e)); pinch = 0; fly = null; });
over.addEventListener('pointermove', e => {
  const p = local(e), o = ptrs.get(e.pointerId); if (!o) { over.style.cursor = hitAt(p) ? 'pointer' : ''; return; }
  ptrs.set(e.pointerId, p); moved += Math.hypot(p[0] - o[0], p[1] - o[1]);
  if (ptrs.size === 2) { moved = 99; const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomBy(d / pinch); pinch = d; }
  else if (moved > 5) { const k = 1 / (R() * RAD); view.lon -= (p[0] - o[0]) * k / Math.max(0.3, Math.cos(view.lat * RAD)); view.lat += (p[1] - o[1]) * k; touch(); }
});
const up = e => { const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId); pinch = 0; if (e.type === 'pointerup' && p && moved <= 5) { const h = hitAt(p); h ? onPick(h) : touch(); } };
over.addEventListener('pointerup', up); over.addEventListener('pointercancel', up);
over.addEventListener('keydown', e => { const s = 8 / view.z, k = { ArrowLeft: [0, -s], ArrowRight: [0, s], ArrowUp: [s, 0], ArrowDown: [-s, 0] }[e.key]; if (k) { view.lat += k[0]; view.lon += k[1]; } else if (e.key === '+' || e.key === '=') view.z *= 1.3; else if (e.key === '-') view.z /= 1.3; else return; e.preventDefault(); touch(); });
$('zIn').onclick = () => zoomBy(1.6); $('zOut').onclick = () => zoomBy(1 / 1.6);
if (gl) { const img = new Image(); img.onload = () => { initGL(img); kick(); }; img.src = 'land.png'; } else stage.classList.add('nogl');
fetch('borders.json').then(r => r.json()).then(b => { borders = b; kick(); }).catch(() => {});
