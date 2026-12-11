import { useRef } from "react";
import Section from "../../components/Section";
import Glyph from "../../components/Glyph";
import type { IconStyle } from "../../data/icons";

const SAMPLE = ["identity/shield-check", "messaging/mail", "money/credit-card", "gadgets/laptop"];
const STYLES: { name: string; kicker: string; body: string; variant: IconStyle; glass?: boolean; theme: string }[] = [
  { name: "Outline", kicker: "Default", body: "Clean 2px strokes for everyday UI.", variant: "normal", theme: "k-grad--teal" },
  { name: "Duotone", kicker: "Depth", body: "A tinted layer under the stroke for visual depth.", variant: "duotone", theme: "k-grad--ocean" },
  { name: "Fill", kicker: "Emphasis", body: "Solid shapes for active states and small sizes.", variant: "fill", theme: "k-grad--violet" },
  { name: "Pixelated", kicker: "Retro", body: "Every glyph rebuilt on a pixel grid, 8-bit style.", variant: "pixelated", theme: "k-grad--amber" },
  { name: "Glass", kicker: "New", body: "Frosted, translucent shapes with a soft highlight.", variant: "duotone", glass: true, theme: "k-grad--rose" },
];

/** Horizontally scrolling cards, one per style, with previous/next buttons. */
export default function StylesCarousel() {
  const track = useRef<HTMLDivElement>(null);
  const step = (dir: number) => {
    const el = track.current;
    if (!el) return;
    const card = el.firstElementChild as HTMLElement | null;
    el.scrollBy({ left: dir * ((card?.offsetWidth ?? 300) + 16), behavior: "smooth" });
  };
  return (
    <Section
      eyebrow="Styles"
      title={<>Five styles behind<br />every glyph.</>}
      action={
        <div className="k-arrows">
          <button type="button" aria-label="Previous style" onClick={() => step(-1)}>‹</button>
          <button type="button" aria-label="Next style" onClick={() => step(1)}>›</button>
        </div>
      }
    >
      <div
        ref={track}
        className="k-carousel"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
      >
        {STYLES.map((s, i) => (
          <article key={s.name} className="k-style">
            <div className={`k-style__art ${s.theme}`}>
              <span className="k-style__count">{String(i + 1).padStart(2, "0")} / {String(STYLES.length).padStart(2, "0")}</span>
              <div className={`k-style__icons${s.glass ? " is-glass" : ""}`}>
                {SAMPLE.map((name) => (
                  <span key={name}><Glyph name={name} variant={s.variant} size={34} /></span>
                ))}
              </div>
            </div>
            <div className="k-style__text">
              <span className="k-style__kicker">{s.kicker}</span>
              <h3>{s.name}</h3>
              <p>{s.body}</p>
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}
