import Section from "../../components/Section";

const CARDS = [
  { n: "01", title: "Pick a glyph", tag: "Any style", body: "Choose from 900+ icons and switch between outline, duotone, fill, pixel and glass.", orb: "k-orb--violet" },
  { n: "02", title: "Make it yours", tag: "In the browser", body: "Edit points, stroke and colour in the editor. Undo anything, reset any time.", orb: "k-orb--green" },
  { n: "03", title: "Paste and ship", tag: "Zero runtime", body: "Copy SVG or JSX, or install the package and import exactly the icons you use.", orb: "k-orb--pink" },
];

/** Three numbered steps, each with a soft glowing orb. */
export default function HowItWorks() {
  return (
    <Section eyebrow="How it works" centered title={<>Great icons without<br />the busywork.</>}>
      <div className="k-how">
        {CARDS.map((c) => (
          <article key={c.n} className="k-how__card">
            <div className="k-how__stage">
              <span className={`k-orb ${c.orb}`}>{c.n}</span>
            </div>
            <h3>
              {c.title} <span className="k-tag">{c.tag}</span>
            </h3>
            <p>{c.body}</p>
          </article>
        ))}
      </div>
    </Section>
  );
}
