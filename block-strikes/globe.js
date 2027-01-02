/* The 3D scene: a globe of real blocks, beacons, towers, missiles and figures, plus a 2D layer for text. */
import * as T from './vendor/three.module.min.js';
const RAD = Math.PI / 180, MW = 1440, MH = 720, stage = $('stage'), over = $('over'), cx = over.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, LV = ['#4da3ff', '#ffd23f', '#ff8a1f', '#ff2e3a'];
export const view = { lat: 26, lon: 38, z: 1, tilt: 0 }, show = { leaders: true, missiles: true, planes: true }, layer = { dots: [], stickers: [], tracks: [], sel: null, nukes: false, live: [] , planes: [] };
export const box = { w: 0, h: 0 };
let W = 0, H = 0, dpr = 1, fly = null, hits = [], idle = 0, queued = false, pick = () => {}, D0 = 4.45, D = 4.45, slow = 0, last = 0;
export const idleFor = () => ptrs.size ? 0 : performance.now() - idle;
export const onPick = f => { pick = f; };

let gl = null; try { gl = new T.WebGLRenderer({ canvas: $('globe'), antialias: true, powerPreference: 'high-performance' }); } catch { stage.classList.add('nogl'); }
const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 0.02, 90); scene.background = new T.Color('#070b1f');
const sun = new T.DirectionalLight('#fff4de', 2.5), sky = new T.HemisphereLight('#dbe8ff', '#33427a', 1.5); scene.add(sun, sun.target, sky);
const at = (lat, lon, r = 1, out = new T.Vector3()) => { const c = Math.cos(lat * RAD); return out.set(c * Math.cos(lon * RAD) * r, Math.sin(lat * RAD) * r, -c * Math.sin(lon * RAD) * r); };
const frameAt = (lat, lon) => { const up = at(lat, lon), e = new T.Vector3(-Math.sin(lon * RAD), 0, -Math.cos(lon * RAD)), s = new T.Vector3().crossVectors(e, up); return new T.Matrix4().makeBasis(e, up, s); };

