import fs from "node:fs";
import path from "node:path";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import rehypeHighlight from "rehype-highlight";
import { Nav } from "../landing/Nav";
import { Footer } from "../landing/Footer";
import { getSessionUser } from "@/lib/session";

/** Renders a Markdown file from /docs as a page, with the site's nav and footer. */
export async function DocPage({ file }: { file: string }) {
  const md = fs.readFileSync(path.join(process.cwd(), "docs", file), "utf8");
  const user = await getSessionUser();
  return (
    <main className="min-h-dvh bg-[#090807] text-white">
      <Nav signedIn={Boolean(user)} />
      <article className="md mx-auto max-w-[780px] px-5 pb-10 pt-10 text-neutral-300 sm:px-8 [&_h1]:text-[38px] [&_h1]:tracking-[-0.035em] [&_h1]:text-white [&_h2]:mt-14 [&_h2]:scroll-mt-24 [&_h2]:text-[24px] [&_h2]:text-white [&_h3]:scroll-mt-24 [&_h3]:text-white [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-white/10 [&_pre]:bg-[#0f0f0f] [&_pre]:p-4 [&_strong]:text-white">
        <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSlug, [rehypeHighlight, { ignoreMissing: true }]]}>
          {md}
        </ReactMarkdown>
      </article>
      <Footer />
    </main>
  );
}
