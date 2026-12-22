// The landing's 3D scene: a sheet of points that bends from a curved ribbon into a terrain, a light with a lens streak,
// seven glowing point objects (one per agent and one spare), then a framed plane, towers of cubes that rise, a network
// that links them, and a floor of tiles seen from above. Everything is driven by one number, the scroll progress p (0..1),
// plus a slow drift in time. Colours are the cover video's blues, drawn as ink on white.
import * as THREE from 'three'

// Raw values: the shaders write them straight to the screen.
const ink = (hex: number) => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace)
const ICE = ink(0x0b2fb0) // deep blue: objects, towers, frame
const CYAN = ink(0x2f7bff) // electric blue: terrain and floor
const BLUE = ink(0x1f5eff)

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

// Points with soft round sprites, additive, sized in world units.
const POINT_VS = `
attribute float aSize; attribute float aAlpha; attribute float aLevel;
uniform float uPx; uniform float uOpacity; uniform float uTime; uniform float uMix; uniform float uTerrain; uniform float uGrow;
varying float vA;
void main(){
  vec3 p = position; float soft = 1.;
  if (uTerrain > .5) {
    float u = position.x, v = position.z;
    // Hero: a curved ribbon that dips under the objects and climbs at both sides.
    float rx = (u - .5) * 30., rz = 1.2 - v * 6.5;
    float ry = .05*(rx-.6)*(rx-.6) + .28 - 2.1*pow(1.-v, 1.6) + .16*sin(rx*.35 + v*5. + uTime*.3);
    // Later: ridged hills inside the frame.
    float lx = (u - .5) * 14., lz = 2.8 - v * 11.;
    vec2 q = vec2(lx, lz + 1.6);
    float r1 = 1. - abs(sin(q.x*.55 + q.y*.35 + uTime*.05)); float r2 = 1. - abs(sin(q.x*.9 - q.y*.7 + 1.3)); float r3 = 1. - abs(sin(q.x*1.7 + q.y*1.3 + uTime*.08));
    float hill = pow(r1, 2.5)*.8 + pow(r2, 3.)*.5 + pow(r3, 4.)*.16;
    float edge = smoothstep(6.3, 3.5, abs(lx)) * smoothstep(4.4, 1.5, abs(lz + 1.6));
    float ly = -1.6 + (hill * 1.3 + .12*sin(q.x*3.1+q.y*2.3)) * edge;
    soft = mix(.35 + .4*v, smoothstep(7., 4.6, abs(lx)) * smoothstep(5.5, 3.2, abs(lz + 2.7)) * (.5 + hill*1.5), uMix);
    p = vec3(mix(rx, lx, uMix), mix(ry, ly, uMix), mix(rz, lz, uMix));
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uPx / max(.1, -mv.z);
  float fade = smoothstep(46., 8., -mv.z);
  vA = soft * aAlpha * uOpacity * fade * step(aLevel, uGrow);
}`
const POINT_FS = `
uniform vec3 uColor; varying float vA;
void main(){ float d = length(gl_PointCoord-.5); float a = smoothstep(.5,.05,d); if (a*vA < .004) discard; gl_FragColor = vec4(uColor, a*vA); }`

const LINE_VS = `
attribute float aLevel; attribute float aAlpha; uniform float uGrow; uniform float uOpacity; varying float vA;
void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; vA = uOpacity*aAlpha*step(aLevel,uGrow)*smoothstep(56.,6.,-mv.z); }`
const LINE_FS = `uniform vec3 uColor; varying float vA; void main(){ if (vA<.003) discard; gl_FragColor = vec4(uColor, vA); }`

