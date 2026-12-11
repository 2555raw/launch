import Section from "../../components/Section";
import CountUp from "../../components/CountUp";
import Glyph from "../../components/Glyph";
import { ICONS } from "../../data/icons";

const ROWS = [
  { label: "Styles per glyph", value: 5 },
  { label: "Categories", value: 16 },
  { label: "Framework packages", value: 11 },
  { label: "Brand logos", value: 1126 },
];

const WALL = Object.keys(ICONS);

/** Big headline figure over a wall of icons, with a ruled list of supporting numbers. */
export default function Numbers() {
  return (
    <Section
      eyebrow="Library"
      title={<>Every glyph. Every style.<br />One grid.</>}
      action={<a className="k-btn k-btn--light" href="#">Browse icons</a>}
    >
      <div className="k-numbers">
        <div className="k-numbers__hero">
          <div className="k-numbers__wall" aria-hidden="true">
            {WALL.map((name, i) => (
              <Glyph key={name} name={name} variant={(["normal", "duotone", "fill", "pixelated"] as const)[i % 4]} size={26} />
            ))}
          </div>
          <div className="k-numbers__figure">
            <strong><CountUp to={900} suffix="+" /></strong>
            <span className="k-numbers__caption">Icons in the set</span>
            <span className="k-numbers__sub">Outline, duotone, fill, pixel and glass, all drawn on the same 24px grid.</span>
          </div>
        </div>
        <div className="k-numbers__side">
          <p>Pick a glyph once and get it in every style, every size and every framework, with nothing fetched at runtime.</p>
          <ul>
            {ROWS.map((r) => (
              <li key={r.label}>
                <span>{r.label}</span>
                <span className="k-numbers__value"><CountUp to={r.value} /></span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}
