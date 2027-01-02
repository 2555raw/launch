# LIVESTRIKE ($LIVESTRIKE)

No build step and no dependencies. It also works on any static host.

- `data.js`: set `CONFIG` when the coin is live. Also holds the conflicts, flags and city coordinates.
- `leaders.js`: the parody characters and their invented lines.
- `globe.js`: the 3D scene (three.js, in `vendor/`): globe, figures, towers, missiles, camera.
- `app.js`: reads 14 days of Wikipedia's Current events portal in one request, scores it and draws the sidebar.
- `market.js` (server) and `market-panel.js` (page): the markets column.
- `planes.js`, `tv.js` (server) and `extras.js` (page): aircraft from adsb.lol and live news video from YouTube.
- `news.js`: the wire. Reads the outlets' public RSS feeds; edit `FEEDS` and the keyword rules there.
- `server.js`: serves the folder and `/api/wire`, one shared copy of the reports for all visitors. Start with `npm start`.
- `seed.json`: a saved copy of those pages (CC BY-SA 4.0), shown with its date when the live source fails.
- `land.png`, `borders.json`: made from Natural Earth data.
