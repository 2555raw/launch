// The seven objects of the landing's 3D scene, built as solid models so each one can be recognised at a glance:
// a padlock (sealed chats), a speech bubble (General), candlesticks (Markets), a code tag (Code), a rocket (Launch),
// a pencil (Writing) and an atom (Quantum). Their light is broken into a screen of round dots, like the opening portrait.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export type Kind = 'lock' | 'chat' | 'candles' | 'code' | 'rocket' | 'pencil' | 'atom'

const VS = `
varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = -mv.xyz; vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * mv; }`
const FS = `
uniform float uOpacity; uniform float uGlow; uniform float uCell; varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main(){
  vec3 n = normalize(vN), v = normalize(vV);
  vec3 key = normalize((viewMatrix * vec4(vec3(1., 2.6, 2.2) - vP, 0.)).xyz);
  float d = max(dot(n, key), 0.), top = .5 + .5 * n.y;
  float rim = pow(1. - max(dot(n, v), 0.), 2.4);
  float spec = pow(max(dot(n, normalize(key + v)), 0.), 38.);
  vec3 body = mix(vec3(.03, .09, .27), vec3(.20, .47, .90), d * .75 + top * .2);
  vec3 c = body + vec3(.55, .86, 1.) * rim * .85 + vec3(.9, .97, 1.) * spec * .8;
  c = mix(c, vec3(.84, .96, 1.) * (.78 + .22 * d), uGlow);
  // Dot screen: brightness becomes the size of a dot on a hexagonal grid.
  float l = clamp(dot(c, vec3(.25, .45, .3)) * 1.25, 0., 1.), C = uCell, rh = C * .8660254, best = 9.;
  float r0 = floor(gl_FragCoord.y / rh);
  for (int i = -1; i <= 1; i++) { float r = r0 + float(i), o = mod(r, 2.) * .5; float k = floor(gl_FragCoord.x / C - o); best = min(best, distance(gl_FragCoord.xy, vec2((k + .5 + o) * C, (r + .5) * rh))); }
  float rad = C * (.16 + .42 * sqrt(l)), a = smoothstep(rad + .6, rad - .6, best);
  vec3 ink = l < .35 ? mix(vec3(.10, .26, .75), vec3(.22, .50, 1.), l / .35) : mix(vec3(.22, .50, 1.), vec3(.88, .97, 1.), (l - .35) / .65);
  gl_FragColor = vec4(mix(vec3(.01, .035, .11), ink, a), uOpacity);
}`

const face = (glow: number, opacity: THREE.IUniform) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, uniforms: { uOpacity: opacity, uGlow: { value: glow }, uCell: { value: 3.4 * Math.min(window.devicePixelRatio || 1, 1.75) } } })

