"use client";
// Oficina del AI Headquarters: 10 despachos con mesa, silla, ordenador y zona propia, en pixel art isométrico
// generado por código (dibujo original). Cada agente se mueve según su estado REAL (o de demo, marcado):
//   Working → sentado tecleando, pantalla con código · Thinking → se levanta y da vueltas por su despacho
//   Idle → descansa: sofá, café, agua · Waiting for Approval → sale a la puerta y te llama, con la burbuja
//   de APROBAR / RECHAZAR · Completed → sentado, se estira, marca verde.
import { useEffect, useRef, useState } from "react";
import { STATE_STYLE, useHQ, type Agent, type Approval, type HQState } from "@/lib/hq";
import { shade, sprite, text, textWidth } from "@/components/office/sprites";
import { ApprovalCard, StatePill } from "./ui";

const W = 448, H = 278, OX = 200, OY = 54, OUT = "#07080d";
const GX = 30, GY = 24, WALL = 46, LANE = 11.8;
const P = (gx: number, gy: number, gz = 0): [number, number] => [OX + (gx - gy) * 8, OY + (gx + gy) * 4 - gz];
type Pt = [number, number];
type Pose = "seat" | "seat-back" | "front" | "back" | "sit";

// ---------------------------------------------------------------- plano: nodos y caminos
type Node = { p: Pt; pose: Pose; kind: "seat" | "call" | "pace" | "lounge" | "path"; chill?: boolean; stay?: [number, number] };
const NODES: Record<string, Node> = {};
const EDGES: Record<string, string[]> = {};
const link = (a: string, b: string) => { (EDGES[a] ??= []).push(b); (EDGES[b] ??= []).push(a); };
const lanePts: number[] = [];
const node = (id: string, p: Pt, pose: Pose = "front", kind: Node["kind"] = "path", extra: Partial<Node> = {}) => { NODES[id] = { p, pose, kind, ...extra }; };

function office(i: number) {
  const front = i >= 5, x0 = (i % 5) * 6;
  if (!front) {
    node(`${i}:seat`, [x0 + 3, 1.6], "seat", "seat");
    node(`${i}:b`, [x0 + 0.9, 1.6]); node(`${i}:c`, [x0 + 0.9, 5.0]); node(`${i}:d`, [x0 + 3, 6.6]);
    node(`${i}:door`, [x0 + 3, 8.0]); node(`${i}:call`, [x0 + 3, 9.5], "front", "call");
    node(`${i}:p1`, [x0 + 1.3, 5.6], "front", "pace"); node(`${i}:p2`, [x0 + 4.8, 5.6], "front", "pace");
    link(`${i}:seat`, `${i}:b`); link(`${i}:b`, `${i}:c`); link(`${i}:c`, `${i}:d`); link(`${i}:d`, `${i}:door`);
    link(`${i}:c`, `${i}:p1`); link(`${i}:p1`, `${i}:p2`); link(`${i}:d`, `${i}:p2`);
  } else {
    node(`${i}:seat`, [x0 + 2.4, 20.4], "seat-back", "seat");
    node(`${i}:b`, [x0 + 0.8, 20.4]); node(`${i}:c`, [x0 + 0.8, 17.4]); node(`${i}:d`, [x0 + 3, 16.7]);
    node(`${i}:door`, [x0 + 3, 15.6]); node(`${i}:call`, [x0 + 3, 14.2], "front", "call");
    node(`${i}:p1`, [x0 + 0.9, 22.7], "front", "pace"); node(`${i}:p2`, [x0 + 4.9, 22.7], "front", "pace");
    link(`${i}:seat`, `${i}:b`); link(`${i}:b`, `${i}:c`); link(`${i}:c`, `${i}:d`); link(`${i}:d`, `${i}:door`);
    link(`${i}:b`, `${i}:p1`); link(`${i}:p1`, `${i}:p2`);
  }
  node(`L:${x0 + 3}`, [x0 + 3, LANE]); lanePts.push(x0 + 3);
  link(`${i}:door`, `L:${x0 + 3}`); link(`${i}:door`, `${i}:call`); link(`${i}:call`, `L:${x0 + 3}`);
}
for (let i = 0; i < 10; i++) office(i);
const LOUNGE: [string, number, Pt, Pose, [number, number]][] = [
  ["sofaL1", 2.6, [1.8, 10.6], "sit", [12, 22]], ["sofaL2", 2.6, [1.8, 12.9], "sit", [12, 22]],
  ["cafe1", 14.2, [14.2, 10.6], "back", [6, 11]], ["cafe2", 15.8, [15.8, 10.6], "back", [6, 11]],
  ["agua", 21.3, [21.3, 13.4], "front", [5, 9]], ["charla", 9.4, [9.4, 13.3], "front", [6, 10]],
  ["sofaR1", 27.4, [28.2, 10.8], "sit", [12, 22]], ["sofaR2", 27.4, [28.2, 12.8], "sit", [12, 22]],
];
for (const [id, lx, p, pose, stay] of LOUNGE) {
  if (!lanePts.includes(lx)) { node(`L:${lx}`, [lx, LANE]); lanePts.push(lx); }
  node(`d:${id}`, p, pose, "lounge", { chill: true, stay });
  link(`d:${id}`, `L:${lx}`);
}
lanePts.sort((a, b) => a - b).forEach((x, k) => k && link(`L:${lanePts[k - 1]}`, `L:${x}`));