/* ---------- GLOBE ---------- */
const DRY = [[15, 33, -19, 36], [13, 32, 34, 60], [26, 36, 50, 66], [-31, -19, 117, 143], [37, 46, 78, 112], [-28, -18, 13, 24]];
const PEAKS = [[27, 38, 71, 103, 4], [-50, 8, -79, -66, 3], [34, 58, -124, -105, 2.6], [44.5, 48, 6, 15, 3], [28, 37, 45, 56, 2.2], [40, 44, 40, 49, 2.6], [5, 14, 36, 41, 2.2], [37, 42, 33, 46, 1.6], [42, 52, 84, 100, 2.4], [29, 34, -9, 0, 1.8]];
const noise = (a, b) => Math.sin(a * 0.9 + Math.sin(b * 0.7) * 1.7) * 0.5 + Math.sin(b * 1.3 + a * 0.4) * 0.3 + Math.sin(a * 2.7 - b * 2.1) * 0.2;
function blockTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#e9e9e9'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 9); x.fillRect(0, 0, 9, 128); x.fillStyle = '#b4b4b4'; x.fillRect(0, 119, 128, 9); x.fillRect(119, 0, 9, 128);
  x.fillStyle = '#bdbdbd'; x.beginPath(); x.arc(66, 69, 27, 0, 7); x.fill(); x.fillStyle = '#fbfbfb'; x.beginPath(); x.arc(63, 62, 25, 0, 7); x.fill();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = gl.capabilities.getMaxAnisotropy(); return t;
}
/* Top face plus four sides. Sides fade darker towards the ground, which reads as soft shade. */
function blockGeometry() {
  const g = new T.BufferGeometry(), p = [], n = [], u = [], c = [], ix = [];
  const face = (q, nn, top) => { const b = p.length / 3; q.forEach((v, i) => { p.push(...v); n.push(...nn); u.push(...(top ? [[0, 0], [1, 0], [1, 1], [0, 1]][i] : [0.04, 0.5])); const k = top ? 1 : v[1] ? 0.92 : 0.34; c.push(k, k, k); }); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const h = 0.5; face([[-h, 1, h], [h, 1, h], [h, 1, -h], [-h, 1, -h]], [0, 1, 0], true);
  face([[-h, 0, h], [h, 0, h], [h, 1, h], [-h, 1, h]], [0, 0, 1]); face([[h, 0, h], [h, 0, -h], [h, 1, -h], [h, 1, h]], [1, 0, 0]); face([[h, 0, -h], [-h, 0, -h], [-h, 1, -h], [h, 1, -h]], [0, 0, -1]); face([[-h, 0, -h], [-h, 0, h], [-h, 1, h], [-h, 1, -h]], [-1, 0, 0]);
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
}
function buildGlobe(img, borders) {
  const t = document.createElement('canvas'); t.width = MW; t.height = MH; const tx = t.getContext('2d', { willReadFrequently: true }); tx.drawImage(img, 0, 0);
  const src = tx.getImageData(0, 0, MW, MH), px = src.data, mask = new Uint8Array(MW * MH); for (let i = 0; i < mask.length; i++) mask[i] = px[i * 4] > 127 ? 1 : 0;
  const land = (la, lo) => mask[Math.max(0, Math.min(MH - 1, Math.floor((90 - la) * 4))) * MW + (Math.floor((lo + 180) * 4) % MW + MW) % MW];
  // Sea: shallow water in chunky one-degree tiles next to the coast.
  const sea = document.createElement('canvas'); sea.width = 720; sea.height = 360; const sx = sea.getContext('2d');
  for (let y = 0; y < 360; y++) for (let x = 0; x < 720; x++) { const la = 89.75 - y / 2, lo = x / 2 - 179.75, near = d => land(la + d, lo) || land(la - d, lo) || land(la, lo + d) || land(la, lo - d); sx.fillStyle = near(1) ? '#3fa4e8' : near(2.4) ? '#2a82cf' : (x + y) % 2 ? '#1a5fae' : '#1b62b2'; sx.fillRect(x, y, 1, 1); }
  const st = new T.CanvasTexture(sea); st.colorSpace = T.SRGBColorSpace; st.magFilter = T.NearestFilter; st.anisotropy = 4;
  scene.add(new T.Mesh(new T.SphereGeometry(1, 128, 80), new T.MeshStandardMaterial({ map: st, roughness: 0.55, metalness: 0.05 })));
  // Land: rows of equal-sized blocks, so nothing is squeezed at the poles.
  const step = Math.min(innerWidth, innerHeight) < 600 ? 0.75 : 0.5, rows = Math.round(180 / step), count = r => Math.max(4, Math.round(360 / step * Math.cos((90 - (r + 0.5) * step) * RAD)));
  const key = (la, lo) => { const r = Math.max(0, Math.min(rows - 1, Math.floor((90 - la) / step))), n = count(r); return r * 4000 + Math.floor((lo + 180) / 360 * n) % n; }, edge = new Set();
  for (const l of borders) for (let i = 2; i < l.length; i += 2) { const k = Math.ceil(Math.hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1]) / 10 / step * 2) || 1; for (let j = 0; j <= k; j++) edge.add(key((l[i - 1] + (l[i + 1] - l[i - 1]) * j / k) / 10, (l[i - 2] + (l[i] - l[i - 2]) * j / k) / 10)); }
  const cells = [];
  for (let r = 0; r < rows; r++) { const la = 90 - (r + 0.5) * step, n = count(r); for (let i = 0; i < n; i++) { const lo = (i + 0.5) / n * 360 - 180; if (land(la, lo)) cells.push([la, lo, n, edge.has(r * 4000 + i)]); } }
  const mesh = new T.InstancedMesh(blockGeometry(), new T.MeshLambertMaterial({ map: blockTexture(), vertexColors: true }), cells.length), m = new T.Matrix4(), s = new T.Matrix4(), c = new T.Color(); mesh.frustumCulled = false;
  cells.forEach(([la, lo, n, border], i) => {
    const w = noise(la * 0.35, lo * 0.35), a = la + w * 3, b = lo + w * 4, coast = !land(la + step, lo) || !land(la - step, lo) || !land(la, lo + step * 1.3) || !land(la, lo - step * 1.3);
    let up = coast ? 0 : 1 + Math.round(Math.max(0, noise(la * 0.5 + 9, lo * 0.5)) * 1.6), rock = 0;
    for (const p of PEAKS) if (a > p[0] && a < p[1] && b > p[2] && b < p[3] && !coast) { const e = p[4] * (0.5 + 0.5 * Math.max(0, noise(la * 0.9, lo * 0.9) + 0.35)); up += Math.round(e * 0.8); rock = Math.max(rock, e / 4); }
    const ice = la > 74 || la < -60 || (la > 60 && lo > -56 && lo < -22), j = ((i * 7919) % 17 - 8) / 255;
    let k = ice ? [0.93, 0.96, 1] : DRY.some(d => a > d[0] && a < d[1] && b > d[2] && b < d[3]) ? [0.91, 0.74, 0.42] : a < 12 && a > -14 ? [0.13, 0.52, 0.24] : a > 57 ? [0.38, 0.6, 0.42] : [0.3, 0.67, 0.28];
    if (rock > 0.45 && !ice) k = rock > 0.8 ? [0.94, 0.96, 1] : k.map((v, q) => v * 0.45 + [0.5, 0.47, 0.44][q] * 0.55);
    const f = border ? 0.58 : 1; c.setRGB(Math.min(1, (k[0] + j) * f), Math.min(1, (k[1] + j) * f), Math.min(1, (k[2] + j) * f), T.SRGBColorSpace); mesh.setColorAt(i, c);
    m.copy(frameAt(la, lo)); s.makeScale(360 / n * Math.cos(la * RAD) * RAD * 1.01, 0.008 + up * 0.0045, step * RAD * 1.01); m.multiply(s); m.setPosition(at(la, lo, 0.999)); mesh.setMatrixAt(i, m);
  });
  scene.add(mesh);
}
const glow = new T.Mesh(new T.SphereGeometry(1.16, 64, 48), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { k: { value: 1 } },
  vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 n,v;uniform float k;void main(){float d=abs(dot(n,v));gl_FragColor=vec4(.22,.5,1.,1.)*pow(smoothstep(0.,.52,d),2.2)*.95*k;}' })); scene.add(glow);
{ const p = []; for (let i = 0; i < 1100; i++) { const a = Math.acos(2 * Math.random() - 1), b = Math.random() * 6.283; p.push(Math.sin(a) * Math.cos(b) * 50, Math.cos(a) * 50, Math.sin(a) * Math.sin(b) * 50); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); scene.add(new T.Points(g, new T.PointsMaterial({ color: '#a9bdff', size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0.7 }))); }

/* ---------- FIGURES ---------- */
const unit = new T.BoxGeometry(1, 1, 1), mats = new Map(), mat = (c, glowing) => { const k = c + !!glowing; if (!mats.has(k)) mats.set(k, glowing ? new T.MeshBasicMaterial({ color: c }) : new T.MeshStandardMaterial({ color: c, roughness: 0.6 })); return mats.get(k); };
const brick = (g, c, x, y, z, w, h, d, glowing) => { const m = new T.Mesh(unit, mat(c, glowing)); m.position.set(x, y + h / 2, z); m.scale.set(w, h, d); g.add(m); return m; };
const disc = new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2), shade = new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.32, depthWrite: false });
function shadow(g, r) { const m = new T.Mesh(disc, shade); m.scale.setScalar(r); m.position.y = 0.15; g.add(m); }
/* One block is a tenth of the figure's width. Front is +z. */
function figure(l) {
  const g = new T.Group(), b = (...a) => brick(g, ...a), dark = '#151824';
  b(dark, -1.55, 0, 0, 2.8, 4.4, 2.8); b(dark, 1.55, 0, 0, 2.8, 4.4, 2.8); b('#05070e', -1.55, 0, 0.35, 2.9, 0.9, 3.5); b('#05070e', 1.55, 0, 0.35, 2.9, 0.9, 3.5);
  b(l.suit, 0, 4.4, 0, 6.2, 6, 3); const arms = [-1, 1].map(s => { const a = new T.Group(); a.position.set(s * 4.3, 10.2, 0); brick(a, l.suit, 0, -4.6, 0, 2.1, 4.6, 2.5); brick(a, l.skin, 0, -6, 0, 1.9, 1.4, 2.2); g.add(a); return a; });
  if (l.tie) { b('#f5f6fa', 0, 8.2, 1.52, 2.4, 2.2, 0.12); b(l.tie, 0, l.id === 'trump' ? 3.7 : 5.6, 1.62, 0.95, l.id === 'trump' ? 6.5 : 4.6, 0.16); b(l.suit, -1.55, 7, 1.56, 0.9, 3.3, 0.2); b(l.suit, 1.55, 7, 1.56, 0.9, 3.3, 0.2); } else { b('#ece4d4', 0, 4.5, 1.54, 1.9, 5.9, 0.14); b(l.suit, 0, 1.6, 0, 6.5, 3, 3.3); }
  const head = new T.Group(); head.position.y = 10.5; g.add(head); const k = (...a) => brick(head, ...a), ink = '#11131c';
  k(l.skin, 0, 0, 0, 6, 5.8, 5); k(l.skin, 0, 2, 2.6, 1, 1.3, 0.7); k('#fff', -1.5, 2.9, 2.52, 1.3, 1, 0.1); k('#fff', 1.5, 2.9, 2.52, 1.3, 1, 0.1); k(ink, -1.3, 2.9, 2.6, 0.7, 1, 0.1); k(ink, 1.3, 2.9, 2.6, 0.7, 1, 0.1); k(l.skin, -3.15, 2, 0, 0.5, 1.5, 1.2); k(l.skin, 3.15, 2, 0, 0.5, 1.5, 1.2);
  if (l.id === 'trump') { k('#f6bf3c', 0, 5, -0.3, 6.5, 1.7, 5.6); k('#ffd768', 0.4, 6.2, 0.5, 6.2, 0.9, 5.2); k('#ffd768', 0.6, 5, 2.9, 5.8, 1.3, 1.1); k('#f6bf3c', -3.1, 3, -0.8, 0.7, 2.6, 3.6); k('#f6bf3c', 3.1, 3, -0.8, 0.7, 2.6, 3.6); k('#f6bf3c', 0, 1.2, -2.6, 6.2, 4.6, 0.8); k('#d98f2c', -1.5, 4.1, 2.6, 1.7, 0.45, 0.3); k('#d98f2c', 1.5, 4.1, 2.6, 1.7, 0.45, 0.3); k('#9c3f2c', 0, 0.8, 2.55, 1.5, 0.8, 0.2); }
  else if (l.id === 'bibi') { k('#d9dde4', 0, 5.2, -0.4, 6.3, 1.1, 5.3); k('#eef0f4', 0.7, 5.9, -0.2, 4.9, 0.7, 4.7); k('#b9bfca', -3.1, 2.6, -0.9, 0.6, 3, 3.3); k('#b9bfca', 3.1, 2.6, -0.9, 0.6, 3, 3.3); k('#b9bfca', 0, 1.4, -2.6, 6.1, 4.2, 0.6); k('#8b919c', -1.5, 4.1, 2.6, 1.7, 0.4, 0.3); k('#8b919c', 1.5, 4.1, 2.6, 1.7, 0.4, 0.3); k('#9c5646', 0, 0.9, 2.55, 2.2, 0.45, 0.2); }
  else { k('#14161d', 0, 4.7, 0, 6.8, 1.7, 5.9); k('#1f222c', 0, 6.1, 0, 6.3, 1.2, 5.4); k('#14161d', 0, 7.2, -0.1, 5.1, 0.7, 4.3); k('#4a4745', 0, -0.9, 0.5, 6.3, 2.6, 4.9); k('#6a6663', 0, -1.3, 2.9, 3, 1.7, 0.7); k('#4a4745', 0, 1.55, 2.6, 2.7, 0.55, 0.4); k('#8f4c3d', 0, 0.9, 2.98, 1.5, 0.45, 0.15); for (const s of [-1.5, 1.5]) { k(ink, s, 4, 2.75, 2, 0.25, 0.2); k(ink, s, 2.6, 2.75, 2, 0.25, 0.2); k(ink, s - 1, 2.6, 2.75, 0.25, 1.6, 0.2); k(ink, s + 1, 2.6, 2.75, 0.25, 1.6, 0.2); } k(ink, 0, 3.4, 2.75, 1, 0.25, 0.2); }
  shadow(g, 5.2); g.userData = { arms, head }; return g;
}
export function portrait(l, w = 320, h = 420) {
  if (!gl) return ''; const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(w, h, false);
  const s = new T.Scene(), c = new T.PerspectiveCamera(24, w / h, 1, 200), f = figure(l), k = new T.DirectionalLight('#fff4de', 3); f.rotation.y = -0.42; k.position.set(-6, 12, 12); s.add(f, k, new T.HemisphereLight('#dbe8ff', '#4a5a96', 1.9)); c.position.set(0, 13, 51); c.lookAt(0, 8.9, 0);
  r.render(s, c); const u = r.domElement.toDataURL(); r.dispose(); r.forceContextLoss(); return u;
}
const place = (g, lat, lon) => { g.matrixAutoUpdate = true; g.userData.base = new T.Quaternion().setFromRotationMatrix(frameAt(lat, lon)); g.quaternion.copy(g.userData.base); g.position.copy(at(lat, lon, 1.012)); g.userData.ll = [lat, lon]; scene.add(g); return g; };
const people = LEADERS.map(l => ({ l, g: place(figure(l), l.lat, l.lon) }));
const towers = NUKES.map(n => {
  const g = new T.Group(), c = Math.max(1, Math.round(Math.sqrt(n.total / 5420) * 12)); for (let i = 0; i < c; i++) { brick(g, i % 2 ? '#ffd23f' : '#22262f', 0, i, 0, 1.5, 0.94, 1.5); }
  const tip = new T.Mesh(new T.ConeGeometry(1.06, 1.5, 4).rotateY(Math.PI / 4), mat('#e3121b')); tip.position.y = c + 0.75; g.add(tip); brick(g, '#3b4256', 0, 0, 0, 2.5, 0.4, 2.5); shadow(g, 2.3); g.userData.top = c + 1.5; return { n, g: place(g, n.lat, n.lon) };
});
let beacons = [];
export function setLayer(o) {
  Object.assign(layer, o); beacons.forEach(b => scene.remove(b.g));
  beacons = layer.dots.map(d => { const g = new T.Group(), h = 1.2 + d.heat / 100 * 6; brick(g, '#1a2040', 0, 0, 0, 1.9, 0.45, 1.9); brick(g, LV[d.lvl], 0, 0.4, 0, 0.5, h, 0.5, true); g.userData.cube = brick(g, LV[d.lvl], 0, h + 0.5, 0, 1.7, 1.7, 1.7); shadow(g, 1.9); g.userData.top = h + 1.3; return { d, g: place(g, d.lat, d.lon) }; }); kick();
}
/* ---------- MISSILES ---------- */
const MAXP = 900, parts = new T.InstancedMesh(unit, new T.MeshBasicMaterial(), MAXP); parts.frustumCulled = false; parts.setColorAt(0, new T.Color()); scene.add(parts); let pn = 0;
const _m = new T.Matrix4(), _c = new T.Color(), _q = new T.Quaternion(), _s = new T.Vector3(), _v = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
function part(p, s, c, dir, long = 1) { if (pn >= MAXP) return; dir ? _q.setFromUnitVectors(Y, dir) : _q.setFromAxisAngle(Y, pn); _m.compose(p, _q, _s.set(s, s * long, s)); parts.setMatrixAt(pn, _m); parts.setColorAt(pn++, _c.set(c)); }
function missiles(now) {
  pn = 0; if (show.missiles && !layer.nukes) layer.tracks.forEach((t, i) => {
    const a = at(...t.a), b = at(...t.b), ang = a.angleTo(b), pos = p => new T.Vector3().copy(a).lerp(b, p).normalize().multiplyScalar(1.02 + Math.sin(p * Math.PI) * (0.03 + ang * 0.32)), k = calm ? 1 : (now / 3000 + i * 0.37) % 1.45, e = Math.min(1, k), s = Math.min(0.0075, 0.0042 * D), n = Math.round(12 + ang * 60);
    for (let j = 0; j < n * e; j++) { const f = j / n; part(pos(f), s * (0.35 + 0.35 * f / e), e - f < 0.1 ? '#ffe7a8' : t.c); }
    if (k < 1) { const p = pos(e), q = pos(Math.min(1, e + 0.02)).sub(p).normalize(); part(p, s * 1.5, '#ffffff', q, 3.4); part(p.clone().addScaledVector(q, s * 2.8), s * 1.15, '#ff2e3a', q, 1.4); part(p.clone().addScaledVector(q, -s * 2.8), s * 1.7, '#ffb52e', q, 1.2); }
    else if (!calm) { const f = (k - 1) / 0.45, o = pos(1), fr = frameAt(...t.b); for (let j = 0; j < 22; j++) { const g = j * 2.4, r = s * (3 + j % 5) * f * 1.9; _v.set(Math.cos(g) * r, s * (10 + j % 7 * 2) * f * (1.15 - f), Math.sin(g) * r).applyMatrix4(fr); part(o.clone().add(_v), s * (2.2 - 2 * f) * (0.6 + j % 3 * 0.4), ['#ffd23f', '#ff6a1f', '#ffffff', '#5a5f70'][j % 4]); } }
  });
  parts.count = pn; parts.instanceMatrix.needsUpdate = true; parts.instanceColor.needsUpdate = true;
}

