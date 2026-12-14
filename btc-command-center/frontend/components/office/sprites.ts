// Sprites pixel art generados por código (16×26), con contorno automático.

export type AgentLook = {
  kind: "human" | "dog";
  skin: string; hair: string; hl: string; shirt: string; pants: string;
  style?: "bun" | "long" | "bob" | "spiky" | "short" | "curly" | "slick";
  acc?: ("glasses" | "headset" | "beard" | "tie" | "visor" | "earring")[];
};

const OUT = [0x1a, 0x14, 0x2e];
const cache = new Map<string, HTMLCanvasElement>();

export function shade(hex: string, n: number) {
  const v = parseInt(hex.slice(1), 16);
  const f = (s: number) => Math.max(0, Math.min(255, ((v >> s) & 255) + n));
  return "#" + ((f(16) << 16) | (f(8) << 8) | f(0)).toString(16).padStart(6, "0");
}

export function sprite(key: string, a: AgentLook, view: "seat" | "front" | "back", frame: number, blink: boolean) {
  const k = `${key}|${view}|${frame}|${blink}`;
  const hit = cache.get(k);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 26;
  const g = c.getContext("2d")!;
  const p = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const E = "#1d1530";
  const dk = shade(a.shirt, -30);

  if (view !== "seat") {
    const l = frame === 1 ? 1 : 0, r = frame === 2 ? 1 : 0;
    p(5, 20, 2, 5 - l, a.pants); p(9, 20, 2, 5 - r, a.pants);
    p(5, 24 - l, 2, 1, "#0f0c1c"); p(9, 24 - r, 2, 1, "#0f0c1c");
  }
  // cuerpo
  p(4, 13, 8, 7, a.shirt); p(10, 13, 2, 7, dk); p(3, 14, 1, 5, dk); p(12, 14, 1, 5, dk);
  if (a.kind === "dog") {
    p(7, 13, 1, 4, "#5ef2c6"); p(9, 13, 1, 4, "#5ef2c6"); // cordones neón de la sudadera
    p(5, 16, 6, 2, shade(a.shirt, -15)); // bolsillo
  } else if (view !== "back") {
    p(6, 13, 4, 1, "#e8e6f5");
    if (a.acc?.includes("tie")) p(7, 14, 2, 4, "#ff5fa2");
  }

  if (a.kind === "dog") {
    const F = a.hair, L = a.hl, D = shade(a.hair, -35);
    p(3, 0, 2, 4, F); p(11, 0, 2, 4, F); p(4, 1, 1, 2, "#f3a7b5"); p(11, 1, 1, 2, "#f3a7b5");
    p(3, 3, 10, 9, F); p(2, 5, 1, 6, F); p(13, 5, 1, 6, F); p(4, 2, 8, 1, F);
    if (view !== "back") {
      p(5, 8, 6, 4, L); p(4, 9, 1, 2, L); p(11, 9, 1, 2, L); p(7, 4, 2, 2, L);
      if (blink) { p(5, 7, 2, 1, E); p(9, 7, 2, 1, E); }
      else { p(5, 6, 2, 2, E); p(9, 6, 2, 2, E); p(5, 6, 1, 1, "#fff"); p(9, 6, 1, 1, "#fff"); }
      p(7, 8, 2, 1, "#1d1530"); p(6, 10, 1, 1, D); p(9, 10, 1, 1, D); p(7, 11, 2, 1, "#ff7aa8");
      p(4, 8, 1, 1, "#f59ab0"); p(11, 8, 1, 1, "#f59ab0");
    } else {
      p(5, 11, 6, 1, D);
    }
    p(2, 6, 1, 3, "#5ef2c6"); p(13, 6, 1, 3, "#5ef2c6");
    if (view !== "back") p(3, 10, 2, 1, "#5ef2c6");
    if (view !== "seat") { p(3, 19, 1, 1, L); p(12, 19, 1, 1, L); }
  } else {
    const H = a.hair, HL = a.hl;
    if (view === "back") {
      p(4, 2, 8, 1, H); p(3, 3, 10, 9, H); p(6, 12, 4, 1, a.skin); p(5, 3, 3, 1, HL);
    } else {
      p(4, 5, 8, 8, a.skin); p(3, 6, 1, 6, a.skin); p(12, 6, 1, 6, a.skin);
      p(4, 2, 8, 1, H); p(3, 3, 10, 3, H); p(3, 6, 1, 1, H); p(12, 6, 1, 1, H); p(5, 3, 3, 1, HL);
      if (blink) { p(5, 9, 2, 1, E); p(9, 9, 2, 1, E); }
      else { p(5, 8, 2, 2, E); p(9, 8, 2, 2, E); p(5, 8, 1, 1, "#fff"); p(9, 8, 1, 1, "#fff"); }
      p(4, 10, 1, 1, "#f08aa8"); p(11, 10, 1, 1, "#f08aa8"); p(7, 11, 2, 1, "#b04a6e");
    }
    const st = a.style;
    if (st === "bun") { p(6, 0, 4, 2, H); p(7, 0, 1, 1, HL); }
    if (st === "long") { p(2, 5, 1, 10, H); p(13, 5, 1, 10, H); if (view !== "back") { p(3, 6, 1, 8, H); p(12, 6, 1, 8, H); } else p(3, 12, 10, 3, H); }
    if (st === "bob") { p(2, 4, 1, 7, H); p(13, 4, 1, 7, H); if (view !== "back") { p(3, 6, 1, 5, H); p(12, 6, 1, 5, H); p(4, 6, 3, 1, H); } }
    if (st === "spiky") { p(4, 1, 1, 1, H); p(7, 1, 2, 1, H); p(11, 1, 1, 1, H); p(2, 3, 1, 2, H); p(13, 3, 1, 2, H); p(8, 0, 1, 1, HL); }
    if (st === "curly") { p(2, 2, 12, 4, H); p(1, 3, 1, 3, H); p(14, 3, 1, 3, H); p(4, 1, 2, 1, H); p(9, 1, 3, 1, H); p(5, 3, 2, 1, HL); }
    if (st === "short") { p(3, 6, 1, 2, H); p(12, 6, 1, 2, H); }
    if (st === "slick") { p(3, 2, 10, 2, H); p(9, 4, 3, 1, H); p(4, 2, 5, 1, HL); }
    if (view !== "back") {
      if (a.acc?.includes("beard")) { p(4, 11, 8, 2, H); p(3, 10, 1, 2, H); p(12, 10, 1, 2, H); p(7, 11, 2, 1, "#b04a6e"); }
      if (a.acc?.includes("glasses")) { const G = "#5ef2c6"; p(4, 7, 4, 1, G); p(8, 7, 4, 1, G); p(4, 8, 1, 1, G); p(11, 8, 1, 1, G); }
      if (a.acc?.includes("visor")) { p(3, 7, 10, 2, "#ff5fa2"); p(4, 7, 3, 1, "#ffb3d1"); }
      if (a.acc?.includes("earring")) p(12, 11, 1, 1, "#ffc861");
    }
    if (a.acc?.includes("headset")) { p(3, 2, 10, 1, "#6cb6ff"); p(2, 5, 1, 4, "#6cb6ff"); p(13, 5, 1, 4, "#6cb6ff"); if (view !== "back") p(3, 10, 3, 1, "#6cb6ff"); }
    if (view !== "seat") { p(3, 19, 1, 1, a.skin); p(12, 19, 1, 1, a.skin); }
  }

  // contorno
  const d = g.getImageData(0, 0, 16, 26), px = d.data, o: number[] = [];
  for (let y = 0; y < 26; y++) for (let x = 0; x < 16; x++) {
    const j = (y * 16 + x) * 4;
    if (px[j + 3]) continue;
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const xx = x + dx, yy = y + dy;
      return xx >= 0 && yy >= 0 && xx < 16 && yy < 26 && px[(yy * 16 + xx) * 4 + 3];
    });
    if (n) o.push(j);
  }
  for (const j of o) { px[j] = OUT[0]; px[j + 1] = OUT[1]; px[j + 2] = OUT[2]; px[j + 3] = 255; }
  g.putImageData(d, 0, 0);
  cache.set(k, c);
  return c;
}

