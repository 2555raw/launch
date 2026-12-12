import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Preloads the fonts the first screen uses, so the headline does not swap fonts after it appears.
function preloadFonts(names: RegExp): Plugin {
  return {
    name: 'preload-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const files = Object.keys(ctx.bundle ?? {}).filter((f) => f.endsWith('.woff2') && names.test(f))
        return files.map((f) => ({ tag: 'link', attrs: { rel: 'preload', href: `${process.env.VITE_BASE ?? '/'}${f}`, as: 'font', type: 'font/woff2', crossorigin: '' }, injectTo: 'head' as const }))
      },
    },
  }
}

export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react(), preloadFonts(/(Geist-400|Geist-500|LT-Remark-400)/)],
  server: { port: 5173, host: true },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        // Vendor code in its own chunks: a new deploy does not make returning visitors re-download React, MUI or viem.
        manualChunks: (id) => {
          if (!id.includes('node_modules')) return undefined
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return 'vendor-react'
          if (/node_modules\/(@mui|@emotion)\//.test(id)) return 'vendor-mui'
          if (/node_modules\/@noble\/post-quantum\//.test(id)) return 'vendor-pq'
          if (/node_modules\/(viem|ox|abitype|@noble|@scure|isows|ws)\//.test(id)) return 'vendor-viem'
          if (/node_modules\/motion/.test(id)) return 'vendor-motion'
          return undefined
        },
      },
    },
  },
})
