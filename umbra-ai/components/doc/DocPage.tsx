import { config } from "@/lib/config";
import fs from "node:fs";
import path from "node:path";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import rehypeHighlight from "rehype-highlight";
import { Nav } from "../landing/Nav";
import { Footer } from "../landing/Footer";
import { getSessionUser } from "@/lib/session";
import { getLang, getT } from "@/lib/i18n/server";
import GithubSlugger from "github-slugger";
import { DocsExplore, DocsQuickstart, DocsShell, type DocGroup } from "./DocsShell";

/** Headings of a Markdown file with the same ids rehype-slug gives them. */
function headings(md: string) {
  const slugger = new GithubSlugger();
  const out: { depth: number; title: string; slug: string }[] = [];
  let fence = false;
  for (const line of md.split("\n")) {
    if (/^\s*```/.test(line)) fence = !fence;
    if (fence) continue;
    const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) {
      const title = m[2].replace(/[`*_]/g, "");
      out.push({ depth: m[1].length, title, slug: slugger.slug(title) });
    }
  }
  return out;
}

/** Renders a Markdown file from /docs as a page (NAME.zh.md for Chinese, if present), with the site's nav and footer. */
export async function DocPage({ name }: { name: "DOCS" | "PRIVACY" | "TERMS" }) {
  const lang = await getLang();
  const dir = path.join(process.cwd(), "docs");
  const zh = path.join(dir, `${name}.zh.md`);
  const file = lang === "zh" && fs.existsSync(zh) ? zh : path.join(dir, `${name}.md`);
  const md = fs.readFileSync(file, "utf8");
  const user = await getSessionUser();
  if (name === "DOCS") {
    const t = await getT();
    const h2 = headings(md).filter((h) => h.depth === 2);
    // Sections in DOCS.md order: Install, Run, Robinhood Chain, Models, Sign-in, Languages, Deploy, Architecture, Tests, Limitations.
    const pick = (...ix: number[]) => ix.map((i) => h2[i]).filter(Boolean);
    const groups: DocGroup[] = [
      { label: t("Start"), items: pick(0, 1) },
      { label: t("Use the chat"), items: pick(3, 4, 2, 5) },
      { label: t("Build"), items: pick(6, 7, 8) },
      { label: t("Reference"), items: pick(9) },
    ];
    const s = (i: number) => h2[i]?.slug || "";
    const body = md.replace(/^# .*\n/, "");
    return (
      <DocsShell groups={groups} signedIn={Boolean(user)}>
        <DocsQuickstart />
        <article className="md mt-16 max-w-[780px] text-neutral-300 [&_h2]:mt-16 [&_h2]:scroll-mt-10 [&_h2]:text-[24px] [&_h2]:tracking-[-0.03em] [&_h2]:text-white [&_h3]:scroll-mt-10 [&_h3]:text-white [&_pre]:rounded-[14px] [&_pre]:bg-black [&_pre]:p-4 [&_strong]:text-white">
          <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSlug, [rehypeHighlight, { ignoreMissing: true }]]}>
            {body}
          </ReactMarkdown>
        </article>
        <DocsExplore links={{ models: s(3), signin: s(4), chain: s(2), deploy: s(6), architecture: s(7), limitations: s(9) }} />
        <p className="mt-16 text-[13px] text-neutral-500">{t("Forgotn is not affiliated with, endorsed by, or officially connected with Robinhood Markets, Inc.")}</p>
      </DocsShell>
    );
  }
  // Terms and Privacy: legal layout with a header, tabs and a table of contents.
  const t = await getT();
  const title = md.match(/^# (.*)$/m)?.[1] || name;
  const updated = md.match(/^(Last updated|最后更新)[:：]\s*(.*)$/m);
  const body = md.replace(/^# .*\n/, "").replace(/^(Last updated|最后更新)[:：].*\n/m, "");
  const toc = headings(body).filter((h) => h.depth === 2);
  const tabs: [string, string, boolean][] = [
    [t("Terms of Service"), "/terms", name === "TERMS"],
    [t("Privacy Policy"), "/privacy", name === "PRIVACY"],
  ];
  return (
    <main className="min-h-dvh bg-black text-white">
      <Nav signedIn={Boolean(user)} social={config.social} />
      <header className="border-b border-white/[0.06]">
        <div className="mx-auto max-w-[1100px] px-5 pb-8 pt-12 sm:px-8">
          <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-neutral-500">{t("Legal")}</p>
          <h1 className="mt-2 text-[34px] font-semibold tracking-[-0.035em] text-white sm:text-[40px]">{title}</h1>
          {updated && <p className="mt-2 text-[13px] text-neutral-400">{t("Last updated")}: {updated[2]}</p>}
          <nav className="mt-6 flex gap-1.5" aria-label={t("Legal")}>
            {tabs.map(([label, href, active]) => (
              <a key={href} href={href} aria-current={active ? "page" : undefined} className={`rounded-full px-3.5 py-1.5 text-[13px] transition ${active ? "bg-white text-black" : "bg-white/[0.06] text-neutral-300 hover:bg-white/[0.1] hover:text-white"}`}>
                {label}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <div className="mx-auto grid max-w-[1100px] gap-10 px-5 pb-20 pt-10 sm:px-8 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <p className="text-[11.5px] font-medium uppercase tracking-[0.12em] text-neutral-500">{t("On this page")}</p>
            <ol className="mt-3 space-y-1.5 border-l border-white/[0.08] text-[13px]">
              {toc.map((h) => (
                <li key={h.slug}>
                  <a href={`#${h.slug}`} className="-ml-px block border-l border-transparent pl-3 leading-snug text-neutral-400 transition hover:border-white/40 hover:text-white">{h.title}</a>
                </li>
              ))}
            </ol>
          </div>
        </aside>
        <article className="md min-w-0 max-w-[720px] text-[14.5px] leading-[1.75] text-neutral-300 [&_a]:text-white [&_a]:underline [&_a]:decoration-white/30 [&_a]:underline-offset-4 hover:[&_a]:decoration-white [&_h2]:mt-12 [&_h2]:scroll-mt-24 [&_h2]:border-t [&_h2]:border-white/[0.06] [&_h2]:pt-10 [&_h2]:text-[20px] [&_h2]:font-semibold [&_h2]:tracking-[-0.02em] [&_h2]:text-white first:[&_h2]:mt-0 [&_h3]:mt-7 [&_h3]:scroll-mt-24 [&_h3]:text-[15.5px] [&_h3]:font-semibold [&_h3]:text-white [&_li]:my-1.5 [&_strong]:font-semibold [&_strong]:text-white [&_table]:my-5 [&_table]:w-full [&_table]:border-collapse [&_table]:overflow-hidden [&_table]:rounded-xl [&_table]:text-[13.5px] [&_td]:border-t [&_td]:border-white/[0.06] [&_td]:px-4 [&_td]:py-2.5 [&_td]:align-top [&_th]:bg-white/[0.04] [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-left [&_th]:font-medium [&_th]:text-white [&_tr]:bg-[#0b0b0d]">
          <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSlug]}>
            {body}
          </ReactMarkdown>
        </article>
      </div>
      <Footer />
    </main>
  );
}