/* ---------- CAMERA ---------- */
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let lift = 0;
/* ---------- AIRCRAFT ---------- */
// Boxes: [x, y, z, width, height, length, colour]. The nose points to -z.
const JET = [[0, 0, 0.3, 1.25, 1.25, 9, '#f4f6fc'], [0, 0, -4.7, 0.8, 0.8, 1.2, '#f4f6fc'], [0, 0.55, -3.5, 0.9, 0.5, 1, '#16203f'], [0, 1.5, 4.2, 0.35, 2, 1.5, '#e3121b'],
  ...[-1, 1].flatMap(k => [[k * 1.2, 0, 0.1, 1.3, 0.35, 2.6, '#b9c3da'], [k * 2.4, 0, 0.8, 1.3, 0.35, 2.1, '#b9c3da'], [k * 3.6, 0, 1.5, 1.3, 0.35, 1.6, '#b9c3da'], [k * 4.7, 0, 2.1, 1.1, 0.35, 1.1, '#8b97b5'], [k * 2.1, -0.5, -0.4, 0.7, 0.7, 1.6, '#4a5573'], [k * 1, 0.1, 4.2, 1, 0.3, 1.3, '#b9c3da'], [k * 1.8, 0.1, 4.6, 0.9, 0.3, 0.9, '#8b97b5']])];