/** One model, about one unit tall, and the uniform that fades all of it. */
export function buildObject(kind: Kind): { group: THREE.Group; opacity: THREE.IUniform; edges: THREE.LineBasicMaterial } {
  const group = new THREE.Group(), opacity: THREE.IUniform = { value: 1 }
  const glass = face(0, opacity), light = face(1, opacity)
  const edges = new THREE.LineBasicMaterial({ color: '#BFEFFF', transparent: true, opacity: 0.6 })
  const add = (g: THREE.BufferGeometry, m = glass, at: [number, number, number] = [0, 0, 0], rot: [number, number, number] = [0, 0, 0], outline = true) => {
    const mesh = new THREE.Mesh(g, m)
    mesh.position.set(...at); mesh.rotation.set(...rot)
    if (outline && m === glass) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 32), edges))
    group.add(mesh)
    return mesh
  }

  if (kind === 'lock') {
    add(new RoundedBoxGeometry(0.78, 0.6, 0.3, 5, 0.09), glass, [0, -0.2, 0])
    const arch = new THREE.CurvePath<THREE.Vector3>()
    const v = (x: number, y: number) => new THREE.Vector3(x, y, 0)
    arch.add(new THREE.LineCurve3(v(-0.23, 0.08), v(-0.23, 0.26)))
    arch.add(new THREE.CubicBezierCurve3(v(-0.23, 0.26), v(-0.23, 0.57), v(0.23, 0.57), v(0.23, 0.26)))
    arch.add(new THREE.LineCurve3(v(0.23, 0.26), v(0.23, 0.08)))
    add(new THREE.TubeGeometry(arch, 60, 0.062, 16), glass, [0, 0, 0], [0, 0, 0], false)
    // The keyhole, on both sides, so it reads from the back as well.
    for (const z of [0.15, -0.15]) {
      add(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 28), light, [0, -0.14, z], [Math.PI / 2, 0, 0])
      add(new THREE.BoxGeometry(0.06, 0.18, 0.03), light, [0, -0.26, z])
    }
  } else if (kind === 'chat') {
    const s = new THREE.Shape(), w = 0.48, h = 0.32, r = 0.14
    s.moveTo(-w + r, -h); s.lineTo(-0.24, -h); s.lineTo(-0.32, -h - 0.22); s.lineTo(-0.04, -h); s.lineTo(w - r, -h)
    s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h)
    s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3, curveSegments: 14 })
    g.translate(0, 0, -0.1); add(g, glass, [0, 0.08, 0])
    for (const x of [-0.22, 0, 0.22]) for (const z of [0.13, -0.13]) add(new THREE.SphereGeometry(0.058, 20, 14), light, [x, 0.08, z])
  } else if (kind === 'candles') {
    // x, bottom, top of the body, and the two ends of the wick; filled ones are up days.
    const bars: [number, number, number, number, number, boolean][] = [[-0.42, -0.42, -0.12, -0.52, 0, false], [-0.21, -0.26, -0.02, -0.4, 0.1, true], [0, -0.14, 0.08, -0.26, 0.2, false], [0.21, -0.04, 0.3, -0.16, 0.4, true], [0.42, 0.14, 0.46, 0.02, 0.58, true]]
    for (const [x, lo, hi, wl, wh, up] of bars) {
      add(new THREE.BoxGeometry(0.145, hi - lo, 0.145), up ? light : glass, [x, (lo + hi) / 2, 0])
      add(new THREE.CylinderGeometry(0.014, 0.014, wh - wl, 8), light, [x, (wl + wh) / 2, 0])
    }
  } else if (kind === 'code') {
    const chevron = (dir: 1 | -1) => {
      const s = new THREE.Shape(), a = 0.3 * dir, k = 0.13 * dir
      s.moveTo(0, 0); s.lineTo(a, 0.34); s.lineTo(a + k * 1.05, 0.34); s.lineTo(k * 1.05, 0); s.lineTo(a + k * 1.05, -0.34); s.lineTo(a, -0.34); s.closePath()
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: false }); g.translate(-0.62 * dir, 0, -0.09)
      return g
    }
    add(chevron(1)); add(chevron(-1))
    add(new THREE.BoxGeometry(0.1, 0.84, 0.16), light, [0, 0, 0], [0, 0, -0.32])
  } else if (kind === 'rocket') {
    const profile: [number, number][] = [[0, 0.62], [0.05, 0.56], [0.11, 0.45], [0.165, 0.3], [0.19, 0.12], [0.185, -0.08], [0.15, -0.28], [0.12, -0.34], [0, -0.34]]
    add(new THREE.LatheGeometry(new THREE.SplineCurve(profile.slice(0, 8).map(([x, y]) => new THREE.Vector2(x, y)).reverse()).getPoints(44), 40), glass, [0, 0, 0], [0, 0, 0], false)
    add(new THREE.CylinderGeometry(0.1, 0.13, 0.07, 28), glass, [0, -0.36, 0])
    const fin = new THREE.Shape(); fin.moveTo(0.14, -0.02); fin.quadraticCurveTo(0.36, -0.14, 0.36, -0.44); fin.lineTo(0.13, -0.3); fin.closePath()
    for (let i = 0; i < 4; i++) { const g = new THREE.ExtrudeGeometry(fin, { depth: 0.035, bevelEnabled: false, curveSegments: 12 }); g.translate(0, 0, -0.0175); add(g, glass, [0, 0, 0], [0, i * Math.PI / 2, 0]) }
    for (const z of [1, -1]) {
      add(new THREE.TorusGeometry(0.082, 0.02, 12, 32), glass, [0, 0.16, 0.18 * z], [0, 0, 0], false)
      add(new THREE.SphereGeometry(0.072, 24, 14), light, [0, 0.16, 0.155 * z])
    }
    add(new THREE.ConeGeometry(0.085, 0.32, 24), light, [0, -0.55, 0], [Math.PI, 0, 0])
    group.children.forEach((c) => { c.position.y += 0.03 })
  } else if (kind === 'pencil') {
    add(new THREE.CylinderGeometry(0.115, 0.115, 0.72, 6), glass, [0, 0.1, 0])
    add(new THREE.CylinderGeometry(0.115, 0.036, 0.2, 6), glass, [0, -0.36, 0])
    add(new THREE.ConeGeometry(0.036, 0.075, 6), light, [0, -0.4975, 0], [Math.PI, 0, 0])
    add(new THREE.CylinderGeometry(0.122, 0.122, 0.07, 28), light, [0, 0.49, 0])
    add(new THREE.CylinderGeometry(0.112, 0.112, 0.11, 28), glass, [0, 0.58, 0])
  } else {
    add(new THREE.SphereGeometry(0.135, 32, 22), light)
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Group(), a = i * Math.PI / 3
      const tor = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.018, 12, 90), glass); tor.scale.y = 0.38
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.056, 20, 14), light), k = 0.9 + i * 2.1
      e.position.set(Math.cos(k) * 0.52, Math.sin(k) * 0.52 * 0.38, 0)
      ring.add(tor, e); ring.rotation.set(0.25, 0.3 * (i - 1), a); group.add(ring)
    }
  }
  return { group, opacity, edges }
}
