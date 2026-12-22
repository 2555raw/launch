// The opening screen as a dot screen: the portrait and the headline are sampled on hexagonal grids, and every dot flies
// in from a loose cloud to its place, steps aside for the pointer and scatters when the visitor scrolls on. Positions are
// CSS pixels of the canvas, read from the page's own layout, so the DOM decides where things sit.
import * as THREE from 'three'

const VS = `
attribute vec2 aFrom; attribute vec4 aDot; // cell, brightness, delay, 1 = portrait
uniform vec2 uSize; uniform vec2 uMouse; uniform float uHover; uniform float uDpr; uniform float uIn; uniform float uOut; uniform float uTime; uniform vec2 uBand;
varying float vL; varying float vA;
void main(){
  float k = clamp((uIn / 1.9 - aDot.z * .42) / .58, 0., 1.); k = 1. - pow(1. - k, 3.);
  vec2 loose = aFrom + vec2(sin(uTime * 1.7 + aDot.z * 40.), cos(uTime * 1.4 + aDot.z * 31.)) * 14.;
  vec2 p = mix(loose, position.xy, k);
  float o = clamp(uOut * 1.5 - aDot.z * .5, 0., 1.);
  p += (aFrom - position.xy) * o * o * .8 + vec2(0., 120.) * o * o;
  vec2 d = p - uMouse; float f = exp(-dot(d, d) / 5200.) * uHover * k;
  p += d / 72. * f * 13.; // nothing moves right under the pointer, so no hole opens
  p += (uMouse / uSize - .5) * -10. * uHover * aDot.w;
  float l = aDot.y;
  // A band of light crosses the portrait every few seconds.
  float at = (position.x + position.y * .25 - uBand.x) / uBand.y, b = fract(uTime / 6.) * 2.4 - .7;
  l += aDot.w * l * .5 * exp(-pow((at - b) / .13, 2.));
  l = clamp(l * mix(.75, 1., k) + f * .25, 0., 1.);
  vL = l; vA = clamp(uIn * 2.5, 0., 1.) * (1. - o);
  gl_Position = vec4(p.x / uSize.x * 2. - 1., 1. - p.y / uSize.y * 2., 0., 1.);
  gl_PointSize = max(1.2, aDot.x * uDpr * (.36 + .84 * sqrt(l)));
}`
const FS = `
varying float vL; varying float vA;
vec3 ramp(float l){ vec3 a = vec3(.05,.14,.42), b = vec3(.16,.40,1.), c = vec3(.52,.80,1.), d = vec3(.91,.98,1.); return l < .3 ? mix(a,b,l/.3) : l < .65 ? mix(b,c,(l-.3)/.35) : mix(c,d,(l-.65)/.35); }
void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .4, d) * vA; if (a < .01) discard; gl_FragColor = vec4(ramp(vL), a); }`

type Rect = { x: number; y: number; w: number; h: number }
export type HeroLayout = { face: Rect; lines: { text: string; x: number; base: number; font: string; spacing: string; stretch: string; size: number }[] }
const ramp01 = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

export class HeroDots {
  geometry = new THREE.BufferGeometry()
  material = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false,
    uniforms: { uSize: { value: new THREE.Vector2(1, 1) }, uMouse: { value: new THREE.Vector2(-999, -999) }, uHover: { value: 0 }, uDpr: { value: 1 }, uIn: { value: 0 }, uOut: { value: 0 }, uTime: { value: 0 }, uBand: { value: new THREE.Vector2(0, 1) } } })
  points = new THREE.Points(this.geometry, this.material)
  hover = 0
  private since = -1

  constructor() { this.points.frustumCulled = false; this.points.renderOrder = 10; this.points.visible = false }

  build(img: HTMLImageElement, l: HeroLayout, w: number, h: number, dpr: number) {
    const pos: number[] = [], from: number[] = [], dot: number[] = []
    let seed = 11
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    const add = (x: number, y: number, cell: number, lum: number, cx: number, cy: number, spread: number, face: number) => {
      const a = rnd() * Math.PI * 2, r = spread * (.25 + Math.pow(rnd(), .6))
      pos.push(x, y, 0); from.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r * .8); dot.push(cell, lum, rnd(), face)
    }
    // Averages a drawing over each hexagonal cell and keeps the ones with any light in them.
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

    const f = l.face, cols = Math.round(Math.min(168, Math.max(96, f.w / 4.6))), fc = sheet(cols * 4, cols * 4)
    fc.getContext('2d')!.drawImage(img, 0, 0, fc.width, fc.height)
    sample(fc, cols, (u, v, raw) => {
      const t = Math.min(1, Math.max(0, (raw - .04) * 1.12))
      const lum = (.76 * Math.pow(t, 1.4) + .1 * ramp01(.1, .3, t)) * (1 - ramp01(.86, .99, v)) * ramp01(0, .04, u) * (1 - ramp01(.96, 1, u))
      if (lum > .035) add(f.x + u * f.w, f.y + v * f.h, f.w / cols, lum, f.x + f.w / 2, f.y + f.h * .45, f.w * .85, 1)
    })
    for (const line of l.lines) {
      const k = 3, cv = sheet(line.size * line.text.length * 1.15 * k, line.size * 1.5 * k), g = cv.getContext('2d')!, cell = Math.max(2, line.size / 29)
      g.font = line.font; g.scale(k, k); g.font = line.font; g.letterSpacing = line.spacing
      if ('fontStretch' in g) (g as unknown as { fontStretch: string }).fontStretch = line.stretch
      g.fillStyle = '#fff'; g.fillText(line.text, 0, line.size * 1.1)
      const cw = cv.width / k, ch = cv.height / k, wide = Math.min(cw, w)
      sample(cv, Math.round(cw / cell), (u, v, lum) => { if (lum > .16) add(line.x + u * cw, line.base - line.size * 1.1 + v * ch, cell, Math.min(1, .25 + lum * .75), line.x + wide * .4, line.base - line.size * .3, wide * .6, 0) })
    }
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    this.geometry.setAttribute('aFrom', new THREE.Float32BufferAttribute(from, 2))
    this.geometry.setAttribute('aDot', new THREE.Float32BufferAttribute(dot, 4))
    this.material.uniforms.uSize.value.set(w, h); this.material.uniforms.uDpr.value = dpr
    this.material.uniforms.uBand.value.set(f.x, f.w)
    this.points.visible = true
  }

  pointer(x: number, y: number, on: boolean) { if (on) this.material.uniforms.uMouse.value.set(x, y); this.hover = on ? 1 : 0 }

  frame(t: number, p: number, still: boolean) {
    if (!this.geometry.attributes.position) return
    if (this.since < 0) this.since = t
    const u = this.material.uniforms
    u.uTime.value = t; u.uIn.value = still ? 9 : t - this.since; u.uOut.value = ramp01(0.005, 0.085, p)
    u.uHover.value += ((still ? 0 : this.hover) - u.uHover.value) * .12
    this.points.visible = u.uOut.value < 1
  }

  dispose() { this.geometry.dispose(); this.material.dispose() }
}