const MAXJ = 160, TRAIL = 12, jets = new T.InstancedMesh(unit, new T.MeshLambertMaterial(), MAXJ * (JET.length + TRAIL)); jets.frustumCulled = false; jets.count = 0; jets.setColorAt(0, new T.Color()); scene.add(jets);
// At real speed a plane crosses less than a pixel a minute, so each one flies its last half hour in FLY ms, then waits at its live position.
const HALF = 30 * 60e3, FLY = 24e3, REST = 4e3, step = (la, lo, km, dir) => [la + km * Math.cos(dir * RAD) / 111.2, lo + km * Math.sin(dir * RAD) / (111.2 * Math.max(0.2, Math.cos(la * RAD)))];
const live = p => step(p.lat, p.lon, Math.min(150, Math.max(0, Date.now() - p.t) / 1000) * p.kn * 0.000514444, p.dir);
// Where it was `back` ms ago: from the recorded path, or straight back along its course for the part we did not record.
function past(p, back) {
  const t = Date.now() - back, k = p.path || [], here = live(p); if (!k.length || back <= 0) return here; if (t < k[0][2]) { const d = k[1] ? Math.atan2((k[1][1] - k[0][1]) * Math.cos(k[0][0] * RAD), k[1][0] - k[0][0]) / RAD : p.dir; return step(k[0][0], k[0][1], -(k[0][2] - t) / 1000 * p.kn * 0.000514444, d); }
  for (let i = 1; i <= k.length; i++) { const a = k[i - 1], b = k[i] || [...here, Date.now()]; if (t <= b[2]) { const f = (t - a[2]) / Math.max(1, b[2] - a[2]); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; } } return here;
}
export function setPlanes(list) { layer.planes = list.slice(0, MAXJ); kick(); }
function fleet(now) {
  let n = 0; jets.visible = show.planes && !layer.nukes; if (!jets.visible) return; const r = new T.Matrix4(), b = new T.Matrix4();
  layer.planes.forEach((p, i) => {
    const c = calm ? FLY : (now + i * 1700) % (FLY + REST), f = Math.min(1, c / FLY), back = HALF * (1 - f), [la, lo] = p.now = past(p, back), size = p.size = Math.min(1, c / 500, calm ? 1 : (FLY + REST - c) / 400), s = Math.min(0.0125, D * 0.0023) * size; p.live = f === 1;
    const [qa, qo] = past(p, back + 60e3), dir = f === 1 ? p.dir : Math.atan2((lo - qo) * Math.cos(la * RAD), la - qa), base = frameAt(la, lo).multiply(r.makeRotationY(f === 1 ? -p.dir * RAD : -dir)).setPosition(at(la, lo, 1.03));
    for (const [x, y, z, w, h, l, k] of JET) { b.makeScale(w * s, h * s, l * s).setPosition(x * s, y * s, z * s); jets.setMatrixAt(n, _m.multiplyMatrices(base, b)); jets.setColorAt(n++, _c.set(k)); }
    for (let j = 1; j <= TRAIL; j++) { const u = back + j * HALF / TRAIL; if (u > HALF) break; const [ta, to] = past(p, u), e = s * 0.75 * (1 - j / (TRAIL + 4)); _m.copy(frameAt(ta, to)).multiply(b.makeScale(e, e, e)).setPosition(at(ta, to, 1.03)); jets.setMatrixAt(n, _m); jets.setColorAt(n++, _c.set('#ffffff')); }
  });
  jets.count = n; jets.instanceMatrix.needsUpdate = true; if (jets.instanceColor) jets.instanceColor.needsUpdate = true;
}
function place3D() {
  const n = at(view.lat, view.lon), k = Math.max(smooth(1.05, 3.4, view.z), lift * 0.32), north = new T.Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize(), tilt = k * 0.66;
  D = D0 / view.z; const target = n.clone().multiplyScalar(k * 1.01);
  cam.position.copy(target).addScaledVector(n, Math.cos(tilt) * D).addScaledVector(north, -Math.sin(tilt) * D); cam.up.copy(north); cam.lookAt(target); cam.near = Math.max(0.01, D * 0.05); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  sun.target.position.copy(target); sun.target.updateMatrixWorld();
  sun.position.copy(cam.position).addScaledVector(new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), -1.3 * D).addScaledVector(cam.getWorldDirection(new T.Vector3()).negate(), 0.5 * D).addScaledVector(n, 1.2 * D); glow.material.uniforms.k.value = 1 - smooth(1.6, 3.2, view.z); D = Math.max(0.2, cam.position.distanceTo(n.multiplyScalar(1)) + (1 - k) * 0.9);
}
function proj(v) { const u = v.clone().normalize(), f = u.dot(_v.copy(cam.position).sub(v).normalize()); const p = v.clone().project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H, f]; }
const seen = p => p[2] > 0.05 && p[0] > -40 && p[0] < W + 40 && p[1] > -40 && p[1] < H + 60;

