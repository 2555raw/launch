"use client";
import { useEffect, useRef } from "react";
import { AGENTS, STATE_COLOR, type AgentId, type AgentState } from "@/lib/agents";
import { shade, sprite, text, textWidth } from "./sprites";

export type OfficeData = {
  last: number | null;
  history: number[];
  fng: { value: number; label: string } | null;
  equity: number | null;
  dayLossUsedPct: number | null;   // % del límite diario consumido
  winRate: number | null;
  trades: number;
  results: number[];               // PnL netos recientes (para las barras de ATLAS)
  servicesOk: number;
  servicesTotal: number;
  signal: string | null;           // LONG | SHORT | ESPERAR
  states: Record<AgentId, AgentState>;
  selected: AgentId | null;
};

const W = 320, H = 200, OUT = "#1a142e";

// ciudad de fondo: ventanas iluminadas con semilla fija
const CITY = (() => {
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const blds: { x: number; w: number; h: number; win: { x: number; y: number; c: string; f: number }[] }[] = [];
  let x = 0;
  while (x < W) {
    const w = 14 + Math.floor(r() * 22), h = 14 + Math.floor(r() * 24);
    const win = [];
    for (let yy = 4; yy < h - 2; yy += 4) for (let xx = 2; xx < w - 2; xx += 4)
      if (r() < 0.45) win.push({ x: xx, y: yy, c: r() < 0.7 ? "#ffc861" : "#6cb6ff", f: r() });
    blds.push({ x, w, h, win });
    x += w + 1;
  }
  return blds;
})();

