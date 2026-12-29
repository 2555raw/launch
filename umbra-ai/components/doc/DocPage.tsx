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
  return (
    <main className="min-h-dvh bg-[#090807] text-white">
      <Nav signedIn={Boolean(user)} social={config.social} />
      <article className="md mx-auto max-w-[780px] px-5 pb-10 pt-10 text-neutral-300 sm:px-8 [&_h1]:text-[38px] [&_h1]:tracking-[-0.035em] [&_h1]:text-white [&_h2]:mt-14 [&_h2]:scroll-mt-24 [&_h2]:text-[24px] [&_h2]:text-white [&_h3]:scroll-mt-24 [&_h3]:text-white [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-white/10 [&_pre]:bg-[#0f0f0f] [&_pre]:p-4 [&_strong]:text-white">
        <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSlug, [rehypeHighlight, { ignoreMissing: true }]]}>
          {md}
        </ReactMarkdown>
      </article>
      <Footer />
    </main>
  );
}
