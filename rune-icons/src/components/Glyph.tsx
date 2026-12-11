import { ICONS, type IconPath, type IconStyle, type Tone } from "../data/icons";

const TONE: Record<Tone, { color: string; opacity?: number }> = {
  ink: { color: "currentColor" },
  mid: { color: "currentColor", opacity: 0.42 },
  soft: { color: "currentColor", opacity: 0.18 },
  paper: { color: "var(--k-paper, #fff)", opacity: 0.9 },
};

function paint(tone: Tone | undefined) {
  return tone ? TONE[tone] : undefined;
}

function GlyphPath({ p }: { p: IconPath }) {
  const fill = paint(p.f);
  const stroke = paint(p.s);
  return (
    <path
      d={p.d}
      fill={fill?.color ?? "none"}
      fillOpacity={fill?.opacity}
      fillRule={p.r as "evenodd" | "nonzero" | undefined}
      stroke={stroke?.color}
      strokeOpacity={stroke?.opacity}
      strokeWidth={p.w}
      strokeLinecap={stroke ? "round" : undefined}
      strokeLinejoin={stroke ? "round" : undefined}
      opacity={p.o}
    />
  );
}

type Props = { name: string; variant?: IconStyle; size?: number; className?: string };

/** One icon from the bundled set, drawn in the current text colour. */
export default function Glyph({ name, variant = "normal", size = 24, className }: Props) {
  const icon = ICONS[name]?.[variant];
  if (!icon) return null;
  return (
    <svg width={size} height={size} viewBox={icon.v} className={className} aria-hidden="true">
      {icon.p.map((p, i) => (
        <GlyphPath key={i} p={p} />
      ))}
    </svg>
  );
}
