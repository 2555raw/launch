import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // One JS file, so the build can be inlined into a single self-contained HTML page.
  build: { rolldownOptions: { output: { codeSplitting: false } } },
});
