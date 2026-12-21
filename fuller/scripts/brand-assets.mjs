// Renders the app icons and the share image from the mark and the brand gradient.
// Usage: node scripts/brand-assets.mjs
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const MARK = fs.readFileSync(path.join(root, 'src/components/logoPath.ts'), 'utf8').match(/MARK_PATH =\s*'([^']+)'/)[1]
const DUSK = fs.readFileSync(path.join(root, 'src/theme/tokens.ts'), 'utf8').match(/export const DUSK = \[([\s\S]*?)\]\.join/)[1].split('\n').map((l) => l.trim().replace(/^'|',?$/g, '')).filter(Boolean).join(', ')
const font = (w) => `@font-face{font-family:G;font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(root, `src/fonts/Geist-${w}.woff2`)).toString('base64')})}`
const mark = (size) => `<svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="#fff"><path d="${MARK}"/></svg>`
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' })
const page = await browser.newPage()
const shot = async (w, h, body, file) => {
  await page.setViewportSize({ width: w, height: h })
  await page.setContent(`<!doctype html><style>${font(500)}${font(600)}body{margin:0;width:${w}px;height:${h}px;background:${DUSK};font-family:G;color:#fff;overflow:hidden}</style>${body}`)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: path.join(root, 'public', file), type: file.endsWith('.jpg') ? 'jpeg' : 'png', ...(file.endsWith('.jpg') && { quality: 90 }) })
}
const icon = (pct) => `<div style="width:1024px;height:1024px;display:grid;place-items:center">${mark(1024 * pct)}</div>`
await shot(1024, 1024, icon(0.5), 'icons/icon-1024.png')
await shot(1024, 1024, icon(0.42), 'icons/icon-maskable-1024.png')
await shot(1200, 630, `<div style="padding:80px;height:470px;display:flex;flex-direction:column;justify-content:space-between">
  <div style="display:flex;align-items:center;gap:22px;font-size:46px;font-weight:600;letter-spacing:-.03em">${mark(50)}Fuller<span style="font-weight:500;opacity:.8">富乐</span></div>
  <div style="font-size:84px;font-weight:600;line-height:1;letter-spacing:-.045em;max-width:900px">Long, short and launch on BNB Chain.</div>
  <div style="font-size:28px;opacity:.85">Alibaba, Tencent, Tesla, NVIDIA and more · your own wallet</div></div>`, 'brand/og.jpg')
await browser.close()
