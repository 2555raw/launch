import type { ReactNode } from "react";
import SiteHeader from "../layout/SiteHeader";
import SiteFooter from "../layout/SiteFooter";
import Hero from "../sections/Hero";
import Showcase from "../sections/Showcase";
import Features from "../sections/Features";
import Packages from "../sections/Packages";
import Brands from "../sections/Brands";
import Faq from "../sections/Faq";
import Cta from "../sections/Cta";
import Partners from "../sections/new/Partners";
import Numbers from "../sections/new/Numbers";
import Workflow from "../sections/new/Workflow";
import HowItWorks from "../sections/new/HowItWorks";
import Collections from "../sections/new/Collections";
import Compare from "../sections/new/Compare";
import StylesCarousel from "../sections/new/StylesCarousel";
import Trade from "../sections/new/Trade";

/** Sections in page order; a dashed rule is drawn between each. */
const SECTIONS: { key: string; node: ReactNode }[] = [
  { key: "hero", node: <><Hero /><Partners /></> },
  { key: "trade", node: <Trade /> },
  { key: "showcase", node: <Showcase /> },
  { key: "numbers", node: <Numbers /> },
  { key: "features", node: <Features /> },
  { key: "workflow", node: <Workflow /> },
  { key: "how", node: <HowItWorks /> },
  { key: "packages", node: <Packages /> },
  { key: "collections", node: <Collections /> },
  { key: "brands", node: <Brands /> },
  { key: "compare", node: <Compare /> },
  { key: "styles", node: <StylesCarousel /> },
  { key: "faq", node: <Faq /> },
  { key: "cta", node: <Cta /> },
];

const Rule = () => <div className="pointer-events-none col-span-full col-start-1 border-b-2 border-dashed" />;

/**
 * Page shell: a 3-column grid whose middle column holds every section.
 * Rows alternate content ("auto") and 1px dashed rules, in DOM order.
 */
export default function Home() {
  // header, rule, then each section followed by a rule, then the footer.
  const rows = ["auto", "1px", ...SECTIONS.flatMap(() => ["auto", "1px"]), "auto"];
  return (
    <div
      className="relative grid min-h-screen w-full grid-cols-[1fr_auto_1fr] overflow-hidden bg-[#F5F5F5] dark:bg-background"
      style={{ gridTemplateRows: rows.join(" ") }}
    >
      <SiteHeader />
      <div className="col-span-full" aria-hidden="true" />
      <main className="contents" id="main">
        {SECTIONS.map((s) => (
          <SectionRow key={s.key} id={s.key}>{s.node}</SectionRow>
        ))}
      </main>
      <SiteFooter />
      <div className="pointer-events-none fixed inset-y-0 left-1/2 z-60 -translate-x-1/2 border-x-2 border-dashed w-[95vw] max-w-[1440px] md:w-[90vw] 2xl:w-[85vw] 2xl:max-w-[1800px]" />
    </div>
  );
}

/** One grid row of content plus the rule beneath it. Multiple children share the row via a column wrapper. */
function SectionRow({ id, children }: { id: string; children: ReactNode }) {
  return (
    <>
      <div className="col-start-2 flex flex-col" data-section={id}>{children}</div>
      <Rule />
    </>
  );
}
