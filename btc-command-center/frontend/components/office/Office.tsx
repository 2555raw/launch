"use client";
// Oficina isométrica en pixel art. Dibujo original, todo generado por código.
// Los agentes se levantan, se mueven por la oficina y hablan con bocadillos (HTML encima del lienzo).
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AGENTS, STATE_COLOR, type AgentId, type AgentState } from "@/lib/agents";
import { shade, sprite, text, textWidth } from "./sprites";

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

const W = 320, H = 214, OX = 136, OY = 52, TW = 8, TH = 4, OUT = "#3b3f6e";
const P = (gx: number, gy: number, gz = 0): [number, number] => [OX + (gx - gy) * TW, OY + (gx + gy) * TH - gz];
const IDS: AgentId[] = ["bark", "nova", "quant", "atlas", "max"];

type Pt = [number, number];
type Pose = "stand-front" | "stand-back" | "sit";
// sitio de trabajo de cada agente: silla, camino hasta el pasillo y sitio donde se levanta a avisarte
const HOMES: Record<AgentId, { seat: Pt; back: boolean; exit: Pt[]; call: Pt[] }> = {
  bark: { seat: [10.6, 1.5], back: false, exit: [[13.5, 1.5], [13.5, 8.6]], call: [[13.5, 1.5], [13.5, 3.1]] },
  nova: { seat: [3.4, 2.0], back: false, exit: [[5.6, 2.0], [5.6, 8.6]], call: [[5.6, 2.0], [5.6, 3.3]] },
  atlas: { seat: [1.6, 10.9], back: false, exit: [[1.6, 8.6]], call: [[1.6, 9.5]] },
  quant: { seat: [18.3, 4.9], back: true, exit: [[18.3, 8.6]], call: [[18.3, 6.0], [16.6, 6.0]] },
  max: { seat: [18.2, 13.7], back: true, exit: [[18.2, 14.9], [14.8, 14.9], [14.8, 8.6]], call: [[18.2, 14.9]] },
};
// sitios a los que van cuando se levantan (el primer punto siempre está en el pasillo, gy 8.6)
type Dest = { pts: Pt[]; pose: Pose; stay: [number, number]; owner?: AgentId; chill?: boolean };
const DESTS: Record<string, Dest> = {
  cafe: { pts: [[19.9, 8.6], [19.9, 9.9]], pose: "stand-front", stay: [5, 9], chill: true },
  agua: { pts: [[1.9, 8.6], [1.6, 8.1]], pose: "stand-back", stay: [4, 7], chill: true },
  impresora: { pts: [[20.8, 8.6], [20.8, 8.1]], pose: "stand-back", stay: [4, 7] },
  sofa1: { pts: [[13.2, 8.6], [13.2, 13.05], [9.0, 13.05], [9.0, 12.35]], pose: "sit", stay: [10, 18], chill: true },
  sofa2: { pts: [[13.2, 8.6], [13.2, 13.05], [10.6, 13.05], [10.6, 12.35]], pose: "sit", stay: [10, 18], chill: true },
  ventana: { pts: [[16.4, 8.6], [16.4, 1.6], [19.0, 1.6]], pose: "stand-back", stay: [5, 9], chill: true },
  libros: { pts: [[6.6, 8.6], [6.6, 1.3]], pose: "stand-back", stay: [4, 7] },
  vbark: { pts: [[10.6, 8.6], [10.6, 4.4]], pose: "stand-back", stay: [5, 9], owner: "bark" },
  vnova: { pts: [[4.0, 8.6], [4.0, 4.6]], pose: "stand-back", stay: [5, 8], owner: "nova" },
  vatlas: { pts: [[4.2, 8.6], [4.2, 11.2]], pose: "stand-back", stay: [5, 8], owner: "atlas" },
  vquant: { pts: [[17.0, 8.6], [17.0, 5.7]], pose: "stand-back", stay: [5, 8], owner: "quant" },
};

