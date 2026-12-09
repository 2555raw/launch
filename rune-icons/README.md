# Rune Icons — visual replica

Static, visual 1:1 recreation of the [runeicons.com](https://runeicons.com) landing page
(React + TypeScript + Vite). Only the look is reproduced; interactive logic (editor, rocket
launch, search, theme switch, FAQ toggles) is intentionally not implemented. The one
behaviour kept is the scroll effect on the header (announcement banner collapses and the
header gains its blurred background).

**Credit:** landing page design, UI, illustrations, stylesheet and fonts by the
**Rune Icons Team — https://runeicons.com**. Their terms require a visible credit link for
any project that ships parts of the site, and forbid selling or redistributing those parts.
Brand logos belong to their owners and are shown for identification only.

## Structure

- `src/pages/Home.tsx` — page grid and section order
- `src/layout/` — header (`SiteHeader`), footer, inline SVG icon sprite
- `src/sections/` — Hero, Showcase, Features, Packages, Brands, FAQ, CTA
- `src/styles/rune.css` — the original compiled Tailwind stylesheet; `fonts.css` — Satoshi + Geist Mono
- `public/` — fonts, gradients, brand logos

## Run

```bash
npm install
npm run dev
```