function findPath(from: string, to: string): string[] {
  const dist: Record<string, number> = { [from]: 0 }, prev: Record<string, string> = {}, todo = new Set([from]);
  while (todo.size) {
    let u = ""; for (const n of todo) if (!u || dist[n] < dist[u]) u = n;
    todo.delete(u);
    if (u === to) break;
    for (const v of EDGES[u] ?? []) {
      const d = dist[u] + Math.hypot(NODES[u].p[0] - NODES[v].p[0], NODES[u].p[1] - NODES[v].p[1]);
      if (dist[v] === undefined || d < dist[v]) { dist[v] = d; prev[v] = u; todo.add(v); }
    }
  }
  const out: string[] = [];
  for (let n = to; n && n !== from; n = prev[n]) out.unshift(n);
  return out;
}

type RT = { id: string; desk: number; gx: number; gy: number; at: string; path: string[]; walking: boolean; timer: number; ft: number; frame: number; view: "front" | "back" };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const rgba = (hex: string, a: number) => { const v = parseInt(hex.slice(1), 16); return `rgba(${v >> 16 & 255},${v >> 8 & 255},${v & 255},${a})`; };

export function HQOffice({ selected, onSelect, compact = false }: { selected: string | null; onSelect: (id: string | null) => void; compact?: boolean }) {
  const { data } = useHQ();
  const ref = useRef<HTMLCanvasElement>(null);
  const agentsRef = useRef<Agent[]>([]);
  const selRef = useRef<string | null>(selected);
  agentsRef.current = data?.agents ?? [];
  selRef.current = selected;
  const labelEls = useRef<Record<string, HTMLDivElement | null>>({});
  const spots = useRef<Record<string, Pt>>({});
  const approvalsBy: Record<string, Approval> = {};
  for (const ap of data?.approvals ?? []) if (!approvalsBy[ap.agent_id]) approvalsBy[ap.agent_id] = ap;
  // solo una burbuja grande a la vez (la más antigua, o la que elijas); el resto, una píldora que la abre
  const [focusAp, setFocusAp] = useState<number | null>(null);
  const shownAp = Object.values(approvalsBy).find((a) => a.id === focusAp)?.id ?? Object.values(approvalsBy).sort((a, b) => a.id - b.id)[0]?.id;

  useEffect(() => {
    const cv = ref.current!;
    const X = cv.getContext("2d")!;
    X.imageSmoothingEnabled = false;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let C = X;
    const R = (x: number, y: number, w: number, h: number, c: string) => { C.fillStyle = c; C.fillRect(Math.round(x), Math.round(y), w, h); };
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
        for (let k = 0; k + 1 < xs.length; k += 2) { const a = Math.round(xs[k]), b = Math.round(xs[k + 1]); if (b > a) C.fillRect(a, y, b - a, 1); }
      }
    }
    function line(a: Pt, b: Pt, c: string) {
      let x0 = Math.round(a[0]), y0 = Math.round(a[1]);
      const x1 = Math.round(b[0]), y1 = Math.round(b[1]);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      C.fillStyle = c;
      for (;;) { C.fillRect(x0, y0, 1, 1); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
    }
    function box(gx: number, gy: number, gz: number, w: number, d: number, h: number, top: string, left?: string, right?: string, ol: string | null = OUT) {
      left ??= shade(top, -18); right ??= shade(top, -32);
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
    // cristal translúcido (sin contorno grueso, con canto luminoso)
    function glass(gx: number, gy: number, w: number, d: number, h: number) {
      const t: Pt[] = [P(gx, gy, h), P(gx + w, gy, h), P(gx + w, gy + d, h), P(gx, gy + d, h)];
      const l: Pt[] = [P(gx, gy + d, 0), P(gx + w, gy + d, 0), P(gx + w, gy + d, h), P(gx, gy + d, h)];
      const r: Pt[] = [P(gx + w, gy, 0), P(gx + w, gy + d, 0), P(gx + w, gy + d, h), P(gx + w, gy, h)];
      poly(l, "rgba(140,180,255,.10)"); poly(r, "rgba(140,180,255,.07)"); poly(t, "rgba(190,215,255,.5)");
      line(l[3], l[2], "rgba(190,215,255,.45)"); line(r[3], r[2], "rgba(190,215,255,.35)");
      line(l[0], l[1], "rgba(120,150,220,.35)");
    }
    function onPlane(tex: HTMLCanvasElement, plane: "y" | "x", a: number, b: number, zTop: number) {
      X.save();
      const [x, y] = P(a, b, zTop);
      X.setTransform(1, plane === "y" ? 0.5 : -0.5, 0, 1, x, y);
      X.imageSmoothingEnabled = false;
      X.drawImage(tex, 0, 0);
      X.restore();
    }
    const mk = (w: number, h: number, paint?: (r: (x: number, y: number, w: number, h: number, c: string) => void, g: CanvasRenderingContext2D) => void) => {
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      if (paint) { const g = c.getContext("2d")!; paint((x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); }, g); }
      return c;
    };

    // ---------- texturas
    const flag = mk(36, 24, (r) => { // bandera de España
      r(0, 0, 36, 24, "#c60b1e"); r(0, 6, 36, 12, "#ffc400");
      r(7, 8, 1, 8, "#e8e8e8"); r(17, 8, 1, 8, "#e8e8e8"); r(6, 7, 3, 1, "#b8860b"); r(16, 7, 3, 1, "#b8860b");
      r(9, 6, 7, 1, "#b8860b"); r(10, 5, 1, 1, "#b8860b"); r(12, 4, 1, 2, "#b8860b"); r(14, 5, 1, 1, "#b8860b");
      r(9, 7, 7, 9, "#7a1220"); r(10, 8, 2, 3, "#c60b1e"); r(10, 9, 2, 1, "#e0b000"); r(13, 8, 2, 3, "#f2f2f2");
      r(13, 9, 2, 1, "#8e3f8e"); r(10, 12, 2, 3, "#e0b000"); r(10, 13, 2, 1, "#c60b1e"); r(13, 12, 2, 3, "#c60b1e");
      r(13, 13, 2, 1, "#e0b000"); r(12, 11, 1, 1, "#4a6fd6");
      for (let y = 0; y < 24; y++) { r(26, y, 1, 1, "rgba(0,0,0,.1)"); r(31, y, 1, 1, "rgba(255,255,255,.08)"); }
    });
    const art = (c1: string, c2: string) => mk(14, 10, (r) => { r(0, 0, 14, 10, "#0c0e16"); r(1, 1, 12, 8, c1); r(1, 6, 12, 3, c2); r(8, 2, 2, 2, "#ffe7a3"); });
    const arts = [art("#2b3d74", "#3f5fae"), art("#3a2452", "#7a3f8e"), art("#1f4a49", "#2f7d6a"), art("#4a2b1f", "#a0522d"), art("#24304f", "#5b6fa8")];
    const plates: Record<string, HTMLCanvasElement> = {};
    const plate = (a: Agent) => {
      const k = `${a.name}|${a.color}`;
      return (plates[k] ??= mk(textWidth(a.name) + 8, 9, (r, g) => {
        const w = textWidth(a.name) + 8;
        r(0, 0, w, 9, "#0c0e16"); r(0, 8, w, 1, a.color); r(1, 1, 2, 6, a.color);
        text(g, a.name, 5, 2, a.color);
      }));
    };
    const screens: Record<number, HTMLCanvasElement> = {};
    const scr = (i: number) => (screens[i] ??= mk(14, 10));
    const totem = mk(16, 26);

    function paintScreen(i: number, a: Agent | undefined, t: number) {
      const g = scr(i).getContext("2d")!;
      const st = (a?.enabled ? a.status : "Idle") as HQState;
      const col = a?.color ?? "#5ef2c6";
      g.fillStyle = "#05070c"; g.fillRect(0, 0, 14, 10);
      if (!a?.enabled) return;
      if (st === "Working") {
        const off = reduce ? 0 : Math.floor(t * 3);
        for (let k = 0; k < 4; k++) {
          const w = 3 + ((k + off) * 7 + i * 3) % 8;
          g.fillStyle = k % 2 ? col : "#7f8bb3"; g.fillRect(1 + ((k + off) % 3), 1 + k * 2, w, 1);
        }
      } else if (st === "Thinking") {
        const s = reduce ? 0 : Math.floor(t * 4) % 3;
        for (let k = 0; k < 3; k++) { g.fillStyle = k === s ? "#c4b5fd" : "#4c3d7a"; g.fillRect(3 + k * 3, 4, 2, 2); }
      } else if (st === "Waiting for Approval") {
        g.fillStyle = reduce || Math.floor(t * 2) % 2 ? "#ff5fa2" : "#7a2350"; g.fillRect(6, 1, 2, 5); g.fillRect(6, 7, 2, 2);
      } else if (st === "Completed") {
        g.fillStyle = "#3ddc97"; g.fillRect(3, 5, 2, 2); g.fillRect(5, 6, 2, 2); g.fillRect(7, 4, 2, 2); g.fillRect(9, 2, 2, 2);
      } else {
        g.fillStyle = rgba(col, 0.35); g.fillRect(5, 3, 4, 4); g.fillStyle = "#05070c"; g.fillRect(6, 4, 2, 2);
      }
    }
    function paintTotem(agents: Agent[], t: number) {
      const g = totem.getContext("2d")!;
      g.fillStyle = "#0a0c14"; g.fillRect(0, 0, 16, 26); g.fillStyle = "#1b2035"; g.fillRect(0, 0, 16, 1);
      text(g, "HQ", 4, 2, "#5ef2c6");
      const states: HQState[] = ["Working", "Thinking", "Waiting for Approval", "Completed", "Idle"];
      states.forEach((s, k) => {
        const n = agents.filter((a) => a.enabled && a.status === s).length;
        g.fillStyle = STATE_STYLE[s].color; g.fillRect(2, 9 + k * 3, 1, 2);
        g.fillStyle = rgba(STATE_STYLE[s].color, 0.8); g.fillRect(4, 9 + k * 3, Math.min(10, n * 2), 2);
      });
      if (!reduce && Math.floor(t * 2) % 2) { g.fillStyle = "#5ef2c6"; g.fillRect(13, 2, 1, 1); }
    }

    // ---------- fondo fijo: suelo y paredes
    const bg = mk(W, H);
    C = bg.getContext("2d")!;
    {
      const quad = (x0: number, y0: number, x1: number, y1: number, c: string) => poly([P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], c);
      for (let gx = 0; gx < GX; gx++) for (let gy = 0; gy < GY; gy++) {
        const corridor = gy >= 8 && gy < 15.6;
        quad(gx, gy, gx + 1, gy + 1, corridor ? ((gx + gy) % 2 ? "#232838" : "#21263a") : ((gx + gy) % 2 ? "#1a1e2c" : "#181c29"));
      }
      for (let i = 0; i <= GX; i++) line(P(i, 0), P(i, GY), "rgba(255,255,255,.025)");
      for (let j = 0; j <= GY; j++) line(P(0, j), P(GX, j), "rgba(255,255,255,.025)");
      quad(2.4, 11.2, 27.8, 12.4, "#2a3045"); // pasillo central
      quad(0.4, 9.2, 3.4, 14.4, "#2a2440"); quad(26.6, 9.4, 29.6, 14.2, "#1f2f3a"); // alfombras de descanso
      // paredes exteriores (fondo e izquierda)
      poly([P(0, 0, 0), P(GX, 0, 0), P(GX, 0, WALL), P(0, 0, WALL)], "#161a27");
      poly([P(0, 0, 0), P(0, GY, 0), P(0, GY, WALL), P(0, 0, WALL)], "#12151f");
      poly([P(0, 0, 0), P(GX, 0, 0), P(GX, 0, 4), P(0, 0, 4)], "#252a3d");
      poly([P(0, 0, 0), P(0, GY, 0), P(0, GY, 4), P(0, 0, 4)], "#20253a");
      poly([P(0, 0, WALL), P(GX, 0, WALL), P(GX, -0.6, WALL), P(0, -0.6, WALL)], "#272c42");
      poly([P(0, 0, WALL), P(0, GY, WALL), P(-0.6, GY, WALL), P(-0.6, 0, WALL)], "#22273c");
      line(P(0, 0, 0), P(0, 0, WALL), OUT); line(P(GX, 0, 0), P(GX, 0, WALL), OUT); line(P(0, GY, 0), P(0, GY, WALL), OUT);
      // ventanas altas con luz nocturna de ciudad
      const win = (plane: "y" | "x", a: number, b: number) => {
        const q = (u: number, z: number): Pt => (plane === "y" ? P(u, 0, z) : P(0, u, z));
        poly([q(a, 22), q(b, 22), q(b, 40), q(a, 40)], "#0b1020");
        poly([q(a + 0.12, 23), q(b - 0.12, 23), q(b - 0.12, 39), q(a + 0.12, 39)], "#111a33");
        for (let k = 0; k < 7; k++) { const u = a + 0.3 + ((k * 0.37) % (b - a - 0.5)); const z = 24 + (k * 5) % 12; poly([q(u, z), q(u + 0.12, z), q(u + 0.12, z + 1), q(u, z + 1)], k % 3 ? "#3a4a7a" : "#c9a64a"); }
        line(q((a + b) / 2, 23), q((a + b) / 2, 39), "#1f2742");
      };
      for (let c = 0; c < 5; c++) win("y", c * 6 + 4.2, c * 6 + 5.6);
      win("x", 1.2, 2.8); win("x", 16.6, 18.2);
    }
    C = X;

    // ---------- muebles, ordenados por profundidad
    type Item = { k: number; f: (t: number) => void };
    const items: Item[] = [];
    const add = (k: number, f: Item["f"]) => { const it = { k, f }; items.push(it); return it; };
    const B = (gx: number, gy: number, gz: number, w: number, d: number, h: number, top: string, l?: string, r?: string) =>
      add(gx + w / 2 + gy + d / 2, () => box(gx, gy, gz, w, d, h, top, l, r));
    const plant = (gx: number, gy: number, big = false) => add(gx + gy + 0.6, () => {
      box(gx, gy, 0, 0.7, 0.7, 6, "#3a3f55");
      const s = big ? 1.25 : 1;
      box(gx - 0.15 * s, gy - 0.15 * s, 6, 1 * s, 1 * s, 7 * s, "#2f8f63", "#24744f", "#1c5c3f");
      box(gx + 0.05, gy + 0.05, 6 + 7 * s, 0.6 * s, 0.6 * s, 5 * s, "#3fae7a", "#2f8f63", "#24744f");
    });
    const agentAt = (desk: number) => agentsRef.current.find((a) => a.desk === desk);
    const stOf = (a: Agent | undefined): HQState => (a?.enabled ? a.status : "Idle");

    for (let i = 0; i < 10; i++) {
      const front = i >= 5, x0 = (i % 5) * 6;
      if (!front) {
        // despacho del fondo: mesa delante del agente (lo vemos de cara)
        B(x0 + 1.5, 2.35, 0, 3.0, 1.1, 10, "#2e3348");
        add(x0 + 3.9 + 2.6, () => {
          const a = agentAt(i), st = stOf(a);
          box(x0 + 3.6, 2.45, 10, 1.0, 0.25, 9, "#1d2132", "#181b29", "#131624");      // monitor (de espaldas)
          box(x0 + 3.95, 2.7, 10, 0.25, 0.2, 2, "#1d2132");
          box(x0 + 3.65, 2.67, 13, 0.9, 0.04, 1, a?.enabled ? STATE_STYLE[st].color : "#2a2f45", undefined, undefined, null); // luz de estado
          box(x0 + 1.8, 2.6, 10, 1.1, 0.7, 1, "#3a4058");                                // portátil
          box(x0 + 1.85, 2.55, 11, 1.0, 0.12, 6, "#2a2f45", "#23283b", "#1c2031");
          box(x0 + 3.0, 2.9, 10, 0.3, 0.3, 2, "#e6e9f5");                                // taza
        });
        add(x0 + 0.7 + 0.4, () => {  // estantería con libros
          box(x0 + 0.25, 0.1, 0, 0.9, 0.6, 24, "#262b3f", "#20253a", "#1b1f31");
          for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++)
            box(x0 + 0.35 + j * 0.27, 0.5, 5 + k * 6, 0.2, 0.15, 4, ["#5b6fa8", "#a0522d", "#2f7d6a", "#7a3f8e"][(k + j + i) % 4], undefined, undefined, null);
        });
        plant(x0 + 5.0, 0.4);
        // mampara de cristal entre despachos y frontal con puerta
        if (i > 0) for (let g = 0; g < 8; g += 1) add(x0 + g + 0.5 + 0.1, () => glass(x0 - 0.05, g, 0.1, 1, 26));
        for (const [a0, a1] of [[x0, x0 + 2.3], [x0 + 3.7, x0 + 6]] as const)
          for (let g = a0; g < a1 - 0.01; g += 1) { const w = Math.min(1, a1 - g); add(g + w / 2 + 8 + 0.3, () => glass(g, 7.95, w, 0.1, 12)); }
      } else {
        // despacho delantero: el agente de espaldas, vemos su pantalla
        B(x0 + 1.4, 18.6, 0, 3.4, 1.1, 10, "#2e3348");
        add(x0 + 3.8 + 18.8 + 0.2, () => {
          box(x0 + 2.9, 18.65, 10, 1.8, 0.3, 12, "#141724", "#10131e", "#0d0f19");
          onPlane(scr(i), "y", x0 + 3.0, 18.95, 21);
          box(x0 + 3.65, 18.7, 10, 0.3, 0.2, 1, "#141724");
          box(x0 + 1.6, 19.1, 10, 1.0, 0.4, 1, "#3a4058");                                 // teclado
          box(x0 + 4.3, 19.3, 10, 0.3, 0.3, 2, "#e6e9f5");
        });
        add(x0 + 0.8 + 16.3, () => { box(x0 + 0.3, 15.9, 0, 1.2, 0.7, 9, "#262b3f"); box(x0 + 0.5, 16.0, 9, 0.5, 0.4, 3, "#e6e9f5"); });
        plant(x0 + 5.0, 16.1);
        if (i > 5) for (let g = 15.6; g < 24 - 0.01; g += 1) { const d = Math.min(1, 24 - g); add(x0 + g + d / 2 + 0.1, () => glass(x0 - 0.05, g, 0.1, d, 22)); }
        for (const [a0, a1] of [[x0, x0 + 2.3], [x0 + 3.7, x0 + 6]] as const)
          for (let g = a0; g < a1 - 0.01; g += 1) { const w = Math.min(1, a1 - g); add(g + w / 2 + 15.6 - 0.3, () => glass(g, 15.55, w, 0.1, 12)); }
      }
    }
    for (let g = 0; g < 8; g += 1) add(29.9 + g + 0.5, () => glass(29.85, g, 0.1, 1, 26));
    for (let g = 15.6; g < 24 - 0.01; g += 1) { const d = Math.min(1, 24 - g); add(29.9 + g + d / 2, () => glass(29.85, g, 0.1, d, 22)); }

    // zona común: sofás, café, agua, tótem con el estado de la oficina
    add(0.8 + 11.8, () => {
      box(0.25, 9.6, 0, 0.5, 4.4, 12, "#3b3f8e"); box(0.75, 9.6, 0, 1.0, 4.4, 6, "#4a50a8");
      box(0.25, 9.3, 0, 1.5, 0.4, 9, "#3b3f8e"); box(0.25, 14.0, 0, 1.5, 0.4, 9, "#3b3f8e");
    });
    add(2.9 + 11.8, () => { box(2.5, 11.3, 0, 0.9, 0.9, 4, "#2e3348"); box(2.75, 11.55, 4, 0.3, 0.3, 2, "#e6e9f5"); });
    add(15 + 9.5, () => {
      box(13.4, 9.0, 0, 3.2, 1.0, 10, "#2e3348");
      box(13.7, 9.1, 10, 0.8, 0.6, 8, "#11131c"); box(13.85, 9.65, 13, 0.5, 0.06, 1, "#5ef2c6", undefined, undefined, null);
      box(14.9, 9.3, 10, 0.3, 0.3, 2, "#e6e9f5"); box(15.4, 9.2, 10, 0.9, 0.6, 4, "#3a4058");
    });
    add(21.3 + 14.9, () => { box(20.95, 14.6, 0, 0.7, 0.7, 10, "#cfd6ea"); box(21.0, 14.65, 10, 0.6, 0.6, 7, "rgba(120,190,255,.75)", "rgba(100,170,240,.7)", "rgba(80,150,220,.7)"); });
    add(29.4 + 11.8, () => {
      box(29.2, 9.8, 0, 0.6, 4.0, 12, "#24535a"); box(28.6, 9.8, 0, 0.6, 4.0, 6, "#2f6b73");
      box(28.6, 9.5, 0, 1.2, 0.35, 9, "#24535a"); box(28.6, 13.8, 0, 1.2, 0.35, 9, "#24535a");
    });
    add(24.6 + 9.4, () => { box(24.1, 9.2, 0, 1.0, 0.3, 32, "#141724", "#10131e", "#0d0f19"); onPlane(totem, "y", 24.15, 9.5, 30); });
    plant(8.4, 9.0, true); plant(19.6, 9.0); plant(6.0, 14.6); plant(11.6, 14.6, true); plant(26.4, 14.6);

    // sillas (no se mueven aunque el agente se levante)
    const chair = (i: number) => {
      const [sx, sy] = NODES[`${i}:seat`].p, back = i < 5;
      add(sx + sy - 0.05, () => {
        if (back) box(sx - 0.45, sy - 0.6, 0, 0.9, 0.3, 17, "#30354d");
        box(sx - 0.4, sy - 0.4, 0, 0.8, 0.8, 6, "#3b4160");
      });
    };
    for (let i = 0; i < 10; i++) chair(i);

    // ---------- personas
    const rts: Record<string, RT> = {};
    const blink: Record<string, number> = {};
    function sync() {
      for (const a of agentsRef.current) {
        if (rts[a.id] && rts[a.id].desk === a.desk) continue;
        const seat = `${a.desk}:seat`;
        if (!NODES[seat]) continue;
        const [gx, gy] = NODES[seat].p;
        rts[a.id] = { id: a.id, desk: a.desk, gx, gy, at: seat, path: [], walking: false, timer: rnd(3, 25), ft: 0, frame: 0, view: "front" };
        blink[a.id] = Math.random() * 4;
      }
    }
    const occupied = (id: string) => Object.values(rts).some((r) => r.at === id || r.path[r.path.length - 1] === id);
    function go(r: RT, to: string) {
      const p = findPath(r.at, to);
      if (!p.length) return;
      r.path = p; r.walking = true;
    }
    function think(r: RT, a: Agent, dt: number) {
      const st = stOf(a), seat = `${r.desk}:seat`, call = `${r.desk}:call`;
      if (r.walking) {
        const [nx, ny] = NODES[r.path[0]].p;
        const dx = nx - r.gx, dy = ny - r.gy, dist = Math.hypot(dx, dy), sp = (reduce ? 999 : 2.3) * dt;
        if (dist > 0.01) r.view = dx + dy < -0.01 ? "back" : "front";
        if (dist <= sp) {
          r.gx = nx; r.gy = ny; r.at = r.path.shift()!;
          if (!r.path.length) {
            r.walking = false;
            const n = NODES[r.at];
            r.timer = n.kind === "seat" ? (st === "Idle" ? rnd(12, 30) : rnd(5, 9)) : n.kind === "pace" ? rnd(2, 4.5) : n.stay ? rnd(...n.stay) : 0;
          }
        } else { r.gx += (dx / dist) * sp; r.gy += (dy / dist) * sp; }
        r.ft += dt; r.frame = [0, 1, 0, 2][Math.floor(r.ft * 8) % 4];
        return;
      }
      r.frame = 0;
      r.timer -= dt;
      const here = NODES[r.at];
      if (!a.enabled) { if (r.at !== seat) go(r, seat); return; }
      if (st === "Waiting for Approval") { if (r.at !== call) go(r, call); return; }
      if (here.kind === "call") { go(r, seat); return; }
      if (st === "Working" || st === "Completed") { if (r.at !== seat) go(r, seat); return; }
      if (st === "Thinking") {
        if (r.timer > 0 || reduce) return;
        if (here.kind === "pace") go(r, Math.random() < 0.25 ? seat : r.at.endsWith("p1") ? `${r.desk}:p2` : `${r.desk}:p1`);
        else if (here.kind === "seat") go(r, `${r.desk}:${Math.random() < 0.5 ? "p1" : "p2"}`);
        else go(r, seat);
        return;
      }
      // Idle: descanso por la oficina
      if (r.timer > 0 || reduce) return;
      if (here.kind === "seat") {
        const free = LOUNGE.map((l) => `d:${l[0]}`).filter((d) => !occupied(d));
        if (free.length && Math.random() < 0.7) go(r, free[Math.floor(Math.random() * free.length)]);
        else r.timer = rnd(8, 16);
      } else go(r, seat);
    }

    function thought(x: number, y: number, st: HQState, t: number, col: string) {
      const c = STATE_STYLE[st].color;
      if (st === "Working") {
        R(x - 6, y - 8, 13, 7, "#0b0d16"); R(x - 5, y - 7, 11, 5, "#161a2a");
        const k = reduce ? 0 : Math.floor(t * 5) % 3;
        for (let j = 0; j < 3; j++) R(x - 3 + j * 3, y - 5, 2, 1, j === k ? c : rgba(c, 0.35));
        R(x - 1, y - 1, 2, 1, "#0b0d16");
      } else if (st === "Thinking") {
        R(x - 6, y - 11, 13, 8, "#0b0d16"); R(x - 5, y - 10, 11, 6, "#241d3d");
        const k = reduce ? 1 : Math.floor(t * 3) % 4;
        for (let j = 0; j < 3; j++) R(x - 3 + j * 3, y - 7, 2, 2, j < k ? "#c4b5fd" : "#4c3d7a");
        R(x - 2, y - 2, 2, 2, "#241d3d"); R(x - 4, y + 1, 1, 1, "#241d3d");
      } else if (st === "Completed") {
        R(x - 5, y - 10, 11, 9, "#0b0d16"); R(x - 4, y - 9, 9, 7, "#123a2b");
        R(x - 2, y - 6, 1, 1, c); R(x - 1, y - 5, 1, 1, c); R(x, y - 6, 1, 1, c); R(x + 1, y - 7, 1, 1, c); R(x + 2, y - 8, 1, 1, c);
      } else if (st === "Waiting for Approval") {
        const on = reduce || Math.floor(t * 3) % 2;
        R(x - 4, y - 11, 9, 10, "#0b0d16"); R(x - 3, y - 10, 7, 8, on ? "#ff5fa2" : "#7a2350");
        R(x, y - 9, 1, 4, "#fff"); R(x, y - 4, 1, 1, "#fff");
      }
      void col;
    }

    const actorItems: Record<string, Item> = {};
    function ensureItems() {
      for (const id of Object.keys(rts)) if (!actorItems[id]) actorItems[id] = add(0, (t) => drawActor(id, t));
    }
    const anchors: Record<string, Pt> = {};
    function drawActor(id: string, t: number) {
      const r = rts[id], a = agentsRef.current.find((x) => x.id === id);
      if (!a) return;
      const st = stOf(a);
      const n = NODES[r.at];
      const [x, y] = P(r.gx, r.gy);
      const pose: Pose = r.walking ? (r.view === "back" ? "back" : "front") : n.pose;
      const seated = pose === "seat" || pose === "seat-back" || pose === "sit";
      const sel = selRef.current === id;
      if (sel) { X.fillStyle = rgba(a.color, 0.4); X.beginPath(); X.ellipse(x, y, 11, 4.4, 0, 0, 7); X.fill(); }
      else if (n.kind === "call" && !r.walking) { X.fillStyle = `rgba(255,95,162,${0.25 + 0.2 * Math.sin(t * 5)})`; X.beginPath(); X.ellipse(x, y, 10, 4, 0, 0, 7); X.fill(); }
      else if (!seated) { X.fillStyle = "rgba(0,0,0,.35)"; X.beginPath(); X.ellipse(x, y, 6, 2.4, 0, 0, 7); X.fill(); }
      blink[id] -= 1 / 30;
      if (blink[id] < -0.12) blink[id] = 2 + Math.random() * 4;
      const closed = blink[id] < 0 || (!a.enabled) || (pose === "sit" && st === "Idle" && Math.sin(t * 0.7 + a.desk) > 0.4);
      X.globalAlpha = a.enabled ? 1 : 0.45;
      let headY: number;
      if (seated) {
        const back = pose === "seat-back";
        const stretch = st === "Completed" && !reduce && Math.sin(t * 1.3 + a.desk) > 0.55;
        X.drawImage(sprite(`hq-${id}`, a.look, back ? "back" : "seat", 0, closed), Math.round(x - 8), Math.round(y - 22));
        const sk = a.look.kind === "dog" ? a.look.hl : a.look.skin;
        if (pose !== "sit" && st === "Working" && a.enabled) { // tecleando
          const tp = reduce ? 0 : Math.floor((t + a.desk * 0.37) * 10) % 2;
          if (back) { R(x - 6, y - 10 - tp, 2, 2, sk); R(x + 4, y - 10 - (1 - tp), 2, 2, sk); }
          else { R(x - 5, y - 8 - tp, 2, 2, sk); R(x + 3, y - 8 - (1 - tp), 2, 2, sk); }
        }
        if (stretch) { R(x - 8, y - 25, 2, 7, a.look.shirt); R(x + 6, y - 25, 2, 7, a.look.shirt); R(x - 8, y - 27, 2, 2, sk); R(x + 6, y - 27, 2, 2, sk); }
        if (a.look.kind === "dog" && !back && st !== "Idle") { const wag = reduce ? 0 : Math.round(Math.sin(t * 14) * 2); R(x + 6, y - 9 + wag, 3, 2, a.look.hair); }
        headY = y - 24;
      } else {
        X.drawImage(sprite(`hq-${id}`, a.look, pose === "back" ? "back" : "front", r.frame, closed), Math.round(x - 8), Math.round(y - 25));
        if (n.kind === "call" && !r.walking) { // te llama con la mano
          const up = reduce ? 0 : Math.floor(t * 4) % 2;
          R(x + 7, y - 15 - up * 2, 2, 5, a.look.shirt); R(x + 7, y - 18 - up * 2, 2, 3, a.look.kind === "dog" ? a.look.hl : a.look.skin);
        }
        if (n.kind === "pace" && !r.walking && st === "Thinking") { // mano en la barbilla
          R(x - 1, y - 14, 2, 3, a.look.kind === "dog" ? a.look.hl : a.look.skin);
        }
        headY = y - 27;
      }
      X.globalAlpha = 1;
      spots.current[id] = [x, y - 12];
      anchors[id] = [x, headY - 1];
      if (a.enabled && st !== "Idle") thought(Math.round(x), Math.round(headY - 1), st, t, a.color);
      else if (a.enabled && pose === "sit") { const z = reduce ? 0 : Math.floor(t * 1.5) % 3; text(X, "z", Math.round(x + 4 + z), Math.round(headY - 6 - z * 2), "#8a90ad"); }
    }

    let raf = 0, last = performance.now(), t = 0, acc = 0;
    function frame(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now; t += dt; acc += dt;
      raf = requestAnimationFrame(frame);
      if (acc < 1 / 30) return;
      const step = Math.min(acc, 0.1); acc = 0;
      sync(); ensureItems();
      const agents = agentsRef.current;
      for (const a of agents) {
        const r = rts[a.id];
        if (!r) continue;
        think(r, a, step);
        const n = NODES[r.at];
        actorItems[a.id].k = r.gx + r.gy + (!r.walking && n.kind === "seat" ? (a.desk < 5 ? 0 : 0.2) : 0.3);
      }
      X.clearRect(0, 0, W, H);
      X.drawImage(bg, 0, 0);
      // suelo de cada despacho con su color y su luz de estado
      C = X;
      for (let i = 0; i < 10; i++) {
        const a = agentAt(i), x0 = (i % 5) * 6, front = i >= 5, y0 = front ? 15.7 : 0.1, y1 = front ? 23.9 : 7.9;
        if (!a) continue;
        const st = stOf(a);
        const pulse = st === "Working" && !reduce ? 0.03 * Math.sin(t * 2 + i) : 0;
        poly([P(x0 + 0.15, y0), P(x0 + 5.85, y0), P(x0 + 5.85, y1), P(x0 + 0.15, y1)], rgba(a.color, (a.enabled ? 0.07 : 0.02) + pulse));
        if (selRef.current === a.id) {
          const q: Pt[] = [P(x0 + 0.15, y0), P(x0 + 5.85, y0), P(x0 + 5.85, y1), P(x0 + 0.15, y1)];
          for (let k = 0; k < 4; k++) line(q[k], q[(k + 1) % 4], rgba(a.color, 0.7));
        }
        // tira de luz con el color del agente
        if (!front) { line(P(x0 + 0.2, 0, 44), P(x0 + 5.8, 0, 44), rgba(a.color, a.enabled ? 0.9 : 0.25)); onPlane(plate(a), "y", x0 + 1.4, 0, 38); onPlane(arts[i % 5], "y", x0 + 4.2, 0, 21); }
        else { line(P(x0 + 0.2, 15.6, 12.5), P(x0 + 5.8, 15.6, 12.5), rgba(a.color, a.enabled ? 0.9 : 0.25)); }
        paintScreen(i, a, t);
      }
      paintTotem(agents, t);
      onPlane(flag, "x", 0, 14.6, 42);
      for (const it of [...items].sort((p, q) => p.k - q.k)) it.f(t);
      // carteles de los despachos delanteros, por encima de la mampara
      for (let i = 5; i < 10; i++) { const a = agentAt(i); if (a) onPlane(plate(a), "y", (i % 5) * 6 + 0.4, 15.6, 22); }
      // etiquetas HTML encima de la cabeza
      for (const a of agents) {
        const el = labelEls.current[a.id], an = anchors[a.id];
        if (el && an) {
          // la burbuja grande va debajo del agente si arriba no cabe dentro de la oficina
          const below = el.dataset.big === "1" && an[1] < H * 0.5;
          el.style.left = `${(an[0] / W) * 100}%`;
          el.style.top = `${((below ? an[1] + 30 : an[1] - 11) / H) * 100}%`;
          el.style.translate = below ? "-50% 0" : "-50% -100%";
          el.style.visibility = "visible";
        }
      }
    }
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const click = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
    let best: string | null = null, bd = 16;
    for (const [id, [sx, sy]] of Object.entries(spots.current)) { const d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; best = id; } }
    if (!best) { // clic en el suelo de un despacho → ese agente
      const gx = ((x - OX) / 8 + (y - OY) / 4) / 2, gy = ((y - OY) / 4 - (x - OX) / 8) / 2;
      const row = gy >= 0 && gy < 8 ? 0 : gy >= 15.6 && gy < 24 ? 1 : -1;
      if (row >= 0 && gx >= 0 && gx < 30) best = data?.agents.find((a) => a.desk === row * 5 + Math.floor(gx / 6))?.id ?? null;
    }
    onSelect(best);
  };

  const agents = data?.agents ?? [];
  return (
    <div className="relative">
      <canvas ref={ref} width={W} height={H} onClick={click}
        className={`pixel hq-office block h-auto w-full cursor-pointer rounded-2xl ${compact ? "" : "min-h-[260px]"}`}
        role="img" aria-label="Oficina del AI Headquarters: 10 despachos; cada agente se mueve según su estado. Bandera de España en la pared del vestíbulo." />
      {agents.map((a) => {
        const ap = approvalsBy[a.id];
        const waiting = a.enabled && a.status === "Waiting for Approval" && ap;
        const big = waiting && ap.id === shownAp;
        return (
          <div key={a.id} ref={(el) => { labelEls.current[a.id] = el; }} style={{ visibility: "hidden" }} data-big={big ? "1" : "0"}
            className={`absolute -translate-x-1/2 -translate-y-full ${big ? "z-30 hidden w-[min(270px,36vw)] sm:block" : waiting ? "z-20 hidden sm:block" : "z-10 hidden sm:block"}`}>
            {big ? (
              <div className="hq-pop">
                <ApprovalCard ap={ap} compact mini />
              </div>
            ) : waiting ? (
              <button onClick={() => setFocusAp(ap.id)} className="hq-glow flex items-center gap-1 whitespace-nowrap rounded-full bg-pink px-2 py-0.5 text-[10px] font-semibold text-white">
                ! {a.name} pide aprobación{ap.demo && <span className="rounded bg-black/25 px-1 text-[8px]">DEMO</span>}
              </button>
            ) : (
              <button onClick={() => onSelect(a.id)} title={`${a.name} · ${a.specialty} · ${a.status}${a.status_detail ? ` — ${a.status_detail}` : ""}`}
                className={`flex items-center gap-1 whitespace-nowrap rounded-full border bg-[#0b0d16]/85 px-1.5 py-px text-[10px] backdrop-blur transition ${selected === a.id ? "border-white/40" : "border-white/10 hover:border-white/30"}`}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: a.enabled ? STATE_STYLE[a.status]?.color : "#444" }} />
                <b style={{ color: a.color }}>{a.name}</b>
                {a.status_demo && <span className="text-[8px] font-bold text-amber">DEMO</span>}
              </button>
            )}
          </div>
        );
      })}
      {data && (
        <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5">
          {!data.ai.configured && !data.demo && (
            <span className="rounded-full border border-white/10 bg-[#0b0d16]/85 px-2.5 py-1 text-[11px] text-mut backdrop-blur">IA no conectada · los agentes esperan en Idle</span>
          )}
          {data.demo && <span className="rounded-full border border-amber/30 bg-[#0b0d16]/85 px-2.5 py-1 text-[11px] text-amber backdrop-blur">Modo demo · estados de ejemplo, no es trabajo real</span>}
        </div>
      )}
      {!data && <div className="absolute inset-0 grid place-items-center text-sm text-mut">Conectando con el HQ…</div>}
    </div>
  );
}

/** Lista de agentes bajo la oficina: nombre, especialidad, estado y tarea (también es la vista del móvil). */
export function Roster({ selected, onSelect }: { selected: string | null; onSelect: (id: string) => void }) {
  const { data } = useHQ();
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
      {(data?.agents ?? []).map((a) => (
        <button key={a.id} onClick={() => onSelect(a.id)}
          className={`hq-card flex flex-col gap-1.5 p-2.5 text-left ${selected === a.id ? "!border-white/25 bg-white/[.04]" : ""} ${a.enabled ? "" : "opacity-50"}`}>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: a.color }} />
            <b className="truncate text-sm">{a.name}</b>
            <span className="ml-auto truncate text-[10px] text-mut">{a.specialty}</span>
          </div>
          <StatePill state={a.enabled ? a.status : "Idle"} demo={a.status_demo} small />
          <span className="line-clamp-1 text-[11px] text-mut">{!a.enabled ? "Desactivado" : a.current_task?.title ?? (a.status_detail || "Sin tareas")}</span>
        </button>
      ))}
    </div>
  );
}
