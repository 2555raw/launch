# PAIRA — post-quantum launchpad (site)

抗量子签名发射平台 — quantum-resistant signature launch platform on BNB Chain.

Static site, no build step: plain HTML, CSS and vanilla JS. Colours: yellow and pastel white. Layout follows the reference landing section by section.

```
index.html   landing: hero with stock picker, live launches, how signing works, stock marquee,
             why post-quantum, sign / verify / Flap, four markets, launch registry,
             verified contracts, closing call
launch.html  "Launch a token": pick a stock, token details, initial buy, live preview,
             and a real ML-DSA-44 keygen + sign + verify in the browser (@noble/post-quantum 0.8 via esm.sh)
styles.css   design system and responsive rules
app.js       stock data (demo prices), shared header/footer, pixel butterflies, contracts list
```

Run it: `python3 -m http.server` in this folder, then open http://localhost:8000.

Not done yet: the on-chain ML-DSA-44 verifier contract and the hand-off to Flap; wallet connection.
The contracts listed are the ones already deployed (Quantum Vault, index factory and router, $BAOQI).