function pointsMat(color: THREE.Color, extra: Record<string, THREE.IUniform> = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: POINT_VS, fragmentShader: POINT_FS, transparent: true, depthWrite: false, blending: THREE.NormalBlending,
    uniforms: { uColor: { value: color }, uPx: { value: 1 }, uOpacity: { value: 1 }, uTime: { value: 0 }, uMix: { value: 0 }, uTerrain: { value: 0 }, uGrow: { value: 99 }, ...extra },
  })
}
function lineMat(color: THREE.Color) {
  return new THREE.ShaderMaterial({ vertexShader: LINE_VS, fragmentShader: LINE_FS, transparent: true, depthWrite: false, blending: THREE.NormalBlending,
    uniforms: { uColor: { value: color }, uOpacity: { value: 0 }, uGrow: { value: 99 } } })
}
function cloud(pos: number[], size: number | ((i: number) => number), alpha: number | ((i: number) => number), level?: number[]) {
  const n = pos.length / 3, g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('aSize', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, i) => (typeof size === 'number' ? size : size(i))), 1))
  g.setAttribute('aAlpha', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, i) => (typeof alpha === 'number' ? alpha : alpha(i))), 1))
  g.setAttribute('aLevel', new THREE.Float32BufferAttribute(level ?? new Array(n).fill(0), 1))
  return g
}
const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 } })()

// The seven objects, each a small cloud of points.
function shape(kind: number): number[] {
  const p: number[] = []
  const add = (x: number, y: number, z: number) => p.push(x, y, z)
  if (kind === 0) { for (let i = 0; i < 700; i++) { const y = 1 - (i / 699) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; add(Math.cos(a) * r * .42, y * .42, Math.sin(a) * r * .42) } }
  else if (kind === 1) { for (let i = 0; i < 520; i++) { const t = (i / 520) * Math.PI * 2, q = 2, r = 3; const x = Math.cos(q * t) * (r + Math.cos(r * t)), y = Math.sin(q * t) * (r + Math.cos(r * t)), z = Math.sin(r * t); add(x * .085 + (rnd() - .5) * .03, y * .085, z * .085) } }
  else if (kind === 2) { for (let i = 0; i < 900; i++) { const arm = i % 2, t = rnd() * 3.2, a = t * 2.2 + arm * Math.PI, r = t * .16; add(Math.cos(a) * r + (rnd() - .5) * .05, (rnd() - .5) * .03, Math.sin(a) * r * .55 + (rnd() - .5) * .05) } }
  else if (kind === 3) { for (let i = 0; i < 240; i++) { const a = (i / 240) * Math.PI * 10; add(Math.cos(a) * .12, (i / 240) * .5 - .25, Math.sin(a) * .12) } }
  else if (kind === 4) { for (let r = 0; r < 14; r++) for (let i = 0; i < 90; i++) add((i / 89 - .5) * .74, (r / 13 - .5) * .6 + Math.sin(i * .14 + r * .5) * .006, Math.sin(i * .07 + r * .3) * .09) }
  else if (kind === 5) { for (let i = 0; i < 700; i++) { const a = rnd() * Math.PI * 2, b = rnd() * Math.PI * 2, R = .36, r = .12; add((R + r * Math.cos(b)) * Math.cos(a), r * Math.sin(b) * .8, (R + r * Math.cos(b)) * Math.sin(a) * .55) } }
  else { for (let i = 0; i < 520; i++) { const a = rnd() * Math.PI * 2, r = .18 + rnd() * .06; add(Math.cos(a) * r, (rnd() - .5) * .06, Math.sin(a) * r) } }
  return p
}

// Where the objects sit, and the label each carries in the agents chapter.
// `mid` is where they gather once the camera pulls back; `big` is the size on the opening screen.
export const OBJECTS: { at: [number, number, number]; mid: [number, number, number]; kind: number; big?: number; label: [string, string] | null }[] = [
  { at: [-2.64, 1.1, 0], mid: [-0.5, 0.95, 0], kind: 1, big: 1.55, label: null },
  { at: [-1.12, 1.18, 0], mid: [0.25, 1.15, 0], kind: 0, label: ['MARKETS', '市场'] },
  { at: [2.3, 0.88, 0.1], mid: [2.3, 1.0, 0.1], kind: 3, label: ['CODE', '代码'] },
  { at: [0.2, 1.43, -0.1], mid: [3.3, 0.95, -0.1], kind: 4, big: 2.4, label: ['LAUNCH', '发行'] },
  { at: [4.4, 1.0, -0.2], mid: [5.5, 0.95, -0.2], kind: 5, label: ['WRITING', '写作'] },
  { at: [-2.75, 0.5, 0.4], mid: [0.9, 0.2, 0.8], kind: 2, big: 2.1, label: ['GENERAL', '通用'] },
  { at: [3.3, 1.5, -0.4], mid: [0.7, 1.75, -0.4], kind: 6, label: ['QUANTUM', '量子'] },
]

