import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// RAILGUN's engine was written for Node: it needs Buffer, process, stream and crypto in the browser.
export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    nodePolyfills({ include: ['buffer', 'process', 'stream', 'crypto', 'util', 'events', 'assert', 'path', 'os', 'vm'], globals: { Buffer: true, process: true, global: true } }),
  ],
  server: {
    proxy: { '/api': { target: process.env.VEILORA_API ?? 'http://localhost:8787', changeOrigin: true } },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 6000,
    rollupOptions: {
      input: { main: resolve(import.meta.dirname, 'index.html'), ...(process.env.VEILORA_PROBE ? { probe: resolve(import.meta.dirname, 'probe.html') } : {}) },
    },
  },
});
