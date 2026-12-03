# MEI 梅 — site

Same layout, components and copy as the original index site, rebranded pink and red,
under the name **MEI 梅** (梅 = plum blossom).

No build step, no dependencies: plain HTML, CSS and vanilla JS.

```
index.html   header, footer, mount point
styles.css   brand variables at the top (--pink, --red, …), then every section
app.js       data, translations (zh / en), the four views, pixel art, interactions
```

Views (hash routes): `#/` home · `#/indexes` index explorer · `#/launch` launch a token ·
`#/create` create index. Trade → explorer filtered to investable indexes; Markets and
Calls scroll to their section on the home page.

## Language

Chinese is the default, English the secondary. The 中 / EN switch in the header changes
it at any time, and the choice is saved in `localStorage` (`mei.lang`).

## Colors

| What | Original | Now |
| --- | --- | --- |
| Hero, "One place" and "Four markets" bands | blue / green / orange / pink blur | pink → red blur |
| Pixel butterflies, Calls panel | multicolor | pink, red, white |
| Main CTAs (Start building, Make a call, Launch), links, active tabs, focus | black / blue | red, pink, pink→red gradient |
| "Investable" badge, language pill, terminal highlights | green / white | pink and red |
| Neutrals (greys, white cards, black text) | — | unchanged |
| Market colors (red = up, green = down) | — | unchanged, these are data |

## Before publishing

- `CONFIG.xHandle` in `app.js` is a placeholder (`mei_markets`): put the real X account there.
- Prices and returns are fixed sample data; there is no market feed or contract behind
  Launch / Publish. Connect wallet uses `window.ethereum` if a browser wallet is present.

## Run it

```bash
python3 -m http.server 8000     # then open http://localhost:8000
```
