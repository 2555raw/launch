// The portrait and headline as a dot screen, and what becomes of them down the page. Every dot flies in from a loose cloud
// to its place on load and steps aside for the pointer. On scroll the headline scatters while the portrait drifts to the
// middle, fainter, above the sheet of points; in the agents chapter part of it streams out and forms the six agents'
// names, before all of it fades. Positions are CSS pixels of the canvas, read from the page's own layout.
import * as THREE from 'three'

const VS = `
attribute vec2 aFrom; attribute vec2 aMid; attribute vec2 aGo;
attribute vec4 aDot; // cell, brightness, delay, kind: 0 headline, 1 portrait, 2 a name
uniform vec2 uSize; uniform vec2 uMouse; uniform float uHover; uniform float uDpr; uniform float uIn; uniform float uOut; uniform float uSplit; uniform float uGone; uniform float uLeave;
uniform float uTime; uniform vec2 uBand; uniform float uSmall;
varying float vL; varying float vA;
float ease(float x) { x = clamp(x, 0., 1.); return x * x * (3. - 2. * x); }
void main(){
  float z = aDot.z, kind = aDot.w;
  float k = clamp((uIn / 1.9 - z * .42) / .58, 0., 1.); k = 1. - pow(1. - k, 3.);
  vec2 loose = aFrom + vec2(sin(uTime * 1.7 + z * 40.), cos(uTime * 1.4 + z * 31.)) * 14.;
  vec2 p = mix(loose, position.xy, k);
  float a = clamp(uIn * 2.5, 0., 1.), size = 1., l = aDot.y;
  if (kind < .5) {
    float o = clamp(uOut * 1.5 - z * .5, 0., 1.);
    p += (aFrom - position.xy) * o * o * .8 + vec2(0., 120.) * o * o;
    a *= 1. - o;
  } else if (kind < 1.5) {
    float m = ease(uOut * 1.4 - z * .4);
    p = mix(p, aMid, m) + vec2(0., -sin(m * 3.1416) * 60. * (z - .5));
    // Some of the portrait leaves for the names; the rest stays, a little loose.
    float s = ease(uSplit * 1.3 - z * .3);
    p = mix(p, aGo, s) + vec2(sin(uTime * .9 + z * 50.), cos(uTime * .7 + z * 70.)) * 3. * m;
    size = mix(1., uSmall, m); a *= mix(1., .72, m);
    float at = (position.x + position.y * .25 - uBand.x) / uBand.y, b = fract(uTime / 6.) * 2.4 - .7;
    l += l * .5 * exp(-pow((at - b) / .13, 2.)) * (1. - m);
  } else {
    // Each dot sets off at its own moment and curves in, so a name gathers over a while instead of all at once.
    float s = ease(uSplit * 2.4 - z * 1.4);
    vec2 go = position.xy - aMid, side = vec2(-go.y, go.x) * .35 * (z - .5);
    p = mix(aMid, position.xy, s) + side * sin(s * 3.1416) + vec2(sin(uTime + z * 60.), cos(uTime * 1.2 + z * 80.)) * 9. * (1. - s);
    // Once in place it keeps breathing a little, and some dots glint.
    p += vec2(sin(uTime * 1.3 + z * 40.), cos(uTime * 1.1 + z * 55.)) * .35 * s;
    l = max(l, .78) * (.94 + .12 * pow(.5 + .5 * sin(uTime * 2.2 + z * 97.), 6.));
    a *= smoothstep(0., .35, s);
    // Leaving: the dots lift off one after another and drift away as they fade.
    float lv = ease(uLeave * 2. - z);
    p += vec2((z - .5) * 220. + sin(z * 31.) * 60., -70. - z * 120.) * lv * lv;
    a *= 1. - lv;
  }
  if (kind < 1.5) a *= 1. - uGone;
  vec2 d = p - uMouse; float f = exp(-dot(d, d) / 5200.) * uHover * k * (1. - uOut);
  p += d / 72. * f * 13.;
  p += (uMouse / uSize - .5) * -10. * uHover * float(kind > .5 && kind < 1.5) * (1. - uOut);
  l = clamp(l * mix(.75, 1., k) + f * .25, 0., 1.);
  vL = l; vA = a;
  gl_Position = vec4(p.x / uSize.x * 2. - 1., 1. - p.y / uSize.y * 2., 0., 1.);
  gl_PointSize = max(1.2, aDot.x * size * uDpr * (.36 + .84 * sqrt(l)));
}`
const FS = `
varying float vL; varying float vA;
vec3 ramp(float l){ vec3 a = vec3(.05,.14,.42), b = vec3(.16,.40,1.), c = vec3(.52,.80,1.), d = vec3(.91,.98,1.); return l < .3 ? mix(a,b,l/.3) : l < .65 ? mix(b,c,(l-.3)/.35) : mix(c,d,(l-.65)/.35); }
void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .4, d) * vA; if (a < .01) discard; gl_FragColor = vec4(ramp(vL), a); }`

