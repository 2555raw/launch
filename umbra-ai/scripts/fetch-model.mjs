// Downloads the GGUF model for the built-in engine on first boot (e.g. on
// Railway), if EMBEDDED_MODEL_URL is set and EMBEDDED_MODEL_PATH is missing.
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const url = process.env.EMBEDDED_MODEL_URL;
const dest = process.env.EMBEDDED_MODEL_PATH;
if (!url || !dest) process.exit(0);
const file = path.resolve(dest);
if (fs.existsSync(file) && fs.statSync(file).size > 1_000_000) {
  console.log(`[model] already present: ${file}`);
  process.exit(0);
}
fs.mkdirSync(path.dirname(file), { recursive: true });
console.log(`[model] downloading ${url}`);
const res = await fetch(url, { redirect: "follow" });
if (!res.ok || !res.body) {
  console.error(`[model] error ${res.status}; the app will start without the built-in engine`);
  process.exit(0);
}
const tmp = file + ".part";
await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(tmp));
fs.renameSync(tmp, file);
console.log(`[model] ready: ${file} (${(fs.statSync(file).size / 1e6).toFixed(0)} MB)`);
// Free the volume: remove models left over from an earlier EMBEDDED_MODEL_PATH.
for (const f of fs.readdirSync(path.dirname(file))) {
  const p = path.join(path.dirname(file), f);
  if (p !== file && /\.gguf(\.part)?$/i.test(f)) {
    fs.rmSync(p, { force: true });
    console.log(`[model] removed old model: ${f}`);
  }
}
