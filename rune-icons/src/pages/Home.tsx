import SiteHeader from "../layout/SiteHeader";
import SiteFooter from "../layout/SiteFooter";
import Hero from "../sections/Hero";
import Showcase from "../sections/Showcase";
import Features from "../sections/Features";
import Packages from "../sections/Packages";
import Brands from "../sections/Brands";
import Faq from "../sections/Faq";
import Cta from "../sections/Cta";

/** Page shell: a 3-column grid whose middle column holds every section, separated by dashed rules. */
export default function Home() {
  return (
    <div className="relative grid min-h-screen w-full grid-cols-[1fr_auto_1fr] grid-rows-[auto_1px_auto_1px_auto_1px_auto_1px_auto_1px_auto_1px_auto_1px_auto_1px_auto] overflow-hidden bg-[#F5F5F5] dark:bg-background">
      <SiteHeader />
      <main className="contents" id="main">
        <Hero />
        <div className="pointer-events-none col-span-full col-start-1 row-start-4 border-b-2 border-dashed" />
        <Showcase />
        <div className="pointer-events-none col-span-full col-start-1 row-start-6 border-b-2 border-dashed" />
        <Features />
        <div className="pointer-events-none col-span-full col-start-1 row-start-8 border-b-2 border-dashed" />
        <Packages />
        <div className="pointer-events-none col-span-full col-start-1 row-start-10 border-b-2 border-dashed" />
        <Brands />
        <div className="pointer-events-none col-span-full col-start-1 row-start-12 border-b-2 border-dashed" />
        <Faq />
        <div className="pointer-events-none col-span-full col-start-1 row-start-14 border-b-2 border-dashed" />
        <Cta />
      </main>
      <div className="pointer-events-none col-span-full col-start-1 row-start-16 border-b-2 border-dashed" />
      <SiteFooter />
      <div className="pointer-events-none fixed inset-y-0 left-1/2 z-60 -translate-x-1/2 border-x-2 border-dashed w-[95vw] max-w-[1440px] md:w-[90vw] 2xl:w-[85vw] 2xl:max-w-[1800px]" />
    </div>
  );
}
