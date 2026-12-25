import { defineConfig } from '@playwright/test';

// End-to-end tests run against the production build served by the VEILORA server, so the real
// Content-Security-Policy and headers apply. Build first: `npm run build`.
const PORT = 8791;
export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  expect: { timeout: 30_000 },
  workers: 2,
  reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'off' },
  webServer: {
    command: `node ../server/src/main.ts`,
    env: { STATIC_DIR: 'dist', PORT: String(PORT), HOST: '127.0.0.1', DATA_DIR: 'test-results/server-data' },
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1366, height: 860 } } },
    { name: 'mobile', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
});
