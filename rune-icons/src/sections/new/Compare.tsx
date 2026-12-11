import Section from "../../components/Section";
import Glyph from "../../components/Glyph";

const WITH = [
  { icon: "layouts/layers-2", text: "One glyph in five matching styles" },
  { icon: "layouts/grid-2x2", text: "Every icon on the same 24px grid" },
  { icon: "code/copy", text: "Copy SVG or JSX in one click" },
  { icon: "money/package", text: "Tree-shaken packages for 9 frameworks" },
];
const WITHOUT = ["Mixing icon packs that never quite match", "Redrawing strokes to fit your grid", "Hunting for the right file export", "Shipping a whole font for three icons"];

/** Side-by-side "with / without" comparison. */
export default function Compare() {
  return (
    <Section eyebrow="Why Kite" centered title={<>What actually makes<br />it different.</>}>
      <div className="k-compare">
        <div className="k-compare__col k-compare__col--with k-grad--teal">
          <h3>With Kite Icons</h3>
          <ul>
            {WITH.map((w) => (
              <li key={w.text}><Glyph name={w.icon} size={18} />{w.text}</li>
            ))}
          </ul>
        </div>
        <span className="k-compare__vs">VS</span>
        <div className="k-compare__col">
          <h3>Without</h3>
          <ul>
            {WITHOUT.map((w) => (
              <li key={w}><span className="k-compare__x" aria-hidden="true">×</span>{w}</li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}
