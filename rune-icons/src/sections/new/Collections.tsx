import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef } from "react";
import Section from "../../components/Section";
import Glyph from "../../components/Glyph";

const COLLECTIONS = [
  { name: "Documents", tag: "documents", count: 99, theme: "k-grad--teal", blurb: "Files, folders, clipboards and inboxes for every app that stores things.",
    icons: ["documents/file", "documents/file-text", "documents/folder", "documents/folder-open", "documents/clipboard", "documents/inbox", "documents/archive", "documents/save"] },
  { name: "Code", tag: "developer", count: 52, theme: "k-grad--ocean", blurb: "Branches, commits, servers and layers for dev tools and dashboards.",
    icons: ["code/git-branch", "code/git-commit-horizontal", "code/server", "code/copy", "code/compass", "code/group", "code/ungroup", "layouts/layers-2"] },
  { name: "Security", tag: "identity", count: 45, theme: "k-grad--violet", blurb: "Locks, shields and status marks that make trust visible.",
    icons: ["identity/lock", "identity/lock-open", "identity/shield", "identity/shield-check", "indicators/circle-check", "indicators/circle-alert", "indicators/info", "indicators/triangle-alert"] },
  { name: "Messaging", tag: "social", count: 46, theme: "k-grad--rose", blurb: "Mail, chat and calls for inboxes, support widgets and notifications.",
    icons: ["messaging/mail", "messaging/send", "messaging/phone", "messaging/message-circle", "messaging/message-square", "messaging/message-square-text", "messaging/contact", "messaging/phone-incoming"] },
  { name: "Commerce", tag: "money", count: 54, theme: "k-grad--amber", blurb: "Cards, receipts, bags and charts for stores and finance products.",
    icons: ["money/credit-card", "money/gift", "money/package", "money/receipt", "money/shopping-bag", "money/shopping-basket", "metrics/chart-area", "metrics/chart-pie"] },
];

function Card({ c, i, progress }: { c: (typeof COLLECTIONS)[number]; i: number; progress: MotionValue<number> }) {
  const n = COLLECTIONS.length;
  // Each card shrinks a little as the next one slides over it.
  const scale = useTransform(progress, [i / n, 1], [1, 1 - (n - 1 - i) * 0.035]);
  return (
    <div className="k-stack__slot" style={{ top: `calc(96px + ${i * 28}px)` }}>
      <motion.article className={`k-stack__card ${c.theme}`} style={{ scale }}>
        <span className="k-stack__index">{String(i + 1).padStart(2, "0")}</span>
        <div className="k-stack__panel">
          <div className="k-stack__meta">
            <span className="k-tag">{c.tag}</span>
            <span className="k-tag">{c.count} icons</span>
          </div>
          <h3>{c.name}</h3>
          <p>{c.blurb}</p>
          <div className="k-stack__icons">
            {c.icons.map((name, j) => (
              <Glyph key={name} name={name} size={30} variant={j % 2 ? "duotone" : "normal"} />
            ))}
          </div>
        </div>
      </motion.article>
    </div>
  );
}

/** Category cards that pin and pile up while scrolling. */
export default function Collections() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  return (
    <Section
      eyebrow="Collections"
      title={<>Grab a whole set.<br />Not one icon at a time.</>}
      action={<a className="k-btn k-btn--light" href="#">Explore categories</a>}
    >
      <div ref={ref} className="k-stack">
        {COLLECTIONS.map((c, i) => (
          <Card key={c.name} c={c} i={i} progress={scrollYProgress} />
        ))}
      </div>
    </Section>
  );
}