/* ---------- TEXT AND STICKERS ---------- */
const label = (t, x, y, size) => { cx.font = `${size}px "Lilita One",sans-serif`; cx.lineJoin = 'round'; cx.lineWidth = 4; cx.strokeStyle = 'rgba(7,11,31,.92)'; cx.strokeText(t, x, y); cx.fillStyle = '#fff'; cx.fillText(t, x, y); };
const ICONS = { strike: ['#ffd23f', '...#....', '.#.##.#.', '..####..', '.######.', '######..', '..#####.', '.#.##.#.', '....#...'], peace: ['#fff', '........', '##....#.', '.##..###', '.######.', '..#####.', '...###..', '..##....', '.##.....'], clash: ['#fff', '#......#', '##....##', '.##..##.', '..####..', '...##...', '#.####.#', '.##..##.', '##.##.##'] };
const SIDES = { strike: ['#e3121b', '#8f0910', '#b70d15'], peace: ['#1f9d4d', '#0f5c2b', '#157a3a'], clash: ['#5b3fd0', '#33218a', '#4630ad'] };
function cube(x, y, r, kind) { const [f, s, b] = SIDES[kind], d = r * 0.42, poly = (c, ...p) => { cx.fillStyle = c; cx.beginPath(); p.forEach(([a, e], i) => i ? cx.lineTo(a, e) : cx.moveTo(a, e)); cx.fill(); };
  poly(s, [x + r, y - r], [x + r + d, y - r - d], [x + r + d, y + r - d], [x + r, y + r]); poly(b, [x - r, y - r], [x - r + d, y - r - d], [x + r + d, y - r - d], [x + r, y - r]); cx.fillStyle = f; cx.fillRect(x - r, y - r, r * 2, r * 2); cx.strokeStyle = 'rgba(255,255,255,.9)'; cx.lineWidth = 1.5; cx.strokeRect(x - r + 0.75, y - r + 0.75, r * 2 - 1.5, r * 2 - 1.5);
  const [c, ...rows] = ICONS[kind], u = r * 0.19; cx.fillStyle = c; rows.forEach((w, j) => [...w].forEach((v, i) => v === '#' && cx.fillRect(x + (i - 4) * u, y + (j - 4) * u, u + 0.4, u + 0.4))); }