type Key = { p: number; pos: [number, number, number]; look: [number, number, number]; fov: number }
// Camera path through the chapters (desktop); phones pull back and widen.
const KEYS: Key[] = [
  { p: 0.0, pos: [0.4, -0.35, 9.0], look: [0.6, 1.05, 0], fov: 42 },
  { p: 0.15, pos: [-0.6, 0.9, 9.6], look: [0.4, 0.75, 0], fov: 42 },
  { p: 0.37, pos: [-0.3, 2.6, 13.0], look: [0.4, 0.4, 0], fov: 42 },
  { p: 0.48, pos: [-0.6, 3.5, 12.4], look: [0.5, 0.15, 0], fov: 41 },
  { p: 0.59, pos: [-0.5, 5.0, 12.8], look: [0.6, -0.35, -1], fov: 40 },
  { p: 0.7, pos: [1.3, 5.2, 10.6], look: [0.3, -0.35, -1], fov: 40 },
  { p: 0.8, pos: [1.6, 8.2, 8.0], look: [0.3, -1.0, -0.9], fov: 42 },
  { p: 0.9, pos: [2.2, 13.5, 0.6], look: [2.2, -1.5, -0.6], fov: 44 },
  { p: 1.0, pos: [2.2, 14.5, 0.6], look: [2.2, -1.5, -0.6], fov: 44 },
]