type Rect = { x: number; y: number; w: number; h: number }
type Line = { text: string; x: number; base: number; font: string; spacing: string; size: number }
/** `face` and `lines` are where the page put the portrait and headline; `mid` is the portrait's box further down, `names` the agents' names (x is their centre). */
export type HeroLayout = { face: Rect; lines: Line[]; mid: Rect; names: { text: string; x: number; y: number; font: string; size: number }[] }
const ramp01 = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

export class HeroDots {
  geometry = new THREE.BufferGeometry()
  material = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false,
    uniforms: { uSize: { value: new THREE.Vector2(1, 1) }, uMouse: { value: new THREE.Vector2(-999, -999) }, uHover: { value: 0 }, uDpr: { value: 1 }, uIn: { value: 0 }, uOut: { value: 0 }, uSplit: { value: 0 }, uLeave: { value: 0 }, uGone: { value: 0 }, uTime: { value: 0 }, uBand: { value: new THREE.Vector2(0, 1) }, uSmall: { value: 1 } } })
  points = new THREE.Points(this.geometry, this.material)
  hover = 0
  private since = -1

  constructor() { this.points.frustumCulled = false; this.points.renderOrder = 10; this.points.visible = false }

  build(img: HTMLImageElement, l: HeroLayout, w: number, h: number, dpr: number) {
    const pos: number[] = [], from: number[] = [], mid: number[] = [], go: number[] = [], dot: number[] = []
    let seed = 11
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    const cloud = (cx: number, cy: number, spread: number) => { const a = rnd() * Math.PI * 2, r = spread * (.25 + Math.pow(rnd(), .6)); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * .8] }
    const add = (x: number, y: number, f: number[], m: number[], g: number[], cell: number, lum: number, kind: number) => { pos.push(x, y, 0); from.push(...f); mid.push(...m); go.push(...g); dot.push(cell, lum, rnd(), kind) }
    // Averages a drawing over each hexagonal cell and hands back the ones with any light in them.
    const sample = (c: HTMLCanvasElement, cols: number, each: (u: number, v: number, lum: number) => void) => {
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, s = c.width / cols, rh = s * .8660254
      for (let r = 0; (r + .5) * rh < c.height; r++) for (let k = 0; k < cols; k++) {
        const x = (k + .25 + (r % 2) * .5) * s, y = (r + .5) * rh
        let sum = 0, n = 0
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const u = Math.round(x + i * s * .3), v = Math.round(y + j * s * .3); if (u >= 0 && v >= 0 && u < c.width && v < c.height) { const q = (v * c.width + u) * 4; sum += (d[q] * .4 + d[q + 1] * .4 + d[q + 2] * .2) / 255 * (d[q + 3] / 255); n++ } }
        each(x / c.width, y / c.height, n ? sum / n : 0)
      }
    }
    const sheet = (a: number, b: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(a)); c.height = Math.max(1, Math.round(b)); return c }

    // The names first, so the portrait knows where to send its dots.
    const named: [number, number][] = []
    for (const n of l.names) {
      const k = 3, g0 = sheet(1, 1).getContext('2d')!
      g0.font = n.font; const tw = g0.measureText(n.text).width + n.text.length * 2.5 + n.size * .6
      const cv = sheet(tw * k, n.size * 1.4 * k), g = cv.getContext('2d')!, cell = Math.max(1.5, n.size / 15)
      g.scale(k, k); g.font = n.font; g.letterSpacing = '2px'; g.fillStyle = '#fff'; g.fillText(n.text, n.size * .15, n.size * 1.05)
      const cw = cv.width / k, ch = cv.height / k, x0 = n.x - cw / 2, y0 = n.y - ch / 2
      sample(cv, Math.round(cw / cell), (u, v, lum) => {
        if (lum < .3) return
        const x = x0 + u * cw, y = y0 + v * ch
        named.push([x, y])
        // A name dot rises from somewhere inside the portrait's resting box.
        add(x, y, [x, y], [l.mid.x + (.3 + .4 * rnd()) * l.mid.w, l.mid.y + (.25 + .5 * rnd()) * l.mid.h], [x, y], cell, Math.min(1, .3 + lum * .75), 2)
      })
    }

    const f = l.face, cols = Math.round(Math.min(168, Math.max(96, f.w / 4.6))), fc = sheet(cols * 4, cols * 4)
    fc.getContext('2d')!.drawImage(img, 0, 0, fc.width, fc.height)
    sample(fc, cols, (u, v, raw) => {
      const t = Math.min(1, Math.max(0, (raw - .04) * 1.12))
      const lum = (.76 * Math.pow(t, 1.4) + .1 * ramp01(.1, .3, t)) * (1 - ramp01(.86, .99, v)) * ramp01(0, .04, u) * (1 - ramp01(.96, 1, u))
      if (lum <= .035) return
      const m = [l.mid.x + u * l.mid.w, l.mid.y + v * l.mid.h]
      const leaves = named.length && rnd() < .45 ? named[Math.floor(rnd() * named.length)] : null
      const g = leaves ? [m[0] + (leaves[0] - m[0]) * (.15 + .8 * rnd()) + (rnd() - .5) * 14, m[1] + (leaves[1] - m[1]) * (.15 + .8 * rnd()) + (rnd() - .5) * 14] : m
      add(f.x + u * f.w, f.y + v * f.h, cloud(f.x + f.w / 2, f.y + f.h * .45, f.w * .85), m, g, f.w / cols, lum, 1)
    })
    for (const line of l.lines) {
      const k = 3, cv = sheet(line.size * line.text.length * 1.15 * k, line.size * 1.5 * k), g = cv.getContext('2d')!, cell = Math.max(2, line.size / 29)
      g.scale(k, k); g.font = line.font; g.letterSpacing = line.spacing
      if ('fontStretch' in g) (g as unknown as { fontStretch: string }).fontStretch = 'expanded'
      g.fillStyle = '#fff'; g.fillText(line.text, 0, line.size * 1.1)
      const cw = cv.width / k, ch = cv.height / k, wide = Math.min(cw, w)
      sample(cv, Math.round(cw / cell), (u, v, lum) => {
        if (lum <= .16) return
        const x = line.x + u * cw, y = line.base - line.size * 1.1 + v * ch
        add(x, y, cloud(line.x + wide * .4, line.base - line.size * .3, wide * .6), [x, y], [x, y], cell, Math.min(1, .25 + lum * .75), 0)
      })
    }
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    this.geometry.setAttribute('aFrom', new THREE.Float32BufferAttribute(from, 2))
    this.geometry.setAttribute('aMid', new THREE.Float32BufferAttribute(mid, 2))
    this.geometry.setAttribute('aGo', new THREE.Float32BufferAttribute(go, 2))
    this.geometry.setAttribute('aDot', new THREE.Float32BufferAttribute(dot, 4))
    const u = this.material.uniforms
    u.uSize.value.set(w, h); u.uDpr.value = dpr; u.uBand.value.set(f.x, f.w); u.uSmall.value = Math.max(.5, l.mid.w / f.w * 1.1)
    this.points.visible = true
  }

  pointer(x: number, y: number, on: boolean) { if (on) this.material.uniforms.uMouse.value.set(x, y); this.hover = on ? 1 : 0 }

  frame(t: number, p: number, still: boolean) {
    if (!this.geometry.attributes.position) return
    if (this.since < 0) this.since = t
    const u = this.material.uniforms
    u.uTime.value = t; u.uIn.value = still ? 9 : t - this.since
    u.uOut.value = ramp01(0.005, 0.11, p); u.uSplit.value = ramp01(0.2, 0.37, p); u.uLeave.value = ramp01(0.45, 0.6, p); u.uGone.value = ramp01(0.5, 0.6, p)
    u.uHover.value += ((still ? 0 : this.hover) - u.uHover.value) * .12
    this.points.visible = u.uGone.value < 1
  }

  dispose() { this.geometry.dispose(); this.material.dispose() }
}
