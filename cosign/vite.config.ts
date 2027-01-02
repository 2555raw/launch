import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The /api calls go to server.mjs; in development run `npm start` next to `npm run dev`.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:8080' } },
})
