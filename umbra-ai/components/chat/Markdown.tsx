"use client";
import { memo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { Check, Copy } from "lucide-react";
import { useT } from "../AppState";

/**
 * Renders model output as Markdown. Raw HTML in the output is NOT rendered
 * (react-markdown escapes it), links open safely, and images are shown as
 * links only so a reply cannot make the browser fetch third-party URLs.
 */
function CodeBlock({ children, className }: { children?: React.ReactNode; className?: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const lang = /language-(\w+)/.exec(className || "")?.[1] || "";
  const text = extractText(children);
  return (
    <div className="my-3 overflow-hidden rounded-xl border border-line bg-[rgb(var(--side))]">
      <div className="flex items-center justify-between border-b border-line px-3 py-1.5 text-[12px] text-faint">
        <span className="font-mono">{lang || t("code")}</span>
        <button
          onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1300); }}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-raised hover:text-fg"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />} {copied ? t("Copied") : t("Copy")}
        </button>
      </div>
      <pre className="p-3.5"><code className={className}>{children}</code></pre>
    </div>
  );
}

function extractText(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (node && typeof node === "object" && "props" in node) return extractText((node as { props: { children?: React.ReactNode } }).props.children);
  return "";
}

export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { detect: true, ignoreMissing: true }]]}
        components={{
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children, ...rest }) => {
            const inline = !className && !String(extractText(children)).includes("\n");
            if (inline) return <code {...rest}>{children}</code>;
            return <CodeBlock className={className}>{children}</CodeBlock>;
          },
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer nofollow">{children}</a>
          ),
          img: ({ src, alt }) => (
            <a href={typeof src === "string" ? src : undefined} target="_blank" rel="noopener noreferrer nofollow">[imagen: {alt || "enlace"}]</a>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
});
