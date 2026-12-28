"use client";
import { useEffect, useRef } from "react";

/**
 * Northern-lights curtains drawn on a canvas: waving ribbons of vertical
 * rays that ripple and flicker, in the site's coral, cocoa and blue.
 * Drawn at low resolution and blurred by CSS, ~30 fps, paused when the
 * tab or the hero is out of view, and a single still frame for users who
 * prefer reduced motion.
 */
const RIBBONS = [
  { color: [255, 138, 110], base: 0.62, amp: 0.1, len: 0.42, f1: 0.011, f2: 0.027, s1: 0.18, s2: 0.11, alpha: 0.55 },
  { color: [216, 87, 62], base: 0.74, amp: 0.08, len: 0.36, f1: 0.008, f2: 0.021, s1: -0.14, s2: 0.09, alpha: 0.6 },
  { color: [150, 98, 74], base: 0.42, amp: 0.12, len: 0.4, f1: 0.006, f2: 0.017, s1: 0.1, s2: -0.07, alpha: 0.45 },
  { color: [111, 155, 255], base: 0.56, amp: 0.09, len: 0.5, f1: 0.013, f2: 0.031, s1: 0.22, s2: -0.15, alpha: 0.5, from: 0.62, to: 1 },
] as const;

function sprite(rgb: readonly number[]) {
  const c = document.createElement("canvas");
  c.width = 1;
  c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 128);
  const [r, gg, b] = rgb;
  grad.addColorStop(0, `rgba(${r},${gg},${b},0)`);
  grad.addColorStop(0.55, `rgba(${r},${gg},${b},0.35)`);
  grad.addColorStop(0.86, `rgba(${Math.min(255, r + 40)},${Math.min(255, gg + 40)},${Math.min(255, b + 40)},1)`);
  grad.addColorStop(1, `rgba(${r},${gg},${b},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 1, 128);
  return c;
}

export function AuroraCurtains({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const sprites = RIBBONS.map((r) => sprite(r.color));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let visible = true;
    let last = 0;
    const start = performance.now();

    const resize = () => {
      const scale = 0.33;
      canvas.width = Math.max(64, Math.round(canvas.clientWidth * scale));
      canvas.height = Math.max(64, Math.round(canvas.clientHeight * scale));
    };
    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      const unit = 960 / w; // keep the wave shape independent of the canvas size
      RIBBONS.forEach((r, i) => {
        const x0 = Math.floor(w * ("from" in r ? r.from : 0));
        const x1 = Math.ceil(w * ("to" in r ? r.to : 1));
        for (let x = x0; x < x1; x += 1) {
          const u = x * unit;
          const y = h * (r.base + r.amp * (Math.sin(u * r.f1 + t * r.s1 + i) + 0.5 * Math.sin(u * r.f2 - t * r.s2 * 1.7)));
          // rays: brightness ripples along the curtain and drifts sideways
          const ray = 0.55 + 0.45 * Math.sin(u * 0.09 + t * 1.3 + i * 2) * Math.sin(u * 0.023 - t * 0.6);
          const edge = Math.min(1, (x - x0) / (w * 0.12), (x1 - x) / (w * 0.12));
          const len = h * r.len * (0.6 + 0.4 * ray);
          ctx.globalAlpha = Math.max(0, r.alpha * 0.8 * ray * edge);
          ctx.drawImage(sprites[i], x, y - len, 1.6, len * 1.08);
        }
      });
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden || now - last < 33) return;
      last = now;
      draw(now);
    };

    resize();
    const ro = new ResizeObserver(() => { resize(); draw(performance.now()); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(canvas);
    if (still) draw(start + 12000);
    else raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}
