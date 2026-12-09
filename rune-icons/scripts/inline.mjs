// Bundle dist/ into one self-contained HTML file (assets as data: URIs, internal links neutralised).
import fs from "node:fs";
import path from "node:path";

const dist = "dist";
const MIME = { ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const dataUri = (rel) => {
  const file = path.join(dist, rel);
  return `data:${MIME[path.extname(file)]};base64,${fs.readFileSync(file).toString("base64")}`;
};
const inlineAssets = (text) =>
  text.replace(/\/(brand|brand-logos|landing\/gradient|fonts)\/[\w.-]+\.(svg|webp|woff2|png)/g, (m) => dataUri(m.slice(1)));

let html = fs.readFileSync(path.join(dist, "index.html"), "utf8");
const css = fs.readFileSync(path.join(dist, "assets", fs.readdirSync(path.join(dist, "assets")).find((f) => f.endsWith(".css"))), "utf8");
let js = fs.readFileSync(path.join(dist, "assets", fs.readdirSync(path.join(dist, "assets")).find((f) => f.endsWith(".js"))), "utf8");
js = js.replace(/href:"\/[a-z-]*"/g, 'href:"#"').replace(/<\/script/g, "<\\/script");

html = html
  .replace(/<script type="module" crossorigin src="[^"]+"><\/script>/, "")
  .replace(/<link rel="stylesheet" crossorigin href="[^"]+">/, "")
  .replace(/<link rel="(icon|apple-touch-icon|preload)"[^>]*>\n?\s*/g, "")
  .replace("</head>", () => `<link rel="icon" href="${dataUri("icon.png")}" type="image/png" />\n<style>${inlineAssets(css)}</style>\n</head>`)
  .replace("</body>", () => `<script type="module">${inlineAssets(js)}</script>\n</body>`);

fs.writeFileSync(path.join(dist, "kite-icons.html"), html);
console.log("kite-icons.html", (html.length / 1024).toFixed(0), "KB");