// fuente 3×5 para las pantallas
const F: Record<string, string> = {
  "0": "111101101101111", "1": "010110010010111", "2": "111001111100111", "3": "111001111001111",
  "4": "101101111001001", "5": "111100111001111", "6": "111100111101111", "7": "111001010010010",
  "8": "111101111101111", "9": "111101111001111", "$": "011110111011110", "%": "101001010100101",
  ".": "000000000000010", ",": "000000000010100", "+": "000010111010000", "-": "000000111000000",
  " ": "000000000000000", ":": "000010000010000", "/": "001001010100100", "?": "111001011000010",
  A: "010101111101101", B: "110101110101110", C: "111100100100111", D: "110101101101110", E: "111100110100111",
  F: "111100110100100", G: "111100101101111", H: "101101111101101", I: "111010010010111", K: "101101110101101",
  L: "100100100100111", M: "101111111101101", N: "101111111111101", O: "111101101101111", P: "110101110100100",
  R: "110101110101101", S: "111100111001111", T: "111010010010010", U: "101101101101111", V: "101101101101010",
  W: "101101111111101", X: "101101010101101", Y: "101101010010010", Q: "111101101111001", Z: "111001010100111",
  J: "001001001101111",
};

export function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, col: string) {
  g.fillStyle = col;
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const gl = F[ch];
    if (gl) for (let i = 0; i < 15; i++) if (gl[i] === "1") g.fillRect(cx + (i % 3), y + Math.floor(i / 3), 1, 1);
    cx += 4;
  }
}

export const textWidth = (s: string) => s.length * 4 - 1;