export class Scene {
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200)
  p = 0
  shown = 0
  mats: THREE.ShaderMaterial[] = []
  terrainMat: THREE.ShaderMaterial
  objMats: THREE.ShaderMaterial[] = []
  objGroups: THREE.Points[] = []
  halos: THREE.SpriteMaterial[] = []
  frameMat: THREE.ShaderMaterial
  tileMat: THREE.ShaderMaterial
  towerMat: THREE.ShaderMaterial
  towerPtsMat: THREE.ShaderMaterial
  netMat: THREE.ShaderMaterial
  flare: THREE.Group
  narrow = false
  private raf = 0
  private start = performance.now()
  private still: boolean
  onFrame?: (labels: { x: number; y: number; on: number }[]) => void

  constructor(canvas: HTMLCanvasElement, still: boolean) {
    this.still = still
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0x000000, 0)
    this.scene.fog = null

    // The sheet of points.
    const tp: number[] = [], COLS = 260, ROWS = 130
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) tp.push(i / (COLS - 1), 0, j / (ROWS - 1))
    this.terrainMat = pointsMat(CYAN, { uTerrain: { value: 1 } })
    this.scene.add(new THREE.Points(cloud(tp, 0.034, (i) => .3 + .3 * ((i * 7919) % 13) / 13), this.terrainMat))

    // The objects, each with a faint halo of its own.
    for (const o of OBJECTS) {
      const m = pointsMat(ICE)
      const pts = new THREE.Points(cloud(shape(o.kind).map((v) => v * 0.48), 0.034, 0.95), m)
      pts.position.set(...o.at)
      this.scene.add(pts); this.objMats.push(m); this.objGroups.push(pts)
    }

    // The light: a core, a wide glow and a horizontal streak.
    this.flare = new THREE.Group()
    const glowTex = (w: number, h: number, stops: [number, string][]) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h
      const g = c.getContext('2d')!, gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
      for (const [s, col] of stops) gr.addColorStop(s, col)
      g.fillStyle = gr; g.fillRect(0, 0, w, h)
      return new THREE.CanvasTexture(c)
    }
    const sprite = (tex: THREE.Texture, sx: number, sy: number, op: number) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.NormalBlending, opacity: op }))
      s.scale.set(sx, sy, 1); return s
    }
    const round = glowTex(256, 256, [[0, 'rgba(31,94,255,1)'], [0.08, 'rgba(47,123,255,.9)'], [0.25, 'rgba(80,165,255,.38)'], [0.6, 'rgba(120,200,255,.12)'], [1, 'rgba(160,220,255,0)']])
    this.flare.add(sprite(round, 1.5, 1.5, 0.9), sprite(round, 6, 6, 0.22), sprite(round, 9, 0.1, 0.6))
    this.flare.position.set(1.0, 1.4, -0.6)
    this.scene.add(this.flare)
    // A soft glow behind each object.
    this.objGroups.forEach((g) => { const h = sprite(round, 1.1, 1.1, .16); g.add(h); this.halos.push(h.material as THREE.SpriteMaterial) })

    // A framed plane with corner marks, and a floor of tiles that runs off into the distance.
    const seg = (out: number[], a: number[], b: number[]) => out.push(...a, ...b)
    const fr: number[] = [], S = 6.2, Y = -1.6, Z = -1.6, c = 1.1
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const x = sx * S, z = Z + sz * S * .72
      seg(fr, [x, Y, z], [x - sx * c, Y, z]); seg(fr, [x, Y, z], [x, Y, z - sz * c])
    }
    const box = [[-S, -S * .72], [S, -S * .72], [S, S * .72], [-S, S * .72]]
    for (let i = 0; i < 4; i++) { const a = box[i], b = box[(i + 1) % 4]; seg(fr, [a[0] * .97, Y, Z + a[1] * .97], [b[0] * .97, Y, Z + b[1] * .97]) }
    const frameG = new THREE.BufferGeometry(); frameG.setAttribute('position', new THREE.Float32BufferAttribute(fr, 3))
    frameG.setAttribute('aLevel', new THREE.Float32BufferAttribute(new Array(fr.length / 3).fill(0), 1))
    frameG.setAttribute('aAlpha', new THREE.Float32BufferAttribute(fr.map((_, i) => (i < 48 ? 1 : .45)).filter((_, i) => i % 3 === 0), 1))
    this.frameMat = lineMat(ICE)
    this.scene.add(new THREE.LineSegments(frameG, this.frameMat))

    const tl: number[] = [], T = 5.2, gap = .35
    for (let gx = -6; gx <= 6; gx++) for (let gz = -7; gz <= 4; gz++) {
      const x0 = gx * T, z0 = gz * T - 1.6, x1 = x0 + T - gap, z1 = z0 + T - gap, y = -1.75
      seg(tl, [x0, y, z0], [x1, y, z0]); seg(tl, [x1, y, z0], [x1, y, z1]); seg(tl, [x1, y, z1], [x0, y, z1]); seg(tl, [x0, y, z1], [x0, y, z0])
    }
    const tileG = new THREE.BufferGeometry(); tileG.setAttribute('position', new THREE.Float32BufferAttribute(tl, 3))
    tileG.setAttribute('aLevel', new THREE.Float32BufferAttribute(new Array(tl.length / 3).fill(0), 1))
    tileG.setAttribute('aAlpha', new THREE.Float32BufferAttribute(new Array(tl.length / 3).fill(.32), 1))
    this.tileMat = lineMat(CYAN)
    this.scene.add(new THREE.LineSegments(tileG, this.tileMat))

    // Towers of wire cubes that rise level by level, with a point at every corner.
    const tw: number[] = [], lv: number[] = [], al: number[] = [], cp: number[] = [], cl: number[] = []
    const cube = (x: number, y: number, z: number, s: number, level: number) => {
      const v = [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1], [0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]].map(([a, b, d]) => [x + a * s, y + b * s, z + d * s])
      for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) { tw.push(...v[a], ...v[b]); lv.push(level, level); al.push(.55, .55) }
      for (const q of v) { cp.push(...q); cl.push(level) }
    }
    const spots: [number, number, number][] = [], CLUSTERS = [[-1.6, -3.0], [1.0, -3.4], [2.7, -3.1], [4.5, -2.4], [2.6, 0.1], [-2.4, 1.6]]
    for (let k = 0; k < 64; k++) {
      const c0 = CLUSTERS[k % CLUSTERS.length], cluster = [c0[0] + Math.round((rnd() - .5) * 5) * .25, c0[1] + Math.round((rnd() - .5) * 4) * .25]
      const h = 1 + Math.floor(rnd() * 5), s = .25
      spots.push([cluster[0], -1.55 + h * s, cluster[1]])
      for (let l = 0; l < h; l++) cube(cluster[0], -1.55 + l * s, cluster[1], s, l)
    }
    const towerG = new THREE.BufferGeometry(); towerG.setAttribute('position', new THREE.Float32BufferAttribute(tw, 3))
    towerG.setAttribute('aLevel', new THREE.Float32BufferAttribute(lv, 1)); towerG.setAttribute('aAlpha', new THREE.Float32BufferAttribute(al, 1))
    this.towerMat = lineMat(ICE)
    this.scene.add(new THREE.LineSegments(towerG, this.towerMat))
    this.towerPtsMat = pointsMat(ICE)
    this.scene.add(new THREE.Points(cloud(cp, .05, .9, cl), this.towerPtsMat))

    // The network: dotted arcs from each object to nearby towers.
    const nt: number[] = []
    const arc = (a: number[], b: number[]) => { const n = 26, lift = .35 + Math.hypot(a[0] - b[0], a[2] - b[2]) * .12; for (let i = 1; i < n; i++) { const u = i / n; nt.push(lerp(a[0], b[0], u), lerp(a[1], b[1], u) + Math.sin(u * Math.PI) * lift, lerp(a[2], b[2], u)) } }
    OBJECTS.forEach((o, i) => { for (let k = 0; k < 3; k++) arc([o.mid[0], -0.35 + i * .04, o.mid[2] * 2.2 - 1.6], spots[(i + k * 7) % spots.length]) })
    for (let k = 0; k < 8; k++) arc(spots[k], spots[(k * 3 + 11) % spots.length])
    this.netMat = pointsMat(BLUE.clone().lerp(ICE, .8))
    this.scene.add(new THREE.Points(cloud(nt, .062, (i) => .5 + .5 * ((i * 31) % 7) / 7), this.netMat))

    this.mats = [this.terrainMat, ...this.objMats, this.towerPtsMat, this.netMat]
  }

  resize(w: number, h: number) {
    this.narrow = w < 700
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75)
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    for (const m of this.mats) m.uniforms.uPx.value = h * dpr * 0.9
    this.camera.updateProjectionMatrix()
    this.draw()
  }

  setProgress(p: number) { this.p = p; if (this.still) this.draw() }

  run() {
    if (this.still) { this.draw(); return }
    const loop = () => { this.draw(); this.raf = requestAnimationFrame(loop) }
    cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(loop)
  }
  pause() { cancelAnimationFrame(this.raf) }

  draw() {
    const t = this.still ? 0 : (performance.now() - this.start) / 1000
    // Ease toward the scroll position so the camera glides.
    this.shown += (this.p - this.shown) * (this.still ? 1 : 0.085)
    const p = this.shown
    let a = KEYS[0], b = KEYS[KEYS.length - 1]
    for (let i = 0; i < KEYS.length - 1; i++) if (p >= KEYS[i].p && p <= KEYS[i + 1].p) { a = KEYS[i]; b = KEYS[i + 1]; break }
    const k = smooth(0, 1, (p - a.p) / Math.max(1e-6, b.p - a.p))
    const back = this.narrow ? lerp(1.55, 1.75, smooth(0.3, 0.55, p)) : 1
    const pos = a.pos.map((v, i) => lerp(v, b.pos[i], k) * (i === 0 ? 1 : 1)) as [number, number, number]
    const look = a.look.map((v, i) => lerp(v, b.look[i], k))
    const dir = new THREE.Vector3(pos[0] - look[0], pos[1] - look[1], pos[2] - look[2]).multiplyScalar(back)
    this.camera.position.set(look[0] + dir.x + Math.sin(t * .15) * .15, look[1] + dir.y + Math.sin(t * .11) * .06, look[2] + dir.z)
    this.camera.fov = lerp(a.fov, b.fov, k) + (this.narrow ? 6 : 0)
    this.camera.updateProjectionMatrix()
    this.camera.lookAt(look[0] + (this.narrow ? 0 : 0), look[1], look[2])

    for (const m of this.mats) m.uniforms.uTime.value = t
    this.terrainMat.uniforms.uMix.value = smooth(0.06, 0.34, p)
    this.terrainMat.uniforms.uOpacity.value = (1 + smooth(0.2, 0.4, p) * 1.3) * (1 - smooth(0.7, 0.8, p) * 0.7) * (1 - smooth(0.83, 0.9, p))
    // Objects drift and spin; later they settle down onto the plane and shrink a little.
    const settle = smooth(0.5, 0.72, p), gather = smooth(0.03, 0.26, p)
    this.objGroups.forEach((g, i) => {
      const o = OBJECTS[i]
      g.rotation.y = t * (0.25 + i * 0.04) + i
      g.rotation.x = Math.sin(t * .3 + i) * .25
      const q = o.at.map((v, j) => lerp(v, o.mid[j], gather)); q[0] = lerp(q[0], (q[0] - .6) * .82 + .6, settle)
      if (this.narrow) q[0] = (q[0] - 0.6) * 0.62 + 0.6
      g.position.set(q[0], lerp(q[1], -0.35 + i * .04, settle) + Math.sin(t * .6 + i * 1.7) * .05, q[2] * lerp(1, 2.2, settle) - settle * 1.6)
      g.scale.setScalar(lerp(1.2, 1.5, settle) * lerp(o.big ?? 1, 1, gather))
      if (o.kind === 4) g.rotation.y = Math.sin(t * .3) * .35
      this.objMats[i].uniforms.uOpacity.value = 1 - smooth(0.85, 0.93, p); this.halos[i].opacity = .16 * (1 - smooth(0.85, 0.93, p))
    })
    const far = smooth(0.2, 0.6, p)
    this.flare.position.set(lerp(1.0, 0.7, far), lerp(1.4, 0.2, far), lerp(-0.6, -9, far)); this.flare.scale.setScalar(lerp(1, 1.7, far))
    this.flare.visible = p < 0.86
    ;(this.flare.children as THREE.Sprite[]).forEach((s) => { (s.material as THREE.SpriteMaterial).opacity = (s.scale.y < 1 ? .6 : s.scale.x > 5 ? .3 : .75) * (1 - smooth(0.72, 0.8, p)) })
    this.frameMat.uniforms.uOpacity.value = smooth(0.34, 0.48, p) * (1 - smooth(0.84, 0.9, p))
    this.tileMat.uniforms.uOpacity.value = smooth(0.34, 0.5, p) * (0.6 + smooth(0.75, 0.9, p) * 0.2) * (1 - smooth(0.87, 0.92, p))
    const grow = smooth(0.62, 0.74, p) * 8
    this.towerMat.uniforms.uGrow.value = grow - 0.5; this.towerMat.uniforms.uOpacity.value = smooth(0.62, 0.66, p) * (1 - smooth(0.85, 0.93, p))
    this.towerPtsMat.uniforms.uGrow.value = grow - 0.5; this.towerPtsMat.uniforms.uOpacity.value = this.towerMat.uniforms.uOpacity.value
    this.netMat.uniforms.uOpacity.value = smooth(0.68, 0.76, p) * (1 - smooth(0.84, 0.89, p))

    this.renderer.render(this.scene, this.camera)

    if (this.onFrame) {
      const on = smooth(0.31, 0.35, p) * (1 - smooth(0.44, 0.49, p))
      const w = this.renderer.domElement.clientWidth, h = this.renderer.domElement.clientHeight
      this.onFrame(this.objGroups.map((g) => { const v = g.position.clone().project(this.camera); return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, on } }))
    }
  }

  dispose() { this.pause(); this.renderer.dispose() }
}
