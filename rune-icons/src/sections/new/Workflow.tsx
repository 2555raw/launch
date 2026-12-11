import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import Section from "../../components/Section";
import Glyph from "../../components/Glyph";

const STEPS = [
  {
    title: "Find",
    icon: "messaging/message-square-text",
    tags: ["Search", "Categories", "Tags"],
    body: "Search 900+ glyphs by name or tag, or browse sixteen categories. Every result shows all five styles side by side.",
    preview: ["documents/file-text", "documents/folder-open", "documents/clipboard", "documents/inbox"],
  },
  {
    title: "Tune",
    icon: "layouts/layers-2",
    tags: ["Stroke", "Size", "Colour", "Motion"],
    body: "Drag points, change stroke width, swap colours or add a gradient. The preview updates as you go.",
    preview: ["identity/shield", "identity/shield-check", "identity/lock", "identity/lock-open"],
  },
  {
    title: "Export",
    icon: "documents/save",
    tags: ["SVG", "JSX", "PNG"],
    body: "Copy clean SVG or a ready React component, or download a PNG at any size. No sign-up, no watermark.",
    preview: ["code/copy", "code/server", "code/git-branch", "code/compass"],
  },
  {
    title: "Ship",
    icon: "messaging/send",
    tags: ["npm", "Tree-shaking", "Types"],
    body: "Install the package for your framework. Each icon is its own module, so you only ship what you import.",
    preview: ["money/package", "money/gift", "money/shopping-bag", "money/receipt"],
  },
];

/** Numbered list where one row at a time opens to show its detail. */
export default function Workflow() {
  const [open, setOpen] = useState(0);
  return (
    <Section eyebrow="Workflow" centered title={<>From search to shipped,<br />in four steps.</>}>
      <ol className="k-steps">
        {STEPS.map((s, i) => {
          const isOpen = open === i;
          return (
            <li key={s.title} className={`k-step${isOpen ? " is-open" : ""}`}>
              <button type="button" className="k-step__head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? -1 : i)}>
                <span className="k-step__title">
                  <Glyph name={s.icon} size={26} />
                  {s.title}
                  <sup>{String(i + 1).padStart(2, "0")}</sup>
                </span>
                <span className="k-step__toggle" aria-hidden="true">{isOpen ? "×" : "+"}</span>
              </button>
              <ul className="k-chips">
                {s.tags.map((t) => <li key={t}>{t}</li>)}
              </ul>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    className="k-step__body"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
                  >
                    <div className="k-step__inner">
                      <div className="k-step__preview">
                        {s.preview.map((name) => (
                          <span key={name}><Glyph name={name} size={30} variant="duotone" /></span>
                        ))}
                      </div>
                      <p>{s.body}</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}
