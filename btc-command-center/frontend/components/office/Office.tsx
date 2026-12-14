"use client";
// Oficina isométrica grande en pixel art. Dibujo original, todo generado por código.
// Los agentes (y la plantilla, que es solo decorado) se levantan y se mueven por la oficina.
// Los agentes hablan con bocadillos HTML encima del lienzo.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AGENTS, STATE_COLOR, type AgentId, type AgentState } from "@/lib/agents";
import { shade, sprite, text, textWidth, type AgentLook } from "./sprites";

export type Line = { text: string; urgent?: boolean; href?: string; cta?: string };

export type OfficeData = {
  last: number | null;
  history: number[];
  fng: { value: number; label: string } | null;
  equity: number | null;
  dayLossUsedPct: number | null;
  winRate: number | null;
  trades: number;
  results: number[];
  servicesOk: number;
  servicesTotal: number;
  signal: string | null;
  states: Record<AgentId, AgentState>;
  talk: Record<AgentId, Line[]>;
  selected: AgentId | null;
};

const W = 448, H = 278, OX = 200, OY = 54, TW = 8, TH = 4, OUT = "#3b3f6e";
const GX = 30, GY = 24, WALL = 46;
const P = (gx: number, gy: number, gz = 0): [number, number] => [OX + (gx - gy) * TW, OY + (gx + gy) * TH - gz];
const IDS: AgentId[] = ["bark", "nova", "quant", "atlas", "max"];

type Pt = [number, number];
type Pose = "stand-front" | "stand-back" | "sit" | "sit-back";
// Pasillos: H1 (gy 8.8) y H2 (gy 15.4), unidos por V1 (gx 12.4) y V2 (gx 21.4).
// Cada sitio tiene "pts": el primer punto está en H1 o H2 y el último es el sitio.
const H1 = 8.8, H2 = 15.4, VS = [12.4, 21.4];

type Home = { seat: Pt; back: boolean; pts: Pt[]; call?: Pt[] };
const HOMES: Record<string, Home> = {
  bark: { seat: [13, 1.5], back: false, pts: [[16.4, H1], [16.4, 1.5], [13, 1.5]], call: [[16.2, 1.5], [16.2, 3.0]] },
  nova: { seat: [8.2, 2.0], back: false, pts: [[10.2, H1], [10.2, 2.0], [8.2, 2.0]], call: [[10.2, 2.0], [10.2, 3.3]] },
  quant: { seat: [25.1, 4.9], back: true, pts: [[25.1, H1], [25.1, 4.9]], call: [[25.1, 6.0], [23.4, 6.0]] },
  atlas: { seat: [1.6, 12.2], back: false, pts: [[1.6, H1], [1.6, 12.2]], call: [[1.6, 10.2]] },
  max: { seat: [25.8, 20.3], back: true, pts: [[20.8, H2], [20.8, 22.8], [25.8, 22.8], [25.8, 20.3]], call: [[25.8, 21.6]] },
  // plantilla (decorado): no son agentes, no hablan y no se pueden seleccionar
  p1: { seat: [6.5, 10.4], back: false, pts: [[6.5, H1], [6.5, 10.4]] },
  p2: { seat: [10.5, 10.4], back: false, pts: [[10.5, H1], [10.5, 10.4]] },
  p3: { seat: [8.5, 13.6], back: true, pts: [[8.5, H2], [8.5, 13.6]] },
  p4: { seat: [17, 10.4], back: false, pts: [[17, H1], [17, 10.4]] },
  p5: { seat: [15, 13.6], back: true, pts: [[15, H2], [15, 13.6]] },
  p6: { seat: [19, 13.6], back: true, pts: [[19, H2], [19, 13.6]] },
};
const STAFF: Record<string, AgentLook> = {
  p1: { kind: "human", skin: "#f0c9a8", hair: "#6b3e26", hl: "#8a5636", shirt: "#e8eef8", pants: "#2b3a67", style: "short" },
  p2: { kind: "human", skin: "#c88a62", hair: "#1b1626", hl: "#3a3048", shirt: "#e76f51", pants: "#264653", style: "curly" },
  p3: { kind: "human", skin: "#f3d3be", hair: "#f2c14e", hl: "#ffe08a", shirt: "#3fae6a", pants: "#2d3047", style: "bob" },
  p4: { kind: "human", skin: "#8a5a3e", hair: "#2a1a10", hl: "#4a3020", shirt: "#4a78e6", pants: "#1f2a44", style: "bun", acc: ["earring"] },
  p5: { kind: "human", skin: "#f0c9a8", hair: "#b23a48", hl: "#d65a68", shirt: "#f4f1de", pants: "#3d405b", style: "long", acc: ["glasses"] },
  p6: { kind: "human", skin: "#d9a07a", hair: "#3a2a20", hl: "#5a4030", shirt: "#6d597a", pants: "#2b2d42", style: "spiky", acc: ["headset"] },
};
const ACTORS = [...IDS, ...Object.keys(STAFF)];