type RT = {
  id: AgentId; gx: number; gy: number;
  mode: "seat" | "walk" | "stay";
  at: string; target: string; path: Pt[];
  timer: number; ft: number; frame: number; view: "front" | "back";
};

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function Office({ data, onSelect }: { data: OfficeData; onSelect: (id: AgentId | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dataRef = useRef(data);
  dataRef.current = data;
  const spots = useRef<Partial<Record<AgentId, Pt>>>({});
  const anchors = useRef<Partial<Record<AgentId, Pt>>>({});
  const bubbleEls = useRef<Partial<Record<AgentId, HTMLDivElement | null>>>({});
  const talking = useRef<Set<AgentId>>(new Set());

  // qué bocadillos se ven: los urgentes siempre; de la charla normal, uno cada vez y van rotando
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
  talking.current = new Set(Object.keys(shown) as AgentId[]);

  useEffect(() => {
    const cv = ref.current!;
    const X = cv.getContext("2d")!;
    X.imageSmoothingEnabled = false;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let C = X; // contexto donde dibujan poly/line/box (también se usa para la capa de fondo)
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
    // caja isométrica: cara superior, cara frontal izquierda (+y) y frontal derecha (+x)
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
    // textura sobre un plano vertical: "y" = pared del fondo (o cara +y); "x" = pared izquierda
    function onPlane(tex: HTMLCanvasElement, plane: "y" | "x", a: number, b: number, zTop: number) {
      X.save();
      if (plane === "y") { const [x, y] = P(a, b, zTop); X.setTransform(1, 0.5, 0, 1, x, y); }
      else { const [x, y] = P(0, b, zTop); X.setTransform(1, -0.5, 0, 1, x, y); }
      X.imageSmoothingEnabled = false;
      X.drawImage(tex, 0, 0);
      X.restore();
    }
    const mk = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

    // ---------- bandera de España
    const flag = mk(36, 24);
    {
      const g = flag.getContext("2d")!;
      const r = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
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
    }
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

    // ---------- capa de fondo (suelo y paredes), se dibuja una vez
    const bg = mk(W, H);
    C = bg.getContext("2d")!;
    {
      for (let gx = 0; gx < 22; gx++) for (let gy = 0; gy < 16; gy++)
        poly([P(gx, gy), P(gx + 1, gy), P(gx + 1, gy + 1), P(gx, gy + 1)], (gx + gy) % 2 ? "#cdd6f2" : "#c5cfee");
      for (let i = 0; i <= 22; i++) line(P(i, 0), P(i, 16), "#b6c1e6");
      for (let j = 0; j <= 16; j++) line(P(0, j), P(22, j), "#b6c1e6");
      poly([P(7, 11), P(12.6, 11), P(12.6, 15.6), P(7, 15.6)], "#3faa6b");
      poly([P(7.4, 11.4), P(12.2, 11.4), P(12.2, 15.2), P(7.4, 15.2)], "#4cc07c");
      poly([P(0.2, 7.8), P(22, 7.8), P(22, 9.4), P(0.2, 9.4)], "#d6ddf5");
      const WH = 46;
      poly([P(0, 0, 0), P(22, 0, 0), P(22, 0, WH), P(0, 0, WH)], "#eef1fb");
      poly([P(0, 0, 0), P(0, 16, 0), P(0, 16, WH), P(0, 0, WH)], "#e2e7f8");
      poly([P(0, 0, 0), P(22, 0, 0), P(22, 0, 5), P(0, 0, 5)], "#9aaae0");
      poly([P(0, 0, 0), P(0, 16, 0), P(0, 16, 5), P(0, 0, 5)], "#8c9dd8");
      poly([P(0, 0, WH), P(22, 0, WH), P(22, -0.6, WH), P(0, -0.6, WH)], "#c9d1ef");
      poly([P(0, 0, WH), P(0, 16, WH), P(-0.6, 16, WH), P(-0.6, 0, WH)], "#bcc6ec");
      line(P(0, 0, 0), P(0, 0, WH), OUT); line(P(0, 0, WH), P(22, 0, WH), OUT); line(P(0, 0, WH), P(0, 16, WH), OUT);
      line(P(22, 0, 0), P(22, 0, WH), OUT); line(P(0, 16, 0), P(0, 16, WH), OUT);
      const win = (plane: "y" | "x", a: number, b: number) => {
        const q = (u: number, z: number): Pt => (plane === "y" ? P(u, 0, z) : P(0, u, z));
        poly([q(a, 14), q(b, 14), q(b, 40), q(a, 40)], "#5d6fb8");
        poly([q(a + 0.15, 15), q(b - 0.15, 15), q(b - 0.15, 39), q(a + 0.15, 39)], "#bfe3fb");
        poly([q(a + 0.15, 15), q(b - 0.15, 15), q(b - 0.15, 22), q(a + 0.15, 22)], "#d7eefc");
        const m = (a + b) / 2;
        line(q(m, 15), q(m, 39), "#5d6fb8"); line(q(a, 27), q(b, 27), "#5d6fb8");
        for (let k = 0; k < 3; k++) line(q(a + 0.4 + k * 0.5, 36 - k * 4), q(a + 0.9 + k * 0.5, 34 - k * 4), "#ffffff");
      };
      win("y", 17.4, 20.6); win("x", 13.4, 15.6);
      poly([P(17.4, 0.2), P(20.6, 0.2), P(22, 3.2), P(18.8, 3.2)], "rgba(255,248,214,.35)");
      poly([P(0.2, 13.4), P(0.2, 15.6), P(3, 16), P(3, 14)], "rgba(255,248,214,.30)");
    }
    C = X;

    // ---------- mobiliario (ordenado por profundidad gx+gy)
    type Item = { k: number; f: (t: number, d: OfficeData) => void };
    const items: Item[] = [];
    const add = (k: number, f: Item["f"]) => { const it = { k, f }; items.push(it); return it; };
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
    const darkMon = (gx: number, gy: number) => box(gx, gy, 10, 1.9, 0.3, 12, "#2b2f55", "#20244a", "#1a1d3d");

    add(5.6, () => box(2.4, 2.8, 0, 2.4, 1.1, 10, deskCol));                       // NOVA
    add(6.0, () => { monitorBack(2.6, 2.9, 10); box(4.1, 3.0, 10, 0.5, 0.4, 1, "#f2f2f2"); });
    add(13.6, () => box(8.6, 2.3, 0, 4.6, 1.2, 10, "#e9e2cf"));                    // BARK
    add(14.0, () => { monitorBack(8.8, 2.35, 10); monitorBack(12.1, 2.35, 10); box(9.9, 2.8, 10, 0.4, 0.4, 3, "#ffffff"); box(11.4, 2.7, 10, 0.4, 0.5, 1, "#ffc861"); });
    add(21.1, () => box(17.2, 3.2, 0, 2.6, 1.0, 10, deskCol));                     // QUANT
    add(21.5, () => { darkMon(17.6, 3.3); box(18.4, 3.6, 10, 0.3, 0.3, 2, "#9ea5bb"); onPlane(qmon, "y", 17.7, 3.6, 21); });
    add(13.6, () => box(2.4, 10.0, 0, 1.1, 2.4, 10, deskCol));                     // ATLAS
    add(14.0, () => { box(2.5, 10.2, 10, 0.25, 0.9, 8, "#c9cede", "#b3b9cc", "#9ea5bb"); box(2.6, 11.5, 10, 0.6, 0.6, 2, "#f1f1f1"); });
    add(30.0, () => box(16.8, 12.0, 0, 2.8, 1.1, 10, "#e6dcc6"));                  // MAX
    add(30.4, () => { darkMon(17.4, 12.1); box(19.0, 12.5, 10, 0.4, 0.4, 3, "#ffffff"); onPlane(mmon, "y", 17.5, 12.4, 21); });
    // mampara de cristal del despacho de MAX (cada panel por separado para que la profundidad cuadre)
    for (let k = 0; k < 6; k++) add(15.8 + k * 1.03 + 0.5 + 10.4 + 0.6, () => box(15.8 + k * 1.03, 10.4, 0, 1, 0.15, 22, "#b9dcf7", "#a6cdf0", "#93bde6", "#6f8fd0"));
    for (let k = 0; k < 3; k++) add(15.6 + 10.6 + k * 1.03 + 0.5 + 0.6, () => box(15.6, 10.6 + k * 1.03, 0, 0.15, 1, 22, "#b9dcf7", "#a6cdf0", "#93bde6", "#6f8fd0"));
    // salón: sofá, mesa baja, sillón
    add(18.8, () => { box(7.4, 11.3, 0, 4.4, 0.5, 12, "#3b66d6"); box(7.4, 11.8, 0, 4.4, 1.0, 6, "#4a78e6"); box(7.4, 11.3, 0, 0.5, 1.8, 9, "#3b66d6"); box(11.3, 11.3, 0, 0.5, 1.8, 9, "#3b66d6"); });
    add(22.5, () => { box(8.6, 13.4, 0, 2.2, 1.2, 4, "#2f7d6a"); box(9.3, 13.7, 4, 0.8, 0.6, 2, "#f6f0e2"); box(9.5, 13.8, 6, 0.2, 0.2, 1, "#e53950"); box(9.8, 13.9, 6, 0.2, 0.2, 1, "#ffc400"); });
    add(25.0, () => { box(11.4, 13.4, 0, 1.0, 1.4, 6, "#4a78e6"); box(12.2, 13.4, 0, 0.3, 1.4, 11, "#3b66d6"); });
    // estantería, rack, impresora, café, fuente de agua, papeleras
    add(7.0, () => { box(6.2, 0.1, 0, 0.9, 0.6, 38, "#a9c4f0", "#94b2e6", "#7f9fda"); for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) box(6.3 + j * 0.26, 0.5, 6 + k * 8, 0.2, 0.15, 6, ["#e53950", "#ffc400", "#3fae6a", "#4a78e6"][(k + j) % 4]); });
    add(22.0, () => box(21.0, 0.2, 0, 0.9, 0.9, 34, "#3a3f6a", "#2e3259", "#25294b"));
    add(27.6, () => box(20.3, 6.6, 0, 1.4, 1.0, 9, "#eceef5"));
    add(28.0, () => { box(20.5, 6.8, 9, 1.0, 0.6, 3, "#d9dce8"); box(20.6, 7.4, 6, 0.8, 0.25, 1, "#ffffff"); });
    add(30.0, () => { box(20.6, 9.6, 0, 1.2, 0.9, 7, "#c9b79a"); box(20.9, 9.7, 7, 0.6, 0.6, 9, "#3a3f6a"); box(21.0, 10.2, 7, 0.3, 0.15, 2, "#ffffff"); });
    add(8.2, () => { box(0.5, 7.1, 0, 0.7, 0.7, 10, "#e8ecf6"); box(0.55, 7.15, 10, 0.6, 0.6, 7, "#9fd3f7", "#8cc5ef", "#79b6e6"); });
    add(8.8, () => box(5.0, 3.4, 0, 0.4, 0.4, 4, "#9aa3bf"));
    add(24.0, () => box(19.9, 4.0, 0, 0.4, 0.4, 4, "#9aa3bf"));
    plant(0.3, 0.3, true); plant(13.6, 0.4); plant(20.9, 14.9, true); plant(6.0, 14.9); plant(0.4, 15.0); plant(14.7, 5.2);
    // sillas (se quedan en su sitio aunque el agente se levante)
    for (const id of IDS) {
      const { seat: [sx, sy], back } = HOMES[id];
      add(sx + sy - 0.05, () => {
        if (!back) box(sx - 0.45, sy - 0.55, 0, 0.9, 0.3, 16, "#3f6fd8");
        box(sx - 0.4, sy - 0.4, 0, 0.8, 0.8, 6, "#4a78e6");
      });
    }

    // ---------- agentes: sentados, caminando o de pie en algún sitio
    const look = (id: AgentId) => AGENTS.find((a) => a.id === id)!.look;
    const blink: Record<string, number> = {};
    const rts = {} as Record<AgentId, RT>;
    IDS.forEach((id, i) => {
      const [gx, gy] = HOMES[id].seat;
      blink[id] = Math.random() * 4;
      // escalonar el primer paseo para que siempre haya alguien moviéndose pronto
      rts[id] = { id, gx, gy, mode: "seat", at: "seat", target: "seat", path: [], timer: id === "max" ? 2 : 6 + i * 7 + rnd(0, 6), ft: 0, frame: 0, view: "front" };
    });
    const rev = (p: Pt[]) => [...p].reverse();
    function pathHome(r: RT): Pt[] {
      const h = HOMES[r.id];
      if (r.at === "call") return [...rev(h.call).slice(1), h.seat];
      return [...rev(DESTS[r.at].pts).slice(1), ...rev(h.exit), h.seat];
    }
    function go(r: RT, path: Pt[], target: string) { r.mode = "walk"; r.path = path; r.target = target; }
    function pickDest(r: RT, st: AgentState): string | null {
      const taken = new Set(IDS.filter((o) => o !== r.id).flatMap((o) => [rts[o].at, rts[o].target]));
      const opts = Object.entries(DESTS).filter(([k, d]) => !taken.has(k) && d.owner !== r.id
        && (!d.owner || rts[d.owner].mode === "seat"));
      if (!opts.length) return null;
      const w = opts.map(([, d]) => (st === "descansando" ? (d.chill ? 4 : 1) : r.id === "max" ? (d.owner ? 4 : 1) : d.chill ? 1 : 2));
      let x = Math.random() * w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < opts.length; i++) { x -= w[i]; if (x <= 0) return opts[i][0]; }
      return opts[0][0];
    }
    const urgent = (id: AgentId) => !!dataRef.current.talk[id]?.some((l) => l.urgent);

    function think(r: RT, dt: number) {
      const st = dataRef.current.states[r.id];
      const need = urgent(r.id);
      if (r.mode === "walk") {
        const [nx, ny] = r.path[0];
        const dx = nx - r.gx, dy = ny - r.gy, dist = Math.hypot(dx, dy), sp = (reduce ? 99 : 2.2) * dt;
        if (dist > 0.01) r.view = dx + dy < -0.01 ? "back" : "front";
        if (dist <= sp) {
          r.gx = nx; r.gy = ny; r.path.shift();
          if (!r.path.length) {
            r.at = r.target;
            if (r.at === "seat") { r.mode = "seat"; r.timer = st === "descansando" ? rnd(8, 18) : r.id === "max" ? rnd(8, 16) : rnd(20, 45); }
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
        if (need) go(r, [...HOMES[r.id].call], "call");
        else if (r.timer <= 0 && !reduce) {
          const k = pickDest(r, st);
          if (k) go(r, [...HOMES[r.id].exit, ...DESTS[k].pts], k); else r.timer = rnd(5, 10);
        }
      } else if (r.at === "call") { if (!need) go(r, pathHome(r), "seat"); }
      else if (need) go(r, [...pathHome(r), ...HOMES[r.id].call], "call");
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

    const agentItems = IDS.map((id) => add(0, (t, d) => {
      const r = rts[id];
      const st = d.states[id];
      const lk = look(id);
      const [x, y] = P(r.gx, r.gy);
      const seated = r.mode === "seat" || (r.mode === "stay" && r.at !== "call" && DESTS[r.at].pose === "sit");
      const calling = r.mode === "stay" && r.at === "call";
      if (d.selected === id) ring(x, y, "rgba(255,95,162,.45)");
      else if (calling) ring(x, y, `rgba(255,95,162,${0.25 + 0.2 * Math.sin(t * 5)})`, 9);
      else if (!seated) ring(x, y, "rgba(59,63,110,.22)", 6);
      blink[id] -= 1 / 30;
      if (blink[id] < -0.12) blink[id] = 2 + Math.random() * 4;
      const closed = blink[id] < 0 || (st === "descansando" && seated);
      let headY: number;
      if (seated) {
        const back = r.mode === "seat" && HOMES[id].back;
        if (id === "bark" && !back) {
          const wag = reduce ? 0 : Math.round(Math.sin(t * (st !== "descansando" ? 14 : 5)) * 2);
          R(x + 6, y - 9 + wag, 3, 2, lk.hair); R(x + 8, y - 11 + wag, 2, 2, lk.hl);
        }
        const bob = st === "descansando" && !reduce ? Math.round(Math.sin(t * 1.5)) : 0;
        X.drawImage(sprite(id, lk, back ? "back" : "seat", 0, closed), Math.round(x - 8), Math.round(y - 22 + bob));
        if (r.mode === "seat" && st !== "descansando") { // escribiendo en el teclado
          const tp = reduce ? 0 : Math.floor(t * 10) % 2;
          const sk = lk.kind === "dog" ? lk.hl : lk.skin;
          if (back) { R(x - 6, y - 10 - tp, 2, 2, sk); R(x + 4, y - 10 - (1 - tp), 2, 2, sk); }
          else { R(x - 5, y - 8 - tp, 2, 2, sk); R(x + 3, y - 8 - (1 - tp), 2, 2, sk); }
        }
        headY = y - 24;
      } else {
        const view = r.mode === "walk" ? r.view : calling || DESTS[r.at].pose === "stand-front" ? "front" : "back";
        X.drawImage(sprite(id, lk, view, r.frame, closed), Math.round(x - 8), Math.round(y - 25));
        if (calling) { // te saluda con la mano
          const up = reduce ? 0 : Math.floor(t * 4) % 2;
          R(x + 7, y - 15 - up * 2, 2, 5, lk.shirt); R(x + 7, y - 18 - up * 2, 2, 3, lk.kind === "dog" ? lk.hl : lk.skin);
        }
        headY = y - 27;
      }
      spots.current[id] = [x, y - 12];
      anchors.current[id] = [x, headY - 1];
      if (!talking.current.has(id)) bubble(Math.round(x), Math.round(headY), st);
    }));

    let raf = 0, last = performance.now(), t = 0, acc = 0;
    function frame(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now; t += dt; acc += dt;
      raf = requestAnimationFrame(frame);
      if (acc < 1 / 30) return;
      const step = Math.min(acc, 0.1); acc = 0;
      const d = dataRef.current;
      IDS.forEach((id, i) => {
        const r = rts[id];
        think(r, step);
        // sentado: justo detrás de su mesa (o delante si trabaja de espaldas); de pie: según dónde esté
        agentItems[i].k = r.gx + r.gy + (r.mode === "seat" ? (HOMES[id].back ? 0.2 : 0) : 0.3);
      });

      X.clearRect(0, 0, W, H);
      X.drawImage(bg, 0, 0);
      paintScreens(d, t);
      onPlane(news, "y", 1.0, 0, 40);
      onPlane(tv, "y", 7.6, 0, 44);
      onPlane(flag, "x", 0, 6.6, 40);
      onPlane(wb, "x", 0, 12.4, 38);
      { const [cx, cy] = P(15.8, 0, 38); R(cx - 3, cy - 3, 7, 7, OUT); R(cx - 2, cy - 2, 5, 5, "#ffffff"); R(cx, cy - 2, 1, 3, OUT); const an = t * 0.5; R(cx + Math.round(Math.cos(an) * 2), cy + Math.round(Math.sin(an) * 2), 1, 1, "#e53950"); }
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
    let best: AgentId | null = null, bd = 18;
    for (const [id, [sx, sy]] of Object.entries(spots.current) as [AgentId, Pt][]) {
      const dd = Math.hypot(sx - x, sy - y);
      if (dd < bd) { bd = dd; best = id; }
    }
    onSelect(best);
  };

  return (
    <div className="relative">
      <canvas ref={ref} width={W} height={H} onClick={click} className="pixel block h-auto w-full cursor-pointer rounded-xl bg-[#aeb9e3]"
        role="img" aria-label="Oficina isométrica pixel art: los agentes trabajan, se levantan y se mueven; bandera de España en la pared" />
      {IDS.map((id) => {
        const l = shown[id];
        if (!l) return null;
        const name = AGENTS.find((a) => a.id === id)!.name;
        return (
          <div key={id} ref={(el) => { bubbleEls.current[id] = el; }}
            className={`absolute z-10 hidden w-max sm:block max-w-[42%] -translate-x-1/2 -translate-y-full sm:max-w-[175px] ${l.urgent ? "" : "pointer-events-none"}`}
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
