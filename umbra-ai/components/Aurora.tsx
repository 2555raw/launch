/**
 * The blurred light streaks behind the page: shades of blue and one pale
 * ribbon on near-black, drifting slowly. Pure CSS, no images.
 */
type Streak = {
  left: string;
  top: string;
  w: string;
  h: string;
  r: number;
  color: string;
  blur: number;
  o: number;
  t?: number;
  dx?: number;
  dy?: number;
};

const presets: Record<string, Streak[]> = {
  hero: [
    { left: "-6%", top: "-18%", w: "34%", h: "70%", r: 28, color: "radial-gradient(closest-side,#475c7c,#202c3e 60%,transparent)", blur: 60, o: 0.85, t: 26 },
    { left: "30%", top: "-30%", w: "26%", h: "60%", r: -12, color: "radial-gradient(closest-side,#35465f,#19212c 60%,transparent)", blur: 70, o: 0.7, t: 30 },
    { left: "-8%", top: "45%", w: "22%", h: "70%", r: -18, color: "radial-gradient(closest-side,#80b3ff,#3a7bdc 45%,#16325c 75%,transparent)", blur: 46, o: 0.9, t: 24 },
    { left: "33%", top: "58%", w: "16%", h: "60%", r: -24, color: "radial-gradient(closest-side,#85b4fb,#3f76c8 50%,transparent)", blur: 44, o: 0.75, t: 28 },
    { left: "64%", top: "40%", w: "22%", h: "80%", r: 18, color: "radial-gradient(closest-side,#a0c6ff,#578fe3 45%,#1e3d6c 75%,transparent)", blur: 50, o: 0.9, t: 22 },
    { left: "80%", top: "-10%", w: "22%", h: "75%", r: 22, color: "radial-gradient(closest-side,#495d7b,#212b3b 60%,transparent)", blur: 64, o: 0.8, t: 32 },
    { left: "86%", top: "48%", w: "7%", h: "62%", r: -32, color: "radial-gradient(closest-side,#8fb4ff,#4a78d8 50%,transparent)", blur: 26, o: 0.95, t: 20, dx: -14, dy: 18 },
  ],
  card: [
    { left: "-10%", top: "-20%", w: "45%", h: "120%", r: 24, color: "radial-gradient(closest-side,#86b6ff,#4783dd 40%,#12294b 75%,transparent)", blur: 40, o: 0.95, t: 26 },
    { left: "38%", top: "-30%", w: "30%", h: "90%", r: -10, color: "radial-gradient(closest-side,#3b4f6c,#17202e 65%,transparent)", blur: 50, o: 0.8, t: 30 },
    { left: "78%", top: "10%", w: "26%", h: "110%", r: 16, color: "radial-gradient(closest-side,#81b0f6,#396dbb 45%,transparent)", blur: 44, o: 0.85, t: 24 },
  ],
  cardBlue: [
    { left: "-12%", top: "-10%", w: "40%", h: "120%", r: 20, color: "radial-gradient(closest-side,#6fa4f3,#396bb7 45%,#0e203b 75%,transparent)", blur: 40, o: 0.95, t: 28 },
    { left: "40%", top: "-40%", w: "34%", h: "90%", r: -6, color: "radial-gradient(closest-side,#33435b,#141a24 65%,transparent)", blur: 54, o: 0.85, t: 32 },
    { left: "80%", top: "-30%", w: "8%", h: "120%", r: 30, color: "radial-gradient(closest-side,#9bbcff,#4e7fe0 50%,transparent)", blur: 20, o: 0.95, t: 22 },
  ],
};

export function Aurora({ variant = "hero", className = "" }: { variant?: keyof typeof presets; className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {presets[variant].map((s, i) => (
        <div
          key={i}
          className="absolute animate-drift will-change-transform"
          style={
            {
              left: s.left,
              top: s.top,
              width: s.w,
              height: s.h,
              background: s.color,
              filter: `blur(${s.blur}px)`,
              opacity: s.o,
              borderRadius: "50%",
              "--r": `${s.r}deg`,
              "--t": `${s.t ?? 24}s`,
              "--dx": `${s.dx ?? (i % 2 ? -22 : 24)}px`,
              "--dy": `${s.dy ?? (i % 2 ? 26 : -20)}px`,
              transform: `rotate(${s.r}deg)`,
            } as React.CSSProperties
          }
        />
      ))}
      <div className="grain absolute inset-0" />
    </div>
  );
}
