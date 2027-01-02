# Block Strikes ($STRIKES)

Static site, no build step. Serve this folder with any web server.

- `app.js`: set `CONFIG` at the top (contract, X, pump.fun, chart) when the coin is live. Empty links show as "SOON".
- `EVENTS`, `TRACKS` and `FRONTS` in `app.js` are a hand-written snapshot dated by `SNAP`. Update them together.
- The wire and the newspaper stickers load live from Wikipedia's Current events portal, and fall back to the snapshot.
- `land.png`: 0.25 degree land mask made from Natural Earth data.
