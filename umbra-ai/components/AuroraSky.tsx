/**
 * Full-page animated background: slow-moving aurora curtains in the brand's
 * coral, cocoa and blue, fixed behind the whole landing page. Pure CSS.
 * Users with "reduce motion" get a still image (see globals.css).
 */
const ribbons = [
  { left: "-15%", top: "-10%", w: "70%", h: "75%", c: "rgba(82,144,236,.55)", blur: 70, t: 22, cls: "animate-auroraA" },
  { left: "35%", top: "5%", w: "65%", h: "70%", c: "rgba(67,89,121,.6)", blur: 80, t: 30, cls: "animate-auroraB" },
  { left: "55%", top: "25%", w: "40%", h: "80%", c: "rgba(98,140,240,.45)", blur: 60, t: 26, cls: "animate-auroraA" },
  { left: "-10%", top: "45%", w: "60%", h: "70%", c: "rgba(120,174,255,.45)", blur: 70, t: 34, cls: "animate-auroraB" },
  { left: "40%", top: "60%", w: "70%", h: "60%", c: "rgba(58,123,220,.4)", blur: 80, t: 28, cls: "animate-auroraA" },
  { left: "80%", top: "-5%", w: "30%", h: "90%", c: "rgba(143,180,255,.4)", blur: 50, t: 20, cls: "animate-auroraB" },
];

export function AuroraSky() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#050505]">
      <div className="absolute inset-0 opacity-[0.22]">
      {ribbons.map((r, i) => (
        <div
          key={i}
          className={`absolute will-change-transform ${r.cls}`}
          style={
            {
              left: r.left,
              top: r.top,
              width: r.w,
              height: r.h,
              background: `linear-gradient(180deg, transparent 0%, ${r.c} 35%, ${r.c} 55%, transparent 100%)`,
              filter: `blur(${r.blur}px)`,
              borderRadius: "45% 55% 50% 50% / 60% 60% 40% 40%",
              mixBlendMode: "screen",
              "--t": `${r.t}s`,
              animationDelay: `${-i * 4}s`,
            } as React.CSSProperties
          }
        />
      ))}
      </div>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(7,8,9,.55)_100%)]" />
      <div className="grain absolute inset-0" />
    </div>
  );
}