function markers(now) {
  hits = []; const put = []; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  if (layer.nukes) { for (const { n, g } of towers) { const s = g.scale.x, top = proj(at(n.lat, n.lon, 1.012 + g.userData.top * s)), b = proj(at(n.lat, n.lon, 1.012)); if (!seen(b)) continue; const sm = W < 600; label(n.total.toLocaleString('en-US'), top[0], top[1] - 12, sm ? 15 : 20); label(n.short || n.name, b[0], b[1] + 15, sm ? 12 : 14); hits.push({ x: (top[0] + b[0]) / 2, y: (top[1] + b[1]) / 2, r: Math.max(18, Math.abs(b[1] - top[1]) / 2), n }); } return; }
  if (view.z > 2.6) for (const s of layer.stickers) { const p = proj(at(s.lat, s.lon, 1.03)); if (!seen(p)) continue; const r = Math.min(19, 11 + view.z * 0.6), o = hits.find(h => Math.hypot(h.x - p[0], h.y - p[1]) < r * 1.8); o ? o.s.push(s) : hits.push({ x: p[0], y: p[1], r, s: [s] }); }
  for (const h of hits) { const s = h.s[0], r = h.r, n = h.s.reduce((a, b) => a + b.items.length + (b.news?.length || 0), 0);
    if (s.kind === 'strike' && !calm) { const p = (now / 1500 + s.lon + 360) % 1; cx.globalAlpha = (1 - p) * 0.8; cx.strokeStyle = '#ff2e3a'; cx.lineWidth = 2.5; cx.beginPath(); cx.ellipse(h.x, h.y + r, r * (1 + p * 2), r * (0.6 + p * 1.2), 0, 0, 7); cx.stroke(); cx.globalAlpha = 1; }
    cube(h.x, h.y, r, s.kind); if (n > 1) { cx.fillStyle = '#ffd23f'; cx.beginPath(); cx.arc(h.x + r + 3, h.y - r - 3, 10, 0, 7); cx.fill(); cx.fillStyle = '#0b1030'; cx.font = '13px "Lilita One",sans-serif'; cx.fillText(n, h.x + r + 3, h.y - r - 2.5); } label(s.name, h.x, h.y + r + 13, 15); put.push([h.x, h.y]); }
  for (const { d, g } of beacons) { const p = proj(at(d.lat, d.lon, 1.012 + g.userData.top * g.scale.x)); g.visible = !(view.z > 2.6 && put.slice(0, hits.length).some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 30)); if (!seen(p) || !g.visible) continue;
    hits.push({ x: p[0], y: p[1], r: 14, d }); if ((d.lvl > 1 || layer.sel === d.id || view.z > 2.2) && !put.some(q => Math.abs(q[0] - p[0]) < 62 && Math.abs(q[1] - p[1]) < 24)) { label(d.label, p[0], p[1] - 19, 15); put.push([p[0], p[1]]); } }
  if (show.planes) for (const p of layer.planes) { if (!p.now || p.size < 0.9) continue; const q = proj(at(p.now[0], p.now[1], 1.035)); if (!seen(q)) continue; hits.push({ x: q[0], y: q[1], r: 13, p }); if (view.z > 1.5 && p.call) label(p.call, q[0], q[1] + 19, 12); }
  // The live wire: a beat where the last hour's headlines point, a shock wave when one has just come in.
  const t = Date.now(), low = [];
  for (const s of layer.live) {
    const p = proj(at(s.lat, s.lon, 1.02)); if (!seen(p)) continue; const age = t - s.t, since = (t - (s.in || 0)) / 1000;
    if (view.z <= 2.6 && !low.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 16)) { low.push(p); cx.fillStyle = '#fff'; cx.fillRect(p[0] - 6, p[1] - 6, 12, 12); cx.fillStyle = '#e3121b'; cx.fillRect(p[0] - 4, p[1] - 4, 8, 8); hits.push({ x: p[0], y: p[1], r: 9, s: [s] }); }
    if (age < 36e5 && !calm) { const k = (now / 1300 + s.lon / 7 + 90) % 1; cx.globalAlpha = 1 - k; cx.strokeStyle = '#ff5d65'; cx.lineWidth = 3; cx.strokeRect(p[0] - 8 - k * 20, p[1] - 8 - k * 20, 16 + k * 40, 16 + k * 40); cx.globalAlpha = 1; }
    if (since >= 0 && since < 25) { if (!calm) for (const o of [0, 0.33, 0.66]) { const k = (since / 2.4 + o) % 1; cx.globalAlpha = (1 - k) * 0.9; cx.strokeStyle = o ? '#ffd23f' : '#fff'; cx.lineWidth = 5 * (1 - k) + 1; cx.beginPath(); cx.arc(p[0], p[1], 10 + k * 95, 0, 7); cx.stroke(); } cx.globalAlpha = 1; const y = p[1] - 46; cx.font = '15px "Lilita One",sans-serif'; const w = cx.measureText('JUST IN').width + 20; cx.fillStyle = '#e3121b'; cx.beginPath(); cx.roundRect(p[0] - w / 2, y - 13, w, 26, 6); cx.fill(); cx.fillStyle = '#fff'; cx.fillText('JUST IN', p[0], y + 1); }
  }
}
// A name tag at the feet of each leader.
function names() {
  cx.font = '15px "Lilita One",sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  for (const { l, g } of people) { if (!g.visible) continue; const p = proj(g.position.clone()); if (!seen(p)) continue; const t = l.name.split(' ').pop(), w = cx.measureText(t).width + 18, y = p[1] + 17; cx.fillStyle = l.color; cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.beginPath(); cx.roundRect(p[0] - w / 2, y - 12, w, 24, 6); cx.fill(); cx.stroke(); cx.fillStyle = '#fff'; cx.fillText(t, p[0], y + 1); }
}
function talk(now) {
  const i = Math.floor(now / 5000) % 3, { l, g } = people[i]; if (!show.leaders || layer.nukes || view.z < 2.4) return; const p = proj(Y.clone().multiplyScalar(18.5 * g.scale.x).applyQuaternion(g.quaternion).add(g.position)); if (!seen(p)) return;
  p[1] -= 6; const text = l.lines[Math.floor(now / 15000) % l.lines.length], rows = []; let row = ''; cx.font = '700 13px Nunito,sans-serif'; cx.textAlign = 'left'; cx.textBaseline = 'top';
  for (const w of text.split(' ')) { if (cx.measureText(row + w).width > 175) { rows.push(row.trim()); row = ''; } row += w + ' '; } rows.push(row.trim());
  const bw = 198, bh = rows.length * 17 + 35, x = Math.max(8, Math.min(W - bw - 8, p[0] - bw / 2)), y = Math.max(62, p[1] - bh - 12); cx.fillStyle = '#fff'; cx.shadowColor = 'rgba(0,0,0,.45)'; cx.shadowBlur = 16; cx.shadowOffsetY = 5; cx.beginPath(); cx.roundRect(x, y, bw, bh, 9); cx.moveTo(p[0] - 8, y + bh); cx.lineTo(p[0] + 8, y + bh); cx.lineTo(p[0], y + bh + 9); cx.fill(); cx.shadowColor = 'transparent';
  cx.fillStyle = l.color; cx.font = '13px "Lilita One",sans-serif'; cx.fillText(l.name.split(' ').pop() + ' (parody)', x + 11, y + 9); cx.fillStyle = '#0b1030'; cx.font = '700 13px Nunito,sans-serif'; rows.forEach((r, n) => cx.fillText(r, x + 11, y + 27 + n * 17));
}
function frame(now) {
  queued = false; if (!W) return;
  if (fly) { const p = Math.min(1, (now - fly.t) / 1300), e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2; view.lat = fly.a.lat + (fly.b.lat - fly.a.lat) * e; view.lon = fly.a.lon + fly.d * e; view.z = fly.a.z * (fly.b.z / fly.a.z) ** e; if (p === 1) fly = null; }
  else if (!calm && view.z < 1.25 && !ptrs.size && now - idle > 6000) view.lon += 0.03;
  const want = layer.nukes ? 1 : 0; lift = calm ? want : lift + (want - lift) * 0.08; place3D();
  const face = (g, s) => { const { ll, base } = g.userData; g.scale.setScalar(s); g.quaternion.copy(base); const v = cam.position.clone().sub(g.position).applyQuaternion(base.clone().invert()); g.rotateY(Math.atan2(v.x, v.z)); return ll; };
  // Lean the figures towards the viewer's upright so they never look toppled.
  const stand = g => { const u = Y.clone().applyQuaternion(g.quaternion), to = u.clone().lerp(new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1), 0.62).normalize(); g.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(u, to)); };
  people.forEach(({ g }, i) => { g.visible = show.leaders && !layer.nukes && view.z > 1.6; if (!g.visible) return; face(g, D * 0.0028); stand(g); if (!calm) { g.userData.head.rotation.y = Math.sin(now / 900 + i * 2) * 0.22; g.userData.arms[1].rotation.z = 0.25 + Math.sin(now / 260 + i) * 0.16; g.userData.arms[1].rotation.x = -0.9 + Math.sin(now / 420 + i) * 0.5; g.userData.arms[0].rotation.z = -0.12; } });
  towers.forEach(({ n, g }) => { g.visible = layer.nukes; if (g.visible) face(g, Math.min(0.036, D * 0.0105) * (layer.sel === n.id ? 1.18 : 1)); });
  beacons.forEach(({ d, g }) => { g.visible = !layer.nukes; if (!g.visible) return; face(g, Math.min(0.021, D * 0.0058) * (layer.sel === d.id ? 1.3 : 1)); if (!calm) { g.userData.cube.rotation.y = now / 900; } });
  missiles(now); fleet(now); cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); markers(now); names(); talk(now);
  if (gl) gl.render(scene, cam);
  // Drop the resolution once if the device cannot keep up.
  if (last && now - last < 400) slow = slow * 0.95 + (now - last) * 0.05; last = now; if (slow > 45 && dpr > 1) { dpr = 1; slow = 0; size(true); }
  if (!calm || fly || Math.abs(want - lift) > 0.01) kick();
}
export function kick() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
function size(keep) { const r = stage.getBoundingClientRect(); if (keep !== true) dpr = Math.min(2, devicePixelRatio || 1); box.w = W = r.width; box.h = H = r.height; over.width = W * dpr; over.height = H * dpr; if (gl) { gl.setPixelRatio(dpr); gl.setSize(W, H, false); } cam.aspect = W / H; D0 = 1 / Math.sin(Math.atan(0.86 * Math.tan(15 * RAD) * Math.min(W, H) / H)); kick(); }
new ResizeObserver(size).observe(stage);

