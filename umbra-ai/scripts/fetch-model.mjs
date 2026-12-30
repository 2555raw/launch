// Downloads the GGUF model for the built-in engine on first boot (e.g. on
// Railway), if EMBEDDED_MODEL_URL is set and EMBEDDED_MODEL_PATH is missing.
// It never stops the app from starting: on any failure the site starts
// without the built-in engine.
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const url = process.env.EMBEDDED_MODEL_URL;
const dest = process.env.EMBEDDED_MODEL_PATH;
if (!url || !dest) process.exit(0);
const file = path.resolve(dest);
const dir = path.dirname(file);
const tmp = file + ".part";

/** Other models in the same folder: left over from an earlier EMBEDDED_MODEL_PATH. */
function others() {
  try {
    return fs.readdirSync(dir).map((f) => path.join(dir, f)).filter((p) => p !== file && /\.gguf(\.part)?$/i.test(p));
  } catch {
    return [];
  }
}
function remove(list) {
  for (const p of list) {
    fs.rmSync(p, { force: true });
    console.log(`[model] removed: ${path.basename(p)}`);
  }
}

try {
  // Unfinished downloads only take space.
  remove(others().filter((p) => p.endsWith(".part")));
  fs.rmSync(tmp, { force: true });

  if (fs.existsSync(file) && fs.statSync(file).size > 1_000_000) {
    console.log(`[model] already present: ${file}`);
    remove(others());
    process.exit(0);
  }
  fs.mkdirSync(dir, { recursive: true });
  console.log(`[model] downloading ${url}`);
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

  // If the volume cannot hold the new model next to the old ones, remove the old ones first.
  const size = Number(res.headers.get("content-length")) || 0;
  try {
    const st = fs.statfsSync(dir);
    const free = st.bavail * st.bsize;
    if (size && free < size + 200_000_000) {
      console.log(`[model] not enough room (${(free / 1e9).toFixed(1)} GB free, ${(size / 1e9).toFixed(1)} GB needed): removing old models`);
      remove(others());
    }
  } catch {}

  await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(tmp));
  fs.renameSync(tmp, file);
  console.log(`[model] ready: ${file} (${(fs.statSync(file).size / 1e6).toFixed(0)} MB)`);
  remove(others());
} catch (e) {
  fs.rmSync(tmp, { force: true });
  console.error(`[model] could not get the model (${e instanceof Error ? e.message : e}); the app will start without the built-in engine`);
}
process.exit(0);