type Dest = { pts: Pt[]; pose: Pose; stay: [number, number]; owner?: AgentId; chill?: boolean };
const DESTS: Record<string, Dest> = {
  cafe1: { pts: [[14.2, H2], [14.2, 16.3]], pose: "stand-front", stay: [5, 9], chill: true },
  cafe2: { pts: [[15.6, H2], [15.6, 16.3]], pose: "stand-front", stay: [5, 9], chill: true },
  agua1: { pts: [[2.2, H1], [1.7, 8.0]], pose: "stand-back", stay: [4, 7], chill: true },
  agua2: { pts: [[10.6, H2], [10.6, 16.4]], pose: "stand-front", stay: [4, 7], chill: true },
  impresora1: { pts: [[18.9, H2], [18.9, 16.3]], pose: "stand-front", stay: [4, 7] },
  impresora2: { pts: [[28.9, H1], [28.9, 7.4]], pose: "stand-back", stay: [4, 7] },
  sofaA1: { pts: [[5.8, H1], [5.8, 2.4], [2.4, 2.4], [2.4, 1.5]], pose: "sit", stay: [10, 18], chill: true },
  sofaA2: { pts: [[5.8, H1], [5.8, 2.4], [4.0, 2.4], [4.0, 1.5]], pose: "sit", stay: [10, 18], chill: true },
  sofaB1: { pts: [[7.6, H2], [7.6, 18.9], [2.6, 18.9], [2.6, 18.1]], pose: "sit", stay: [10, 18], chill: true },
  sofaB2: { pts: [[7.6, H2], [7.6, 18.9], [4.2, 18.9], [4.2, 18.1]], pose: "sit", stay: [10, 18], chill: true },
  sofaB3: { pts: [[7.6, H2], [7.6, 21.8], [2.0, 21.8], [1.4, 21.2]], pose: "sit", stay: [10, 18], chill: true },
  charla1: { pts: [[12.4, H2], [12.4, 19.4], [11.3, 20.4]], pose: "stand-front", stay: [6, 12], chill: true },
  charla2: { pts: [[12.4, H2], [12.4, 19.4], [14.0, 19.4], [14.0, 20.8]], pose: "stand-back", stay: [6, 12], chill: true },
  reunion1: { pts: [[24.6, H1], [24.6, 10.6]], pose: "sit", stay: [8, 15] },
  reunion2: { pts: [[26.4, H1], [26.4, 10.6]], pose: "sit", stay: [8, 15] },
  reunion3: { pts: [[20.8, H2], [24.6, H2], [24.6, 14.0]], pose: "sit-back", stay: [8, 15] },
  reunion4: { pts: [[20.8, H2], [26.4, H2], [26.4, 14.0]], pose: "sit-back", stay: [8, 15] },
  ventana: { pts: [[27.8, H1], [27.8, 1.6]], pose: "stand-back", stay: [5, 9], chill: true },
  libros: { pts: [[21.8, H1], [21.8, 1.4]], pose: "stand-back", stay: [4, 7] },
  vbark: { pts: [[13, H1], [13, 4.4]], pose: "stand-back", stay: [5, 9], owner: "bark" },
  vnova: { pts: [[8.2, H1], [8.2, 4.6]], pose: "stand-back", stay: [5, 8], owner: "nova" },
  vatlas: { pts: [[4.4, H1], [4.4, 12.2]], pose: "stand-back", stay: [5, 8], owner: "atlas" },
  vquant: { pts: [[23.4, H1], [23.4, 5.0]], pose: "stand-back", stay: [5, 8], owner: "quant" },
  vmax: { pts: [[20.8, H2], [20.8, 22.8], [23.6, 22.8], [23.6, 20.0]], pose: "stand-front", stay: [5, 9], owner: "max" },
};

type RT = {
  id: string; agent: AgentId | null; gx: number; gy: number;
  mode: "seat" | "walk" | "stay";
  at: string; target: string; path: Pt[];
  timer: number; ft: number; frame: number; view: "front" | "back";
};

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const rev = (p: Pt[]) => [...p].reverse();
// camino por los pasillos entre dos puntos de H1/H2
function route(p: Pt, q: Pt): Pt[] {
  if (Math.abs(p[1] - q[1]) < 0.01) return [q];
  const v = VS.reduce((a, b) => (Math.abs(p[0] - a) + Math.abs(q[0] - a) <= Math.abs(p[0] - b) + Math.abs(q[0] - b) ? a : b));
  return [[v, p[1]], [v, q[1]], q];
}
const travel = (from: Pt[], to: Pt[]): Pt[] => [...rev(from).slice(1), ...route(from[0], to[0]), ...to.slice(1)];