/* ---------- INPUT ---------- */
const perPx = () => { const k = smooth(1.05, 3.4, view.z); return Math.max(0.1, D0 / view.z - (1 - k)) * Math.tan(15 * RAD) * 2 / H / RAD; };
export function touch() { fly = null; idle = performance.now(); view.lat = Math.max(-80, Math.min(84, view.lat)); view.z = Math.max(0.75, Math.min(16, view.z)); $('popup').hidden = true; kick(); }
function zoomBy(f, x = W / 2, y = H / 2) { const k = perPx() * (1 - 1 / f); view.lon += (x - W / 2) * k / Math.max(0.3, Math.cos(view.lat * RAD)); view.lat -= (y - H / 2) * k; view.z *= f; touch(); }
export function flyTo(lat, lon, z) { const d = ((lon - view.lon) % 360 + 540) % 360 - 180; fly = { a: { ...view }, b: { lat, z: Math.min(16, z) }, d, t: performance.now() }; idle = performance.now() + 2e4; $('popup').hidden = true; kick(); }
const ptrs = new Map(); let moved = 0, pinch = 0; const local = e => { const r = over.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, hitAt = p => hits.find(h => Math.hypot(h.x - p[0], h.y - p[1]) < h.r + 7);
over.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(-Math.max(-120, Math.min(120, e.deltaMode ? e.deltaY * 30 : e.deltaY)) * 0.0024), ...local(e)); }, { passive: false });
over.addEventListener('pointerdown', e => { over.setPointerCapture(e.pointerId); if (!ptrs.size) moved = 0; ptrs.set(e.pointerId, local(e)); pinch = 0; fly = null; });
over.addEventListener('pointermove', e => { const p = local(e), o = ptrs.get(e.pointerId); if (!o) { over.style.cursor = hitAt(p) ? 'pointer' : ''; return; } ptrs.set(e.pointerId, p); moved += Math.hypot(p[0] - o[0], p[1] - o[1]);
  if (ptrs.size === 2) { moved = 99; const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomBy(d / pinch); pinch = d; } else if (moved > 5) { const k = perPx(); view.lon -= (p[0] - o[0]) * k / Math.max(0.3, Math.cos(view.lat * RAD)); view.lat += (p[1] - o[1]) * k; touch(); } });
const up = e => { const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId); pinch = 0; if (e.type === 'pointerup' && p && moved <= 5) { const h = hitAt(p); h ? pick(h) : touch(); } };
over.addEventListener('pointerup', up); over.addEventListener('pointercancel', up);
over.addEventListener('keydown', e => { const s = 8 / view.z, k = { ArrowLeft: [0, -s], ArrowRight: [0, s], ArrowUp: [s, 0], ArrowDown: [-s, 0] }[e.key]; if (k) { view.lat += k[0]; view.lon += k[1]; } else if (e.key === '+' || e.key === '=') view.z *= 1.3; else if (e.key === '-') view.z /= 1.3; else return; e.preventDefault(); touch(); });
$('zIn').onclick = () => zoomBy(1.6); $('zOut').onclick = () => zoomBy(1 / 1.6);
if (gl) Promise.all([new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'land.png'; }), fetch('borders.json').then(r => r.json()).catch(() => [])]).then(([i, b]) => { buildGlobe(i, b); stage.classList.add('ready'); window.livestrike = { view, layer, hits: () => hits, box }; kick(); });
