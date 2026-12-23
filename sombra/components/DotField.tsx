"use client";

import { useEffect, useRef } from "react";

// A field of dim dots that lights up around the pointer: everything is there, little is seen.
export default function DotField() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0, t = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pointer = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4 };
    const gap = 22;

    const resize = () => {
      const r = c.getBoundingClientRect();
      w = r.width; h = r.height;
      c.width = w * dpr; c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const move = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      pointer.tx = e.clientX - r.left; pointer.ty = e.clientY - r.top;
    };
    const leave = () => { pointer.tx = -1e4; pointer.ty = -1e4; };

    const draw = () => {
      t += 0.006;
      pointer.x += (pointer.tx - pointer.x) * 0.12;
      pointer.y += (pointer.ty - pointer.y) * 0.12;
      ctx.clearRect(0, 0, w, h);
      for (let y = gap / 2; y < h; y += gap) {
        for (let x = gap / 2; x < w; x += gap) {
          const dx = x - pointer.x, dy = y - pointer.y;
          const d = Math.sqrt(dx * dx + dy * dy);
          const lit = Math.max(0, 1 - d / 190);
          const wave = 0.5 + 0.5 * Math.sin(x * 0.012 + y * 0.018 + t * 3);
          const a = 0.07 + wave * 0.06 + lit * 0.75;
          const r = 1 + lit * 1.4;
          ctx.fillStyle = lit > 0.05 ? `rgba(15,140,255,${a})` : `rgba(13,42,71,${a * 0.8})`;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };

    resize();
    draw();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
    };
  }, []);
  return <canvas ref={ref} aria-hidden />;
}