export function Office({ data, onSelect }: { data: OfficeData; onSelect: (id: AgentId | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dataRef = useRef(data);
  dataRef.current = data;
  const spots = useRef<Partial<Record<AgentId, Pt>>>({});
  const anchors = useRef<Partial<Record<AgentId, Pt>>>({});
  const bubbleEls = useRef<Partial<Record<AgentId, HTMLDivElement | null>>>({});
  const talking = useRef<Set<string>>(new Set());

  // bocadillos: los urgentes siempre; de la charla normal, uno cada vez y van rotando
  const [tick, setTick] = useState(0);
  useEffect(() => { const i = setInterval(() => setTick((t) => t + 1), 6500); return () => clearInterval(i); }, []);
  const shown: Partial<Record<AgentId, Line>> = {};
  for (const id of IDS) { const u = data.talk[id]?.find((l) => l.urgent); if (u) shown[id] = u; }
  const chatty = IDS.filter((id) => !shown[id] && data.talk[id]?.some((l) => !l.urgent));
  if (chatty.length) {
    const id = chatty[tick % chatty.length];
    const lines = data.talk[id].filter((l) => !l.urgent);
    shown[id] = lines[Math.floor(tick / chatty.length) % lines.length];
  }
  talking.current = new Set(Object.keys(shown));

  useEffect(() => {
    const cv = ref.current!;
    const X = cv.getContext("2d")!;
    X.imageSmoothingEnabled = false;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let C = X; // contexto donde dibujan poly/line/box (también la capa de fondo)
    const R = (x: number, y: number, w: number, h: number, c: string) => { C.fillStyle = c; C.fillRect(Math.round(x), Math.round(y), w, h); };

    // ---------- rasterizado nítido (sin antialias)
    function poly(pts: Pt[], c: string) {
      C.fillStyle = c;
      const ys = pts.map((p) => p[1]);
      const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
      for (let y = y0; y < y1; y++) {
        const yc = y + 0.5, xs: number[] = [];
        for (let i = 0; i < pts.length; i++) {
          const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
          if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
        }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const a = Math.round(xs[k]), b = Math.round(xs[k + 1]);
          if (b > a) C.fillRect(a, y, b - a, 1);
        }
      }
    }
    function line(a: Pt, b: Pt, c: string) {
      let x0 = Math.round(a[0]), y0 = Math.round(a[1]);
      const x1 = Math.round(b[0]), y1 = Math.round(b[1]);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      C.fillStyle = c;
      for (;;) {
        C.fillRect(x0, y0, 1, 1);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    }
    // caja isométrica: cara superior, frontal izquierda (+y) y frontal derecha (+x)
    function box(gx: number, gy: number, gz: number, w: number, d: number, h: number, top: string, left?: string, right?: string, ol = OUT) {
      left ??= shade(top, -22);
      right ??= shade(top, -40);
      const t: Pt[] = [P(gx, gy, gz + h), P(gx + w, gy, gz + h), P(gx + w, gy + d, gz + h), P(gx, gy + d, gz + h)];
      const l: Pt[] = [P(gx, gy + d, gz), P(gx + w, gy + d, gz), P(gx + w, gy + d, gz + h), P(gx, gy + d, gz + h)];
      const r: Pt[] = [P(gx + w, gy, gz), P(gx + w, gy + d, gz), P(gx + w, gy + d, gz + h), P(gx + w, gy, gz + h)];
      if (h > 0) { poly(l, left); poly(r, right); }
      poly(t, top);
      if (ol) {
        line(t[0], t[1], ol); line(t[1], t[2], ol); line(t[2], t[3], ol); line(t[3], t[0], ol);
        if (h > 0) { line(l[0], l[1], ol); line(r[0], r[1], ol); line(l[0], l[3], ol); line(r[0], r[3], ol); line(l[1], l[2], ol); }
      }
    }
    // textura sobre un plano vertical: "y" = cara mirando a +y (pared del fondo, b = gx donde empieza);
    // "x" = pared izquierda (b = gy donde TERMINA: la textura se extiende hacia el fondo, 8 px por casilla)
    function onPlane(tex: HTMLCanvasElement, plane: "y" | "x", a: number, b: number, zTop: number) {
      X.save();
      if (plane === "y") { const [x, y] = P(a, b, zTop); X.setTransform(1, 0.5, 0, 1, x, y); }
      else { const [x, y] = P(a, b, zTop); X.setTransform(1, -0.5, 0, 1, x, y); }
      X.imageSmoothingEnabled = false;
      X.drawImage(tex, 0, 0);
      X.restore();
    }
    const mk = (w: number, h: number, paint?: (r: (x: number, y: number, w: number, h: number, c: string) => void) => void) => {
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      if (paint) { const g = c.getContext("2d")!; paint((x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); }); }
      return c;
    };

    // ---------- texturas fijas
    const flag = mk(36, 24, (r) => { // bandera de España
      r(0, 0, 36, 24, "#c60b1e"); r(0, 6, 36, 12, "#ffc400");
      r(7, 8, 1, 8, "#e8e8e8"); r(17, 8, 1, 8, "#e8e8e8"); r(6, 7, 3, 1, "#b8860b"); r(16, 7, 3, 1, "#b8860b");
      r(9, 6, 7, 1, "#b8860b"); r(10, 5, 1, 1, "#b8860b"); r(12, 4, 1, 2, "#b8860b"); r(14, 5, 1, 1, "#b8860b");
      r(9, 7, 7, 9, "#7a1220");
      r(10, 8, 2, 3, "#c60b1e"); r(10, 9, 2, 1, "#e0b000");
      r(13, 8, 2, 3, "#f2f2f2"); r(13, 9, 2, 1, "#8e3f8e");
      r(10, 12, 2, 3, "#e0b000"); r(10, 13, 2, 1, "#c60b1e");
      r(13, 12, 2, 3, "#c60b1e"); r(13, 13, 2, 1, "#e0b000");
      r(12, 11, 1, 1, "#4a6fd6");
      for (let y = 0; y < 24; y++) { r(26, y, 1, 1, "rgba(0,0,0,.08)"); r(31, y, 1, 1, "rgba(255,255,255,.08)"); }
    });
    const btcPoster = mk(20, 22, (r) => {
      r(0, 0, 20, 22, "#3b3f6e"); r(1, 1, 18, 20, "#fff7e8");
      r(6, 5, 8, 12, "#f7931a"); r(5, 6, 10, 10, "#f7931a");
      r(8, 7, 1, 8, "#fff"); r(11, 7, 1, 8, "#fff"); r(8, 7, 4, 1, "#fff"); r(8, 10, 4, 1, "#fff"); r(8, 14, 4, 1, "#fff");
      r(12, 8, 1, 2, "#fff"); r(12, 11, 1, 3, "#fff"); r(9, 6, 1, 1, "#fff"); r(9, 15, 1, 1, "#fff");
    });
    const picture = mk(16, 12, (r) => {
      r(0, 0, 16, 12, "#c9a46a"); r(1, 1, 14, 10, "#bfe3fb"); r(1, 7, 14, 4, "#5cc98a"); r(4, 4, 5, 3, "#3fae6a"); r(10, 2, 2, 2, "#ffd166");
    });
    const npcScreen = mk(8, 6, (r) => { // pantallas de la plantilla: solo decorado, sin datos
      r(0, 0, 8, 6, "#1d2a5e"); r(1, 1, 4, 1, "#6cb6ff"); r(1, 3, 6, 1, "#9fd3f7"); r(2, 5, 3, 1, "#6cb6ff");
    });
    const tv = mk(72, 34), news = mk(36, 22), wb = mk(40, 22), qmon = mk(16, 12), mmon = mk(16, 12);

    function paintScreens(d: OfficeData, t: number) {
      let g = tv.getContext("2d")!;
      const up = d.history.length > 1 ? d.history[d.history.length - 1] >= d.history[0] : true;
      g.fillStyle = "#2b2f55"; g.fillRect(0, 0, 72, 34); g.fillStyle = "#0c1026"; g.fillRect(2, 2, 68, 30);
      text(g, "BTC", 4, 4, "#5ef2c6");
      text(g, d.last ? Math.round(d.last).toLocaleString("en-US") : "----", 20, 4, up ? "#3ddc97" : "#ff5f6d");
      if (d.history.length > 1) {
        const lo = Math.min(...d.history), hi = Math.max(...d.history), n = d.history.length;
        let py = -1;
        for (let i = 0; i < n; i++) {
          const xx = 4 + Math.round((i / (n - 1)) * 63), yy = 27 - Math.round(((d.history[i] - lo) / (hi - lo || 1)) * 14);
          if (py >= 0) { g.fillStyle = up ? "#3ddc97" : "#ff5f6d"; g.fillRect(xx, Math.min(py, yy), 1, Math.abs(yy - py) + 1); }
          py = yy;
        }
      }
      const sig = d.signal ?? "...";
      text(g, sig, 68 - textWidth(sig), 4, sig === "LONG" ? "#3ddc97" : sig === "SHORT" ? "#ff5f6d" : "#ffc861");
      if (!reduce && Math.floor(t * 2) % 2) { g.fillStyle = "#ff5f6d"; g.fillRect(66, 29, 2, 2); }

      g = news.getContext("2d")!;
      g.fillStyle = "#f7f4ea"; g.fillRect(0, 0, 36, 22); g.fillStyle = "#c9b79a"; g.fillRect(0, 0, 36, 1); g.fillRect(0, 21, 36, 1);
      text(g, "F&G", 2, 2, "#c2185b");
      if (d.fng) {
        text(g, String(d.fng.value), 18, 2, "#1d1530");
        g.fillStyle = "#e3dccb"; g.fillRect(2, 9, 32, 3);
        g.fillStyle = d.fng.value < 25 ? "#e53950" : d.fng.value < 55 ? "#e0a000" : "#2e9e63";
        g.fillRect(2, 9, Math.max(1, Math.round(32 * d.fng.value / 100)), 3);
      }
      text(g, "NEWS OFF", 2, 15, "#8a8f9f");

      g = wb.getContext("2d")!;
      g.fillStyle = "#ffffff"; g.fillRect(0, 0, 40, 22); g.fillStyle = "#9aa6c8"; g.fillRect(0, 0, 40, 1); g.fillRect(0, 21, 40, 1); g.fillRect(0, 0, 1, 22); g.fillRect(39, 0, 1, 22);
      text(g, "WIN", 2, 2, "#2457c5");
      text(g, d.winRate != null ? Math.round(d.winRate) + "%" : "--", 16, 2, "#1d1530");
      const res = d.results.slice(-9), mx = Math.max(1, ...res.map(Math.abs));
      res.forEach((v, i) => {
        const h = Math.max(1, Math.round((Math.abs(v) / mx) * 6));
        g.fillStyle = v >= 0 ? "#2e9e63" : "#e53950";
        g.fillRect(3 + i * 4, v >= 0 ? 14 - h : 15, 3, h);
      });
      g.fillStyle = "#9aa6c8"; g.fillRect(2, 14, 36, 1);
      text(g, String(d.trades), 37 - textWidth(String(d.trades)), 16, "#6a7090");

      g = qmon.getContext("2d")!;
      g.fillStyle = "#0c1026"; g.fillRect(0, 0, 16, 12);
      text(g, d.equity != null ? (d.equity >= 1000 ? Math.round(d.equity / 1000) + "K" : String(Math.round(d.equity))) : "--", 1, 1, "#6cb6ff");
      const used = Math.max(0, Math.min(100, d.dayLossUsedPct ?? 0));
      g.fillStyle = "#1d2244"; g.fillRect(1, 8, 14, 2);
      g.fillStyle = used > 70 ? "#ff5f6d" : "#5ef2c6"; g.fillRect(1, 8, Math.max(1, Math.round(14 * used / 100)), 2);

      g = mmon.getContext("2d")!;
      g.fillStyle = "#0c1026"; g.fillRect(0, 0, 16, 12);
      for (let i = 0; i < d.servicesTotal; i++) { g.fillStyle = i < d.servicesOk ? "#3ddc97" : "#ff5f6d"; g.fillRect(1 + (i % 7) * 2, 1 + Math.floor(i / 7) * 3, 1, 2); }
    }

    // ---------- capa de fondo (suelo y paredes exteriores), se dibuja una vez
    const bg = mk(W, H);
    C = bg.getContext("2d")!;
    {
      const quad = (x0: number, y0: number, x1: number, y1: number, c: string) => poly([P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], c);
      for (let gx = 0; gx < GX; gx++) for (let gy = 0; gy < GY; gy++) quad(gx, gy, gx + 1, gy + 1, (gx + gy) % 2 ? "#cdd6f2" : "#c5cfee");
      for (let i = 0; i <= GX; i++) line(P(i, 0), P(i, GY), "#b9c4e8");
      for (let j = 0; j <= GY; j++) line(P(0, j), P(GX, j), "#b9c4e8");
      // pasillos
      quad(0.2, 7.9, GX, 9.7, "#d8dff6"); quad(0.2, 14.6, 21.2, 16.2, "#d8dff6");
      quad(11.6, 9.7, 13.2, 14.6, "#d8dff6"); quad(20.6, 9.7, 22.2, 14.6, "#d8dff6");
      // alfombras
      quad(0.6, 0.6, 5.6, 4.8, "#3faa6b"); quad(0.9, 0.9, 5.3, 4.5, "#4cc07c");
      quad(0.4, 16.8, 9.2, 23.8, "#e7d9b8"); quad(1.2, 18.6, 7.2, 23.2, "#e89aa8"); quad(1.5, 18.9, 6.9, 22.9, "#f2b6c1");
      quad(21.8, 17.0, 30, 24, "#d8cdf2"); quad(23.4, 10.2, 29, 15.2, "#c3d4f7");
      quad(13.2, 16.6, 20.2, 18.2, "#e6ecfa");
      // paredes exteriores
      poly([P(0, 0, 0), P(GX, 0, 0), P(GX, 0, WALL), P(0, 0, WALL)], "#eef1fb");
      poly([P(0, 0, 0), P(0, GY, 0), P(0, GY, WALL), P(0, 0, WALL)], "#e2e7f8");
      poly([P(0, 0, 0), P(GX, 0, 0), P(GX, 0, 5), P(0, 0, 5)], "#9aaae0");
      poly([P(0, 0, 0), P(0, GY, 0), P(0, GY, 5), P(0, 0, 5)], "#8c9dd8");
      poly([P(0, 0, WALL), P(GX, 0, WALL), P(GX, -0.6, WALL), P(0, -0.6, WALL)], "#c9d1ef");
      poly([P(0, 0, WALL), P(0, GY, WALL), P(-0.6, GY, WALL), P(-0.6, 0, WALL)], "#bcc6ec");
      line(P(0, 0, 0), P(0, 0, WALL), OUT); line(P(0, 0, WALL), P(GX, 0, WALL), OUT); line(P(0, 0, WALL), P(0, GY, WALL), OUT);
      line(P(GX, 0, 0), P(GX, 0, WALL), OUT); line(P(0, GY, 0), P(0, GY, WALL), OUT);
      const win = (plane: "y" | "x", a: number, b: number) => {
        const q = (u: number, z: number): Pt => (plane === "y" ? P(u, 0, z) : P(0, u, z));
        poly([q(a, 14), q(b, 14), q(b, 40), q(a, 40)], "#5d6fb8");
        poly([q(a + 0.15, 15), q(b - 0.15, 15), q(b - 0.15, 39), q(a + 0.15, 39)], "#bfe3fb");
        poly([q(a + 0.15, 15), q(b - 0.15, 15), q(b - 0.15, 22), q(a + 0.15, 22)], "#d7eefc");
        const m = (a + b) / 2;
        line(q(m, 15), q(m, 39), "#5d6fb8"); line(q(a, 27), q(b, 27), "#5d6fb8");
        for (let k = 0; k < 3; k++) line(q(a + 0.4 + k * 0.5, 36 - k * 4), q(a + 0.9 + k * 0.5, 34 - k * 4), "#ffffff");
      };
      win("y", 24, 27.2); win("y", 1.0, 3.4); win("x", 18.2, 21.2);
      poly([P(24, 0.2), P(27.2, 0.2), P(28.6, 3.2), P(25.4, 3.2)], "rgba(255,248,214,.35)");
      poly([P(1.0, 0.2), P(3.4, 0.2), P(4.6, 2.6), P(2.2, 2.6)], "rgba(255,248,214,.30)");
      poly([P(0.2, 18.2), P(0.2, 21.2), P(3, 21.8), P(3, 18.8)], "rgba(255,248,214,.30)");
    }
    C = X;

    // ---------- mobiliario (ordenado por profundidad gx+gy)
    type Item = { k: number; f: (t: number, d: OfficeData) => void };
    const items: Item[] = [];
    const add = (k: number, f: Item["f"]) => { const it = { k, f }; items.push(it); return it; };
    // caja suelta con clave de profundidad en su centro
    const B = (gx: number, gy: number, gz: number, w: number, d: number, h: number, top: string, left?: string, right?: string, ol?: string) =>
      add(gx + w / 2 + gy + d / 2, () => box(gx, gy, gz, w, d, h, top, left, right, ol));
    const deskCol = "#f1ead9";
    const plant = (gx: number, gy: number, big = false) => add(gx + gy + 0.6, () => {
      box(gx, gy, 0, 0.7, 0.7, 6, "#d07a4a");
      const s = big ? 1.25 : 1;
      box(gx - 0.15 * s, gy - 0.15 * s, 6, 1 * s, 1 * s, 7 * s, "#3fae6a", "#2f8f55", "#247444");
      box(gx + 0.05, gy + 0.05, 6 + 7 * s, 0.6 * s, 0.6 * s, 5 * s, "#5cc98a", "#3fae6a", "#2f8f55");
    });
    const monitorBack = (gx: number, gy: number, gz: number) => {
      box(gx, gy, gz, 0.9, 0.25, 8, "#c9cede", "#b3b9cc", "#9ea5bb");
      box(gx + 0.35, gy + 0.25, gz, 0.2, 0.2, 2, "#9ea5bb");
    };
    const darkMon = (gx: number, gy: number, w = 1.9, h = 12) => box(gx, gy, 10, w, 0.3, h, "#2b2f55", "#20244a", "#1a1d3d");
    const shelf = (gx: number, gy: number, w: number, h: number, rows: number) => add(gx + w / 2 + gy + 0.3, () => {
      box(gx, gy, 0, w, 0.6, h, "#a9c4f0", "#94b2e6", "#7f9fda");
      const n = Math.floor(w / 0.3);
      for (let k = 0; k < rows; k++) for (let j = 0; j < n; j++)
        box(gx + 0.1 + j * 0.28, gy + 0.4, 5 + k * (h - 6) / rows, 0.2, 0.15, 5, ["#e53950", "#ffc400", "#3fae6a", "#4a78e6", "#f2f2f2"][(k * 3 + j) % 5]);
    });
    const blueSofa = (back: [number, number, number, number], seat: [number, number, number, number], arms: [number, number, number, number][]) =>
      add(back[0] + back[1] + 0.2, () => {
        box(back[0], back[1], 0, back[2], back[3], 12, "#3b66d6");
        box(seat[0], seat[1], 0, seat[2], seat[3], 6, "#4a78e6");
        for (const a of arms) box(a[0], a[1], 0, a[2], a[3], 9, "#3b66d6");
      });

    // --- zona de arriba: salón A, NOVA, BARK, estantería, QUANT, rack e impresora
    blueSofa([1.2, 0.4, 4, 0.5], [1.2, 0.9, 4, 1], [[1.2, 0.4, 0.5, 1.5], [4.7, 0.4, 0.5, 1.5]]);
    add(6.7, () => { box(2.2, 3.0, 0, 2, 1, 4, "#2f7d6a"); box(2.8, 3.3, 4, 0.3, 0.3, 2, "#ffffff"); box(3.5, 3.2, 4, 0.5, 0.4, 1, "#ffc861"); });
    plant(0.2, 5.6); plant(5.0, 0.3);
    add(0.5 + 7.45 + 0.4, () => { box(0.5, 7.1, 0, 0.7, 0.7, 10, "#e8ecf6"); box(0.55, 7.15, 10, 0.6, 0.6, 7, "#9fd3f7", "#8cc5ef", "#79b6e6"); });
    B(7, 2.8, 0, 2.4, 1.1, 10, deskCol);
    add(11.8, () => { monitorBack(7.3, 2.9, 10); box(8.8, 3.0, 10, 0.5, 0.4, 1, "#f2f2f2"); box(8.5, 3.5, 10, 0.25, 0.25, 2, "#e53950"); });
    B(11, 2.3, 0, 4.6, 1.2, 10, "#e9e2cf");
    add(16.6, () => { monitorBack(11.3, 2.35, 10); monitorBack(14.4, 2.35, 10); box(12.6, 2.8, 10, 0.4, 0.4, 3, "#ffffff"); box(13.6, 2.7, 10, 0.4, 0.5, 1, "#ffc861"); });
    plant(10.6, 5.4); plant(20.4, 5.2, true);
    shelf(21.4, 0.1, 0.9, 38, 4); shelf(18.6, 0.1, 1.6, 12, 1);
    B(24, 3.2, 0, 2.6, 1.0, 10, deskCol);
    add(29.3, () => { darkMon(24.4, 3.3); box(25.2, 3.6, 10, 0.3, 0.3, 2, "#9ea5bb"); onPlane(qmon, "y", 24.5, 3.6, 21); });
    B(26.9, 4.0, 0, 0.4, 0.4, 4, "#9aa3bf");
    B(29, 0.2, 0, 0.9, 0.9, 34, "#3a3f6a", "#2e3259", "#25294b");
    add(34.8, () => { box(28.2, 5.6, 0, 1.4, 1.0, 9, "#eceef5"); box(28.4, 5.8, 9, 1.0, 0.6, 3, "#d9dce8"); box(28.5, 6.4, 6, 0.8, 0.25, 1, "#ffffff"); });

    // --- zona central: islas de mesas de la plantilla, ATLAS y reuniones
    for (const x0 of [5.5, 14]) {
      for (let i = 0; i < 3; i++) {
        const x = x0 + 2 * i;
        B(x, 11.0, 0, 2, 1, 10, deskCol);
        B(x, 12.0, 0, 2, 1, 10, deskCol);
        add(x + 1 + 11.6, () => { monitorBack(x + 0.55, 11.55, 10); box(x + 0.6, 11.2, 10, 0.8, 0.25, 1, "#e8ecf6"); });
        add(x + 1 + 12.05, () => box(x, 11.95, 10, 2, 0.1, 10, "#a9c4f0", "#94b2e6", "#7f9fda"));
        add(x + 1 + 12.5, () => {
          box(x + 0.55, 12.15, 10, 0.9, 0.2, 8, "#2b2f55", "#20244a", "#1a1d3d");
          onPlane(npcScreen, "y", x + 0.6, 12.35, 17);
          box(x + 0.6, 12.6, 10, 0.8, 0.25, 1, "#e8ecf6");
          if (i === 1) box(x + 1.6, 12.5, 10, 0.25, 0.25, 2, "#ffffff");
        });
      }
    }
    B(2.4, 11, 0, 1.1, 2.4, 10, deskCol);
    add(15.6, () => { box(2.5, 11.4, 10, 0.25, 0.9, 8, "#c9cede", "#b3b9cc", "#9ea5bb"); box(2.6, 12.6, 10, 0.6, 0.6, 2, "#f1f1f1"); });
    B(0.3, 14.2, 0, 0.8, 0.8, 14, "#c9d2ee");
    add(37.1, () => { box(23.6, 11.2, 0, 4.8, 2.2, 9, "#e6dcc6"); box(24.2, 11.7, 9, 0.8, 0.5, 1, "#3a3f6a"); box(26.6, 12.2, 9, 0.7, 0.5, 0, "#ffffff"); box(27.6, 11.6, 9, 0.25, 0.25, 2, "#ffffff"); });
    B(29.5, 11.0, 0, 0.15, 2.6, 30, "#ffffff", "#e8ecf6", "#d0d6ea");
    plant(29.1, 9.9); plant(22.5, 14.3);

    // --- zona de abajo: salón B (con paredes), cocina, mesa alta y despacho de cristal de MAX
    const wallC = ["#e8ecf8", "#d5dcf2", "#c3cbe9"] as const;
    for (let g = 0; g < 6; g++) add(g + 0.5 + 16.5 + 0.6, () => box(g, 16.4, 0, 1, 0.2, 22, ...wallC));
    for (let g = 16.4; g < 24; g += 1) { const d = Math.min(1, 24 - g); add(9.5 + g + d / 2 + 0.6, () => box(9.4, g, 0, 0.2, d, 16, ...wallC)); }
    add(16.4 + 3 + 0.7, () => onPlane(picture, "y", 2.6, 16.6, 19));
    blueSofa([1.2, 17.0, 4.4, 0.5], [1.2, 17.5, 4.4, 1], [[1.2, 17.0, 0.5, 1.5], [5.1, 17.0, 0.5, 1.5]]);
    blueSofa([0.3, 19.6, 0.5, 3.4], [0.8, 19.6, 1, 3.4], [[0.3, 19.6, 1.5, 0.5], [0.3, 22.5, 1.5, 0.5]]);
    add(23.3, () => { box(2.4, 19.2, 0, 2.2, 1.2, 4, "#2f7d6a"); box(3.1, 19.5, 4, 0.8, 0.6, 2, "#f6f0e2"); box(3.3, 19.6, 6, 0.2, 0.2, 1, "#e53950"); box(3.6, 19.7, 6, 0.2, 0.2, 1, "#ffc400"); });
    add(25.4, () => { box(5.4, 19.4, 0, 1.0, 1.2, 6, "#4a78e6"); box(6.1, 19.4, 0, 0.3, 1.2, 11, "#3b66d6"); });
    shelf(5.8, 23.2, 2.4, 12, 1);
    plant(8.5, 17.0); plant(0.4, 23.3, true);
    add(10.55 + 17.45 + 0.3, () => { box(10.2, 17.1, 0, 0.7, 0.7, 10, "#e8ecf6"); box(10.25, 17.15, 10, 0.6, 0.6, 7, "#9fd3f7", "#8cc5ef", "#79b6e6"); });
    add(15 + 17.5 + 0.4, () => {
      box(13.4, 17, 0, 3.2, 1, 10, "#dfe5f5");
      box(13.8, 17.2, 10, 0.7, 0.6, 8, "#3a3f6a"); box(13.9, 17.75, 13, 0.4, 0.1, 2, "#e53950");
      box(14.8, 17.4, 10, 0.25, 0.25, 2, "#ffffff"); box(15.4, 17.2, 10, 0.9, 0.6, 5, "#c9cede");
    });
    B(16.8, 17, 0, 1, 1, 22, "#f4f6fb", "#e1e6f3", "#ccd3e8");
    add(18.9 + 17.5 + 0.4, () => { box(18.2, 17, 0, 1.4, 1.0, 9, "#eceef5"); box(18.4, 17.2, 9, 1.0, 0.6, 3, "#d9dce8"); box(18.5, 17.8, 6, 0.8, 0.25, 1, "#ffffff"); });
    add(12.6 + 20.8, () => { box(11.8, 20, 0, 1.6, 1.6, 12, "#e6dcc6"); box(12.3, 20.5, 12, 0.3, 0.3, 2, "#ffffff"); box(12.8, 20.9, 12, 0.3, 0.3, 2, "#ffc861"); });
    plant(10.2, 23.2); plant(16.4, 23.2, true); plant(20.0, 23.1);
    // despacho de MAX: mamparas de cristal por paneles
    const glass = ["#b9dcf7", "#a6cdf0", "#93bde6", "#6f8fd0"] as const;
    for (let g = 21.6; g < 30; g += 1.05) { const w = Math.min(1.05, 30 - g); add(g + w / 2 + 16.9 + 0.6, () => box(g, 16.8, 0, w, 0.15, 22, ...glass)); }
    for (let g = 16.95; g < 21.4; g += 1.11) add(21.7 + g + 0.55 + 0.6, () => box(21.6, g, 0, 0.15, 1.11, 22, ...glass));
    B(24.4, 18.6, 0, 2.8, 1.1, 10, "#e6dcc6");
    add(46.0, () => { darkMon(25.0, 18.7); box(26.6, 19.1, 10, 0.4, 0.4, 3, "#ffffff"); onPlane(mmon, "y", 25.1, 19.0, 21); });
    plant(29.0, 17.3, true); plant(29.1, 23.1);
    shelf(27.6, 17.1, 1.2, 20, 3);

    // sillas (se quedan en su sitio aunque el agente se levante)
    const chair = (sx: number, sy: number, back: boolean) => add(sx + sy - 0.05, () => {
      if (!back) box(sx - 0.45, sy - 0.55, 0, 0.9, 0.3, 16, "#3f6fd8");
      box(sx - 0.4, sy - 0.4, 0, 0.8, 0.8, 6, "#4a78e6");
    });
    for (const h of Object.values(HOMES)) chair(h.seat[0], h.seat[1], h.back);
    for (const [x, y, b] of [[8.5, 10.4, 0], [6.5, 13.6, 1], [10.5, 13.6, 1], [15, 10.4, 0], [19, 10.4, 0], [17, 13.6, 1]] as const) chair(x, y, !!b);
    for (const d of Object.values(DESTS)) if (d.pose === "sit" && d.pts[d.pts.length - 1][1] < 11) chair(...d.pts[d.pts.length - 1], false);
    for (const d of Object.values(DESTS)) if (d.pose === "sit-back") chair(...d.pts[d.pts.length - 1], true);

    // ---------- personas
    const lookOf = (id: string): AgentLook => STAFF[id] ?? AGENTS.find((a) => a.id === id)!.look;
    const blink: Record<string, number> = {};
    const rts: Record<string, RT> = {};
    ACTORS.forEach((id, i) => {
      const [gx, gy] = HOMES[id].seat;
      blink[id] = Math.random() * 4;
      const agent = (IDS as string[]).includes(id) ? (id as AgentId) : null;
      // escalonar los paseos para que siempre haya alguien moviéndose
      rts[id] = { id, agent, gx, gy, mode: "seat", at: "seat", target: "seat", path: [], timer: id === "max" ? 2 : 3 + i * 4 + rnd(0, 5), ft: 0, frame: 0, view: "front" };
    });
    const placePts = (r: RT, at: string): Pt[] => (at === "seat" ? HOMES[r.id].pts : DESTS[at].pts);
    function pathHome(r: RT): Pt[] {
      const h = HOMES[r.id];
      if (r.at === "call") return [...rev(h.call!).slice(1), h.seat];
      return travel(placePts(r, r.at), h.pts);
    }
    function go(r: RT, path: Pt[], target: string) { r.mode = "walk"; r.path = path; r.target = target; }
    function pickDest(r: RT, st: AgentState): string | null {
      const taken = new Set(ACTORS.filter((o) => o !== r.id).flatMap((o) => [rts[o].at, rts[o].target]));
      const opts = Object.entries(DESTS).filter(([k, d]) => !taken.has(k) && d.owner !== r.id
        && (!d.owner || rts[d.owner].mode === "seat") && (r.agent || !d.owner || d.owner !== "max"));
      if (!opts.length) return null;
      const w = opts.map(([, d]) => (st === "descansando" ? (d.chill ? 4 : 1) : r.id === "max" ? (d.owner ? 4 : 1) : d.chill ? 1.5 : 2));
      let x = Math.random() * w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < opts.length; i++) { x -= w[i]; if (x <= 0) return opts[i][0]; }
      return opts[0][0];
    }
    const stateOf = (r: RT): AgentState => (r.agent ? dataRef.current.states[r.agent] : "trabajando");
    const urgent = (r: RT) => !!r.agent && !!dataRef.current.talk[r.agent]?.some((l) => l.urgent);

    function think(r: RT, dt: number) {
      const st = stateOf(r);
      const need = urgent(r);
      if (r.mode === "walk") {
        const [nx, ny] = r.path[0];
        const dx = nx - r.gx, dy = ny - r.gy, dist = Math.hypot(dx, dy), sp = (reduce ? 999 : 2.4) * dt;
        if (dist > 0.01) r.view = dx + dy < -0.01 ? "back" : "front";
        if (dist <= sp) {
          r.gx = nx; r.gy = ny; r.path.shift();
          if (!r.path.length) {
            r.at = r.target;
            if (r.at === "seat") { r.mode = "seat"; r.timer = st === "descansando" ? rnd(8, 18) : r.id === "max" ? rnd(8, 16) : r.agent ? rnd(20, 45) : rnd(25, 60); }
            else if (r.at === "call") { r.mode = "stay"; r.timer = 0; r.view = "front"; }
            else { r.mode = "stay"; const s = DESTS[r.at].stay; r.timer = rnd(s[0], s[1]); }
          }
        } else { r.gx += (dx / dist) * sp; r.gy += (dy / dist) * sp; }
        r.ft += dt; r.frame = [0, 1, 0, 2][Math.floor(r.ft * 8) % 4];
        return;
      }
      r.frame = 0;
      r.timer -= dt;
      if (r.mode === "seat") {
        if (need) go(r, [...HOMES[r.id].call!], "call");
        else if (r.timer <= 0 && !reduce) {
          const k = pickDest(r, st);
          if (k) go(r, travel(HOMES[r.id].pts, DESTS[k].pts), k); else r.timer = rnd(5, 10);
        }
      } else if (r.at === "call") { if (!need) go(r, pathHome(r), "seat"); }
      else if (need) go(r, [...pathHome(r), ...HOMES[r.id].call!], "call");
      else if (r.timer <= 0) go(r, pathHome(r), "seat");
    }

    function bubble(x: number, y: number, st: AgentState) {
      const col = STATE_COLOR[st];
      R(x - 5, y - 9, 11, 9, OUT); R(x - 4, y - 8, 9, 7, "#ffffff"); R(x, y, 1, 2, OUT);
      if (st === "trabajando") for (let k = 0; k < 3; k++) R(x - 3 + k * 3, y - 5, 1, 1, col);
      if (st === "analizando") text(X, "?", x - 1, y - 7, col);
      if (st === "alerta") { R(x, y - 7, 1, 3, col); R(x, y - 3, 1, 1, col); }
      if (st === "descansando") text(X, "Z", x - 1, y - 7, col);
    }
    function tag(x: number, y: number, name: string) {
      const w = textWidth(name) + 4;
      R(x - w / 2, y, w, 8, "#ff5fa2"); text(X, name, x - w / 2 + 2, y + 1.5, "#ffffff");
    }
    function ring(x: number, y: number, c: string, rx = 10) { X.fillStyle = c; X.beginPath(); X.ellipse(x, y, rx, rx * 0.4, 0, 0, 7); X.fill(); }

    const actorItems = ACTORS.map((id) => add(0, (t, d) => {
      const r = rts[id];
      const st = stateOf(r);
      const lk = lookOf(id);
      const [x, y] = P(r.gx, r.gy);
      const pose = r.mode === "stay" && r.at !== "call" ? DESTS[r.at].pose : null;
      const seated = r.mode === "seat" || pose === "sit" || pose === "sit-back";
      const calling = r.mode === "stay" && r.at === "call";
      if (r.agent && d.selected === r.agent) ring(x, y, "rgba(255,95,162,.45)");
      else if (calling) ring(x, y, `rgba(255,95,162,${0.25 + 0.2 * Math.sin(t * 5)})`, 9);
      else if (!seated) ring(x, y, "rgba(59,63,110,.22)", 6);
      blink[id] -= 1 / 30;
      if (blink[id] < -0.12) blink[id] = 2 + Math.random() * 4;
      const closed = blink[id] < 0 || (st === "descansando" && seated);
      let headY: number;
      if (seated) {
        const back = (r.mode === "seat" && HOMES[id].back) || pose === "sit-back";
        if (id === "bark" && !back) {
          const wag = reduce ? 0 : Math.round(Math.sin(t * (st !== "descansando" ? 14 : 5)) * 2);
          R(x + 6, y - 9 + wag, 3, 2, lk.hair); R(x + 8, y - 11 + wag, 2, 2, lk.hl);
        }
        const bob = st === "descansando" && !reduce ? Math.round(Math.sin(t * 1.5)) : 0;
        X.drawImage(sprite(id, lk, back ? "back" : "seat", 0, closed), Math.round(x - 8), Math.round(y - 22 + bob));
        if (r.mode === "seat" && st !== "descansando") { // escribiendo en el teclado
          const tp = reduce ? 0 : Math.floor((t + id.length) * 10) % 2;
          const sk = lk.kind === "dog" ? lk.hl : lk.skin;
          if (back) { R(x - 6, y - 10 - tp, 2, 2, sk); R(x + 4, y - 10 - (1 - tp), 2, 2, sk); }
          else { R(x - 5, y - 8 - tp, 2, 2, sk); R(x + 3, y - 8 - (1 - tp), 2, 2, sk); }
        }
        headY = y - 24;
      } else {
        const view = r.mode === "walk" ? r.view : calling || pose === "stand-front" ? "front" : "back";
        X.drawImage(sprite(id, lk, view, r.frame, closed), Math.round(x - 8), Math.round(y - 25));
        if (calling) { // te saluda con la mano
          const up = reduce ? 0 : Math.floor(t * 4) % 2;
          R(x + 7, y - 15 - up * 2, 2, 5, lk.shirt); R(x + 7, y - 18 - up * 2, 2, 3, lk.kind === "dog" ? lk.hl : lk.skin);
        }
        headY = y - 27;
      }
      if (r.agent) {
        spots.current[r.agent] = [x, y - 12];
        anchors.current[r.agent] = [x, headY - 1];
        if (!talking.current.has(id)) bubble(Math.round(x), Math.round(headY), st);
      }
    }));

    let raf = 0, last = performance.now(), t = 0, acc = 0;
    function frame(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now; t += dt; acc += dt;
      raf = requestAnimationFrame(frame);
      if (acc < 1 / 30) return;
      const step = Math.min(acc, 0.1); acc = 0;
      const d = dataRef.current;
      ACTORS.forEach((id, i) => {
        const r = rts[id];
        think(r, step);
        // sentado en su silla: detrás de su mesa (o delante si trabaja de espaldas); si no, según dónde esté
        actorItems[i].k = r.gx + r.gy + (r.mode === "seat" ? (HOMES[id].back ? 0.2 : 0) : 0.3);
      });

      X.clearRect(0, 0, W, H);
      X.drawImage(bg, 0, 0);
      paintScreens(d, t);
      onPlane(btcPoster, "y", 3.8, 0, 42);
      onPlane(news, "y", 6.4, 0, 40);
      onPlane(tv, "y", 11.4, 0, 44);
      onPlane(flag, "x", 0, 6.8, 40);
      onPlane(wb, "x", 0, 14.6, 38);
      onPlane(picture, "x", 0, 23.6, 36);
      { const [cx, cy] = P(23.2, 0, 38); R(cx - 3, cy - 3, 7, 7, OUT); R(cx - 2, cy - 2, 5, 5, "#ffffff"); R(cx, cy - 2, 1, 3, OUT); const an = t * 0.5; R(cx + Math.round(Math.cos(an) * 2), cy + Math.round(Math.sin(an) * 2), 1, 1, "#e53950"); }
      for (const it of [...items].sort((a, b) => a.k - b.k)) it.f(t, d);
      for (const id of IDS) {
        const [x, y] = P(rts[id].gx, rts[id].gy);
        if (d.selected === id) tag(Math.round(x), Math.round(y + 3), AGENTS.find((a) => a.id === id)!.name);
        // colocar el bocadillo HTML encima de la cabeza
        const el = bubbleEls.current[id], an = anchors.current[id];
        if (el && an) { el.style.left = `${(an[0] / W) * 100}%`; el.style.top = `${(an[1] / H) * 100}%`; el.style.visibility = "visible"; }
      }
    }
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const click = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
    let best: AgentId | null = null, bd = 16;
    for (const [id, [sx, sy]] of Object.entries(spots.current) as [AgentId, Pt][]) {
      const dd = Math.hypot(sx - x, sy - y);
      if (dd < bd) { bd = dd; best = id; }
    }
    onSelect(best);
  };

  return (
    <div className="relative">
      <canvas ref={ref} width={W} height={H} onClick={click} className="pixel block h-auto w-full cursor-pointer rounded-xl bg-[#aeb9e3]"
        role="img" aria-label="Oficina isométrica pixel art: los agentes y la plantilla trabajan, se levantan y se mueven; bandera de España en la pared" />
      {IDS.map((id) => {
        const l = shown[id];
        if (!l) return null;
        const name = AGENTS.find((a) => a.id === id)!.name;
        return (
          <div key={id} ref={(el) => { bubbleEls.current[id] = el; }}
            className={`absolute z-10 hidden w-max max-w-[42%] -translate-x-1/2 -translate-y-full sm:block sm:max-w-[175px] ${l.urgent ? "" : "pointer-events-none"}`}
            style={{ visibility: "hidden" }} role={l.urgent ? "alert" : undefined}>
            <div className={`rounded-lg border-2 px-1.5 py-0.5 text-[9px] leading-tight text-[#1d1530] shadow-md sm:text-[11px] ${l.urgent ? "border-[#ff5fa2] bg-[#fff0f7]" : "border-[#3b3f6e] bg-white/95"}`}>
              <b className="font-pixel">{name}{l.urgent ? " · te toca" : ""}:</b> {l.text}
              {l.href && (
                <Link href={l.href} className="mt-0.5 block w-fit rounded bg-[#ff5fa2] px-1.5 font-semibold text-white hover:bg-[#e2468a]">
                  {l.cta ?? "Ir"} →
                </Link>
              )}
            </div>
            <div className={`mx-auto h-0 w-0 border-x-[5px] border-t-[6px] border-x-transparent ${l.urgent ? "border-t-[#ff5fa2]" : "border-t-[#3b3f6e]"}`} />
          </div>
        );
      })}
      {/* en el móvil no caben encima de la oficina: los avisos que te tocan van en lista */}
      <ul className="mt-2 space-y-1.5 sm:hidden">
        {IDS.filter((id) => shown[id]?.urgent).map((id) => (
          <li key={id} className="rounded-lg border-2 border-[#ff5fa2] bg-[#fff0f7] px-2 py-1 text-xs text-[#1d1530]">
            <b className="font-pixel">{AGENTS.find((a) => a.id === id)!.name} · te toca:</b> {shown[id]!.text}{" "}
            {shown[id]!.href && <Link href={shown[id]!.href!} className="font-semibold text-[#c2185b] underline">{shown[id]!.cta ?? "Ir"} →</Link>}
          </li>
        ))}
      </ul>
    </div>
  );
}