export function Office({ data, onSelect }: { data: OfficeData; onSelect: (id: AgentId | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    const cv = ref.current!;
    const X = cv.getContext("2d")!;
    X.imageSmoothingEnabled = false;
    const R = (x: number, y: number, w: number, h: number, c: string) => { X.fillStyle = c; X.fillRect(Math.round(x), Math.round(y), w, h); };
    const BX = (x: number, y: number, w: number, h: number, c: string, o = OUT) => { R(x, y, w, h, o); R(x + 1, y + 1, w - 2, h - 2, c); };
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const blink: Record<string, number> = {};
    AGENTS.forEach((a) => (blink[a.id] = Math.random() * 4));
    let raf = 0, last = performance.now(), t = 0;

    const glow = (x: number, y: number, r: number, c: string, a: number) => {
      const g = X.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, c + Math.round(a * 255).toString(16).padStart(2, "0"));
      g.addColorStop(1, c + "00");
      X.fillStyle = g;
      X.fillRect(x - r, y - r, r * 2, r * 2);
    };

    const screen = (x: number, y: number, w: number, h: number) => {
      BX(x - 2, y - 2, w + 4, h + 4, "#2a2f55");
      R(x, y, w, h, "#070a18");
      for (let yy = y; yy < y + h; yy += 2) R(x, yy, w, 1, "#0b0f22");
    };

    function background(d: OfficeData) {
      // muro y ventanal nocturno
      const sky = X.createLinearGradient(0, 0, 0, 46);
      sky.addColorStop(0, "#0b0a24"); sky.addColorStop(1, "#2a1846");
      X.fillStyle = sky; X.fillRect(0, 0, W, 46);
      for (let i = 0; i < 18; i++) R((i * 53) % W, (i * 7) % 14, 1, 1, "#9aa4ff");
      for (const b of CITY) {
        R(b.x, 46 - b.h, b.w, b.h, "#15132e");
        for (const w of b.win) {
          const on = reduce || Math.sin(t * 0.3 + w.f * 40) > -0.85;
          if (on) R(b.x + w.x, 46 - b.h + w.y, 2, 2, w.c + (w.f > 0.5 ? "cc" : "88"));
        }
      }
      // marco de ventanas
      for (let x = 0; x <= W; x += 40) R(x, 0, 2, 46, "#1c1f3f");
      R(0, 0, W, 2, "#1c1f3f"); R(0, 44, W, 3, "#262b52");
      // suelo
      R(0, 47, W, H - 47, "#11142a");
      for (let y = 47; y < H; y += 12) R(0, y, W, 1, "#171b36");
      for (let x = 0; x < W; x += 24) R(x, 47, 1, H - 47, "#151933");
      R(0, 104, W, 1, "#5ef2c633"); R(0, 105, W, 1, "#5ef2c618");
      // pantallas de pared con datos reales
      const up = d.history.length > 1 ? d.history[d.history.length - 1] >= d.history[0] : true;
      // NOVA
      screen(14, 7, 64, 30);
      text(X, "FEAR GREED", 17, 10, "#ff6fb0");
      if (d.fng) {
        text(X, String(d.fng.value), 17, 18, "#e6e9f5");
        R(17, 28, 58, 4, "#1a1d38");
        R(17, 28, Math.round(58 * d.fng.value / 100), 4, d.fng.value < 25 ? "#ff5f6d" : d.fng.value < 55 ? "#ffc861" : "#3ddc97");
        text(X, d.fng.label.replace("Extreme", "EXT").slice(0, 9), 34, 18, "#8a90ad");
      } else text(X, "SIN DATOS", 17, 18, "#8a90ad");
      // BARK
      screen(110, 5, 100, 36);
      text(X, "BTC", 113, 8, "#5ef2c6");
      text(X, d.last ? Math.round(d.last).toLocaleString("en-US") : "----", 131, 8, up ? "#3ddc97" : "#ff5f6d");
      if (d.history.length > 1) {
        const lo = Math.min(...d.history), hi = Math.max(...d.history), n = d.history.length;
        let py = -1;
        for (let i = 0; i < n; i++) {
          const xx = 113 + Math.round((i / (n - 1)) * 93);
          const yy = 34 - Math.round(((d.history[i] - lo) / (hi - lo || 1)) * 16);
          if (py >= 0) R(xx, Math.min(py, yy), 1, Math.abs(yy - py) + 1, up ? "#3ddc97" : "#ff5f6d");
          py = yy;
        }
      }
      const sig = d.signal ?? "SIN SEÑAL";
      text(X, sig, 207 - textWidth(sig), 8, sig === "LONG" ? "#3ddc97" : sig === "SHORT" ? "#ff5f6d" : "#ffc861");
      // QUANT
      screen(242, 7, 64, 30);
      text(X, "EQUITY", 245, 10, "#6cb6ff");
      text(X, d.equity != null ? "$" + Math.round(d.equity).toLocaleString("en-US") : "----", 245, 17, "#e6e9f5");
      text(X, "PERD DIA", 245, 25, "#8a90ad");
      R(245, 31, 58, 3, "#1a1d38");
      const used = Math.max(0, Math.min(100, d.dayLossUsedPct ?? 0));
      R(245, 31, Math.round(58 * used / 100), 3, used > 70 ? "#ff5f6d" : "#5ef2c6");
      // letrero neón
      const on = reduce || Math.sin(t * 2.2) > -0.7;
      BX(84, 49, 33, 9, "#0c0f22", on ? "#ff5fa2" : "#5a2a48");
      text(X, "BARK HQ", 87, 51, on ? "#ff5fa2" : "#5a2a48");
    }

    function boards(d: OfficeData) {
      // MAX: estado de servicios
      const mx = AGENTS.find((a) => a.id === "max")!.seat.x;
      BX(mx - 22, 114, 44, 26, "#0e1228", "#2a2f55");
      R(mx - 18, 140, 2, 12, "#2a2f55"); R(mx + 16, 140, 2, 12, "#2a2f55");
      text(X, "SERV", mx - 19, 117, "#ffc861");
      text(X, `${d.servicesOk}/${d.servicesTotal}`, mx + 1, 117, "#e6e9f5");
      for (let i = 0; i < d.servicesTotal; i++)
        R(mx - 19 + (i % 10) * 4, 126 + Math.floor(i / 10) * 4, 3, 3, i < d.servicesOk ? "#3ddc97" : "#ff5f6d");
      // ATLAS: win rate y últimas operaciones
      const ax = AGENTS.find((a) => a.id === "atlas")!.seat.x;
      BX(ax - 22, 114, 44, 26, "#0e1228", "#2a2f55");
      R(ax - 18, 140, 2, 12, "#2a2f55"); R(ax + 16, 140, 2, 12, "#2a2f55");
      text(X, "WIN", ax - 19, 117, "#8fd3ff");
      text(X, d.winRate != null ? Math.round(d.winRate) + "%" : "--", ax - 5, 117, "#e6e9f5");
      text(X, String(d.trades), ax + 19 - textWidth(String(d.trades)), 117, "#8a90ad");
      const res = d.results.slice(-10);
      const mxr = Math.max(1, ...res.map(Math.abs));
      res.forEach((v, i) => {
        const h = Math.max(1, Math.round((Math.abs(v) / mxr) * 6));
        R(ax - 19 + i * 4, v >= 0 ? 131 - h : 131, 3, h, v >= 0 ? "#3ddc97" : "#ff5f6d");
      });
      R(ax - 19, 131, 39, 1, "#2a2f55");
    }

    function props() {
      // rack de servidores
      BX(4, 112, 20, 60, "#1a1e3a");
      for (let i = 0; i < 6; i++) {
        R(6, 116 + i * 9, 16, 6, "#0c0f22");
        R(8, 118 + i * 9, 2, 2, (Math.floor(t * 3 + i) % 3) ? "#5ef2c6" : "#0c0f22");
        R(12, 118 + i * 9, 2, 2, (Math.floor(t * 5 + i * 2) % 4) ? "#ff5fa2" : "#0c0f22");
      }
      // máquina expendedora
      BX(296, 110, 20, 52, "#2a1f4a");
      R(298, 114, 12, 30, "#0c0f22");
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) R(300 + j * 5, 116 + i * 7, 3, 4, ["#ff5fa2", "#5ef2c6", "#ffc861", "#6cb6ff"][(i + j) % 4]);
      R(311, 120, 3, 8, "#5ef2c6");
      // cama de BARK con hueso
      BX(206, 92, 22, 9, "#3d2a5e"); R(209, 94, 16, 5, "#ff6fb0"); R(213, 95, 7, 2, "#f0e6d0"); R(212, 94, 2, 4, "#f0e6d0"); R(219, 94, 2, 4, "#f0e6d0");
      // plantas
      for (const [x, y] of [[36, 196], [140, 196], [190, 196], [284, 196]] as const) {
        BX(x - 5, y - 6, 10, 7, "#2a2f55");
        BX(x - 6, y - 15, 6, 9, "#2e8f6c"); BX(x, y - 17, 6, 11, "#2e8f6c"); BX(x - 3, y - 20, 6, 8, "#3ddc97");
      }
      // máquina de café junto a MAX
      BX(124, 166, 14, 20, "#20244a"); R(126, 170, 10, 4, "#0c0f22"); R(128, 171, 2, 2, "#ffc861");
      BX(128, 178, 6, 5, "#e8e6f5");
    }

    function chair(x: number, deskTop: number, col: string) {
      BX(x - 7, deskTop - 16, 14, 13, col);
      R(x - 5, deskTop - 14, 10, 2, shade(col, 25));
    }

    function desk(x: number, top: number, w: number, busy: boolean, seat: boolean, skin: string, id: AgentId) {
      BX(x - w / 2, top, w, 10, "#2a2f55");
      R(x - w / 2 + 1, top + 1, w - 2, 2, "#363c6b");
      BX(x - w / 2, top + 9, w, 7, "#1c2042");
      R(x - w / 2 + 2, top + 16, 3, 3, "#141833"); R(x + w / 2 - 5, top + 16, 3, 3, "#141833");
      R(x - w / 2 + 2, top + 11, w - 4, 1, id === "bark" ? "#5ef2c6" : "#ff5fa244");
      // teclado retroiluminado
      BX(x - 7, top + 3, 14, 4, "#0c0f22");
      for (let k = 0; k < 5; k++) R(x - 5 + k * 2, top + 4, 1, 1, busy && (Math.floor(t * 8) + k) % 3 === 0 ? "#5ef2c6" : "#3a4070");
      if (seat) {
        const tp = busy && !reduce ? Math.floor(t * 10) % 2 : 0;
        R(x - 6, top + 2 - tp, 2, 2, skin); R(x + 4, top + 2 - (busy ? 1 - tp : 0), 2, 2, skin);
      }
      // taza / objetos
      if (id === "bark") { BX(x + 18, top + 2, 6, 6, "#e8e6f5"); R(x + 19, top + 3, 4, 1, "#a0612f"); BX(x - 26, top + 1, 8, 7, "#0c0f22"); R(x - 24, top + 3, 4, 3, "#3ddc97"); }
      if (id === "nova") { BX(x + 10, top + 1, 9, 7, "#e8e6f5"); R(x + 11, top + 3, 7, 1, "#8a90ad"); R(x + 11, top + 5, 5, 1, "#8a90ad"); }
      if (id === "quant") { BX(x + 10, top + 1, 8, 8, "#20244a"); for (let k = 0; k < 4; k++) R(x + 12 + (k % 2) * 3, top + 3 + Math.floor(k / 2) * 3, 2, 2, "#6cb6ff"); }
      if (id === "atlas") { for (let k = 0; k < 3; k++) BX(x + 9 + k * 3, top + 1 + k, 6, 6, ["#8fd3ff", "#ff6fb0", "#ffc861"][k]); }
      if (id === "max") { BX(x + 10, top + 2, 6, 6, "#e8e6f5"); R(x + 11, top + 3, 4, 1, "#a0612f"); R(x - 20, top + 2, 8, 5, "#ffc861"); }
    }

    function bubble(x: number, y: number, st: AgentState) {
      const col = STATE_COLOR[st];
      BX(x - 5, y - 9, 11, 9, "#0c0f22", col);
      R(x, y, 1, 2, col);
      if (st === "trabajando") { for (let k = 0; k < 3; k++) if (Math.floor(t * 3) % 4 > k) R(x - 3 + k * 3, y - 4, 1, 1, col); }
      if (st === "analizando") text(X, "?", x - 1, y - 7, col);
      if (st === "alerta") { R(x, y - 7, 1, 3, col); R(x, y - 3, 1, 1, col); }
      if (st === "descansando") text(X, "Z", x - 1, y - 7, col);
    }

    function frame(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      const d = dataRef.current;
      background(d);
      // luz de pantallas sobre el suelo
      X.globalCompositeOperation = "lighter";
      glow(46, 60, 46, "#ff6fb0", 0.12); glow(160, 62, 64, "#5ef2c6", 0.14); glow(274, 60, 46, "#6cb6ff", 0.12);
      glow(84, 128, 30, "#ffc861", 0.07); glow(236, 128, 30, "#8fd3ff", 0.07);
      X.globalCompositeOperation = "source-over";
      props();
      boards(d);
      const order = [...AGENTS].sort((a, b) => a.seat.deskTop - b.seat.deskTop);
      for (const a of order) {
        const { x, deskTop, deskW } = a.seat;
        const st = d.states[a.id];
        const busy = st === "trabajando" || st === "analizando" || st === "alerta";
        blink[a.id] -= dt;
        if (blink[a.id] < -0.12) blink[a.id] = 2 + Math.random() * 4;
        chair(x, deskTop, a.id === "bark" ? "#5ef2c6" : shade(a.look.shirt, 30));
        if (a.id === "bark") {
          const wag = reduce ? 0 : Math.round(Math.sin(t * (busy ? 14 : 5)) * 2);
          R(x + 8, deskTop - 6 + wag, 3, 2, a.look.hair); R(x + 10, deskTop - 8 + wag, 2, 2, a.look.hl);
        }
        if (d.selected === a.id) {
          X.fillStyle = "rgba(94,242,198,.35)";
          X.beginPath(); X.ellipse(x, deskTop - 2, 13, 5, 0, 0, 7); X.fill();
        }
        const bob = st === "descansando" && !reduce ? Math.round(Math.sin(t * 1.5)) : 0;
        X.drawImage(sprite(a.id, a.look, "seat", 0, blink[a.id] < 0 || st === "descansando"), x - 8, deskTop - 23 + bob);
        desk(x, deskTop, deskW, busy, true, a.look.kind === "dog" ? a.look.hl : a.look.skin, a.id);
        bubble(x, deskTop - 25, st);
        if (d.selected === a.id || a.id === "bark") {
          const w = textWidth(a.name) + 6;
          BX(x - w / 2, deskTop + 20, w, 9, "#0c0f22", a.id === "bark" ? "#5ef2c6" : "#2a2f55");
          text(X, a.name, x - w / 2 + 3, deskTop + 22, "#e6e9f5");
        }
      }
      // viñeta
      const v = X.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 200);
      v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.45)");
      X.fillStyle = v; X.fillRect(0, 0, W, H);
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const click = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
    let best: AgentId | null = null, bd = 22;
    for (const a of AGENTS) {
      const dd = Math.hypot(a.seat.x - x, a.seat.deskTop - 10 - y);
      if (dd < bd) { bd = dd; best = a.id; }
    }
    onSelect(best);
  };

  return (
    <canvas ref={ref} width={W} height={H} onClick={click} className="pixel block h-auto w-full cursor-pointer rounded-xl"
      role="img" aria-label="Oficina pixel art con BARK, MAX, NOVA, QUANT y ATLAS trabajando" />
  );
}
