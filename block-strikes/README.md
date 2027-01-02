# LIVESTRIKE ($LIVESTRIKE)

Static site, no build step. Serve this folder with any web server.

- `data.js`: set `CONFIG` when the coin is live. Also holds the conflicts, flags and city coordinates.
- `leaders.js`: the parody characters and their invented lines.
- `globe.js`: the WebGL block globe, zoom, stickers and missile paths.
- `app.js`: reads 14 days of Wikipedia's Current events portal in one request, scores it and draws the sidebar.
- `seed.json`: a saved copy of those pages (CC BY-SA 4.0), shown with its date when the live source fails.
- `land.png`, `borders.json`: made from Natural Earth data.
