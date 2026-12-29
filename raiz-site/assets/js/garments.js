/* ==========================================================================
   RAÍZ — Ilustraciones de producto realistas (SVG, estilo «ghost mannequin»)
   --------------------------------------------------------------------------
   El documento no incluye fotografías de producto («[Insertar imagen…]»).
   Mientras no haya sesión de fotos, cada prenda se dibuja en el color elegido
   con volumen, pliegues, interior visible, textura de punto y costuras.
   Cuando existan fotos reales, basta con añadir `photos` al producto en
   data.js (ver README) y la web las usará en lugar de estas ilustraciones.
   ========================================================================== */
(function () {
  "use strict";
  var uid = 0;
  var WM = "M113 99.6C113.6 99.4 114.3 99.2 114.7 99.2C115.1 99.1 115.6 98.9 115.9 98.8C116.2 98.6 116.7 98.5 117 98.4C117.5 98.3 118.6 97.8 119.5 97.3C119.7 97.2 120.1 97 120.4 96.9C121.2 96.5 124 94.4 125.2 93.3C126.7 91.9 127 91.7 127.2 92.1C127.3 92.3 127.4 93.6 127.4 95.2C127.4 97.8 127.4 98 127.6 98.2C128.1 98.4 147.1 98.4 147.4 98.1C147.5 98 147.6 91.1 147.6 68.2C147.6 38.9 147.6 38.5 147.3 38.3C147.1 38.2 143.7 38.1 137.4 38.1C128.9 38.1 127.7 38.2 127.4 38.4C127.1 38.6 127 38.7 127 40.8C127 42.5 127 42.9 126.8 43.1C126.6 43.4 126.5 43.4 126.1 43.1C125.9 43 125.6 42.7 125.3 42.5C124.9 42.2 123.1 40.9 122.2 40.3C121.6 39.9 120.7 39.4 118.5 38.4C118.1 38.3 117.7 38.1 117.6 38.1C117.4 38.1 117 38 116.7 37.8C116.4 37.7 115.7 37.4 115.1 37.4C114.6 37.3 113.8 37.1 113.3 36.9C112.6 36.7 111.8 36.7 107.4 36.7C102.6 36.7 102.2 36.7 101 37C100.4 37.2 99.5 37.4 99.1 37.5C98.5 37.6 97.7 37.9 95.3 38.8C92.1 40 88 43.1 85.2 46.5C83.4 48.6 83.2 49 82.1 50.7C76.5 59.9 75.8 72.9 80.5 83C82.2 86.8 85.3 90.8 88.4 93.4C90.4 95.1 92.6 96.5 94.4 97.3C96.8 98.4 97.9 98.8 99.9 99.3C100.6 99.4 101.3 99.6 101.4 99.7C101.8 99.9 104.4 100 108.1 100C111.5 99.9 112.1 99.9 113 99.6ZM21.6 98.1C21.7 98 21.8 93.7 21.8 79.7C21.8 60 21.8 60.6 22.5 61C22.7 61.1 23.2 61.6 23.6 62.1C25.4 64.5 26 65.2 27.6 67.4C28.6 68.6 29.8 70.1 30.2 70.7C30.6 71.2 31.3 72.2 31.8 72.7C32.2 73.3 32.9 74.2 33.3 74.7C33.7 75.3 34.5 76.3 35.1 77C37.1 79.7 39.1 82.2 40.1 83.6C40.7 84.4 41.9 85.9 42.8 87C43.6 88.1 44.7 89.5 45.1 90.1C45.6 90.7 46.5 91.9 47.2 92.8C47.9 93.7 49 95 49.5 95.8C50.1 96.6 50.8 97.5 51.1 97.8L51.7 98.3L65.1 98.3C77 98.3 78.6 98.3 78.7 98.1C78.9 97.9 78.9 97.8 78.6 97.5C78.5 97.3 76.6 95.1 74.5 92.6C72.5 90.1 70.4 87.6 69.9 87C69 85.9 68.5 85.1 66.1 82.3C65.3 81.4 62.8 78.3 60.4 75.5C51.9 65.3 47.6 60.1 47.1 59.5C46.9 59.2 46.6 58.8 46.6 58.7C46.6 58.3 47.3 57.8 48.2 57.6C49.2 57.2 52.3 55.7 53.6 54.8C61.8 49.3 65.9 41.1 65.9 30.3C65.9 19.5 62.1 11.9 54 6.6C52.3 5.5 48.4 3.7 47 3.4C46.7 3.3 46.1 3.1 45.7 2.9C45.3 2.8 44.6 2.6 44.1 2.6C43.6 2.5 42.7 2.3 42.1 2.2C40.2 1.7 37.4 1.6 18.6 1.6C0.8 1.6 0.4 1.6 0.2 1.9C0 2.2 0 9 0 50.1C0 87.1 0 98 0.2 98.1C0.4 98.4 21.3 98.4 21.6 98.1ZM179.9 98.1C180.1 97.9 180.1 95 180.1 68.2L180.1 38.6L179.8 38.4C179.5 38.2 178.3 38.1 169.9 38.1C161.5 38.1 160.3 38.2 160 38.4L159.6 38.6L159.6 68.2C159.6 95 159.6 97.9 159.9 98.1C160.1 98.3 161.2 98.3 169.9 98.3C178.6 98.3 179.7 98.3 179.9 98.1ZM247.6 98.1C247.7 97.9 247.8 95.9 247.8 90.4C247.8 83.9 247.7 83 247.5 82.8C247.3 82.5 245.9 82.5 234.2 82.4C222.3 82.4 221.1 82.3 221 82.1C220.9 81.9 224.6 76.2 234.6 61.3C235.5 60 238.9 54.9 242.2 50C245.4 45.1 248.5 40.6 249 40C249.4 39.3 249.8 38.7 249.8 38.6C249.8 38.5 249.6 38.4 249.5 38.3C249.3 38.2 239.9 38.1 220.2 38.1C192.9 38.1 191.3 38.1 191 38.4L190.6 38.7L190.7 46.1C190.7 52 190.8 53.6 190.9 53.8C191.1 53.9 193.5 54 202.9 54C213.9 54.1 214.6 54.1 214.8 54.4C214.9 54.6 214.9 54.8 214.6 55.2C214.4 55.7 205.9 68.3 201.3 75.2C197.9 80.2 186.6 97.1 186.3 97.5C186.2 97.7 186.2 97.9 186.2 98.1C186.3 98.3 188.6 98.3 216.9 98.3C243 98.3 247.4 98.3 247.6 98.1ZM111 82.3C108.9 82.1 106.6 81.2 104.8 79.9C102.1 77.9 100.2 74.9 99.6 71.6C99.3 69.8 99.3 66.6 99.6 65C100.3 61.7 102.1 58.9 104.7 57C106.1 55.9 106.9 55.5 108.7 54.8L110 54.3L113.4 54.3C116.8 54.3 116.8 54.3 117.9 54.7C119.6 55.3 120.8 56 122 56.9C124.6 58.8 126.1 61 127 64.3C127.4 65.5 127.4 65.9 127.4 68.3C127.4 70.7 127.4 71.1 127 72.5C125.8 76.8 122.8 80.1 118.4 81.7C117.7 82 116.8 82.2 115.5 82.3C113.5 82.4 113.1 82.4 111 82.3ZM22.3 44.3C22.1 44.2 21.9 44 21.8 43.8C21.8 43.6 21.8 38.1 21.8 31.4C21.8 19.6 21.8 19.4 22.2 19.2C22.4 19 23 19 25.8 19C31.4 19.1 34.4 19.7 37.2 21C39.6 22.2 41.1 24.1 42.3 27.3C42.7 28.3 42.7 28.6 42.7 31.7C42.7 34.9 42.7 35.2 42.3 36.2C41.3 39.2 39.7 41.3 37.7 42.3C36.1 43.1 35.1 43.5 34.3 43.6C33.9 43.7 33.3 43.8 33 43.9C32.7 44.1 31.7 44.2 30.6 44.3C28.3 44.5 22.7 44.5 22.3 44.3ZM171.3 28.3C175.3 26.1 176.6 25.3 177.4 24.8C177.8 24.5 178.7 24 179.4 23.6C180.1 23.3 180.9 22.8 181.3 22.6C181.9 22.2 183.9 21 187.2 19.1C187.9 18.8 188.5 18.4 188.7 18.3C188.8 18.2 189.4 17.8 190 17.5C190.7 17.1 191.8 16.5 192.6 16C193.3 15.6 194.6 14.8 195.3 14.4C196.9 13.6 197.3 13.1 197 12.7C196.6 12.2 195.4 10.7 194.4 9.3C193.8 8.6 192.8 7.4 192.1 6.5C191.4 5.6 190.4 4.3 189.8 3.6C189.2 2.8 188.4 1.8 188.1 1.3C187.2 0.3 186.8 0 186.3 0.4C185.9 0.6 184.9 1.5 180.9 4.9C179.7 6 178.1 7.4 177.4 8C176.6 8.7 174.7 10.3 173.2 11.7C171.6 13.1 169 15.3 167.5 16.6C163.7 19.9 163.5 20.1 163.5 20.5C163.5 20.8 164 21.7 164.9 22.9C165.7 23.9 166.9 25.5 167.5 26.4C169 28.5 169.5 29 169.8 29C170 29 170.7 28.7 171.3 28.3Z"; // logotipo Raíz, viewBox 249.8 x 100
  var WM_W = 249.8;

  function mirror(d) {
    // refleja un trazado respecto al eje x = 200
    return d.replace(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g, function (m, x, y) { return (400 - parseFloat(x)) + " " + y; });
  }
  function both(list) { return list.concat(list.map(mirror)); }

  /* ------------------------------------------------------------ prendas
     outline: silueta · inner: interior visible (cuello/cintura)
     folds: pliegues (sombra + brillo) · seams: costuras dobles
     lines: costuras/remates sólidos · glows: brillos de volumen [cx,cy,rx,ry]
     bands: zonas de canalé/elástico */
  var TEE_F = "M152 72 C168 98 232 98 248 72 C266 78 286 84 300 90 C322 98 340 112 350 128 L377 180 C362 190 344 198 326 205 C318 190 308 177 300 167 C304 240 303 340 299 437 C240 447 160 447 101 437 C97 340 96 240 100 167 C92 177 82 190 74 205 C56 198 38 190 23 180 L50 128 C60 112 78 98 100 90 C114 84 134 78 152 72 Z";
  var TEE_B = "M152 72 C170 82 230 82 248 72 C266 78 286 84 300 90 C322 98 340 112 350 128 L377 180 C362 190 344 198 326 205 C318 190 308 177 300 167 C304 240 303 340 299 437 C240 447 160 447 101 437 C97 340 96 240 100 167 C92 177 82 190 74 205 C56 198 38 190 23 180 L50 128 C60 112 78 98 100 90 C114 84 134 78 152 72 Z";
  var LS_F = "M152 72 C168 98 232 98 248 72 C266 78 286 84 300 90 C322 98 334 112 340 130 C352 200 358 300 367 392 C357 397 343 399 330 399 C322 322 312 252 302 190 C304 260 303 350 299 437 C240 447 160 447 101 437 C97 350 96 260 98 190 C88 252 78 322 70 399 C57 399 43 397 33 392 C42 300 48 200 60 130 C66 112 78 98 100 90 C114 84 134 78 152 72 Z";
  var LS_B = LS_F.replace("C168 98 232 98 248 72", "C170 82 230 82 248 72");
  var BRA_F = "M136 94 C144 94 154 94 162 94 C166 140 178 172 200 182 C222 172 234 140 238 94 C246 94 256 94 264 94 C268 150 282 196 300 230 C304 256 306 286 306 318 C240 332 160 332 94 318 C94 286 96 256 100 230 C118 196 132 150 136 94 Z";
  var BRA_B = "M136 94 C144 94 154 94 162 94 C168 128 184 150 200 152 C216 150 232 128 238 94 C246 94 256 94 264 94 C268 150 282 196 300 230 C304 256 306 286 306 318 C240 332 160 332 94 318 C94 286 96 256 100 230 C118 196 132 150 136 94 Z";
  var XBRA_F = "M132 94 C140 94 150 94 158 94 C166 148 182 176 200 180 C218 176 234 148 242 94 C250 94 260 94 268 94 C272 152 286 198 302 232 C305 258 306 288 306 318 C240 332 160 332 94 318 C94 288 95 258 98 232 C114 198 128 152 132 94 Z";
  var XBRA_B = "M98 252 C150 240 250 240 302 252 C304 274 305 296 306 318 C240 332 160 332 94 318 C95 296 96 274 98 252 Z";
  var LEG = "M114 108 C140 106 260 106 286 108 C292 140 298 180 298 214 C298 260 293 300 291 330 C288 380 286 430 284 470 C264 472 244 472 226 472 C224 420 220 330 214 262 C211 228 206 214 200 208 C194 214 189 228 186 262 C180 330 176 420 174 472 C156 472 136 472 116 470 C114 430 112 380 109 330 C107 300 102 260 102 214 C102 180 108 140 114 108 Z";
  var LEG78 = "M114 108 C140 106 260 106 286 108 C292 140 298 180 298 214 C298 260 293 300 291 330 C289 360 288 390 287 412 C266 414 244 414 223 414 C221 370 219 310 214 262 C211 228 206 214 200 208 C194 214 189 228 186 262 C181 310 179 370 177 414 C156 414 134 414 113 412 C112 390 111 360 109 330 C107 300 102 260 102 214 C102 180 108 140 114 108 Z";
  var LEG_BAND = "M118 50 C150 54 250 54 282 50 C284 70 285 90 286 110 C260 106 140 106 114 110 C115 90 116 70 118 50 Z";
  var LEG_IN = "M118 50 C150 54 250 54 282 50 C252 61 148 61 118 50 Z";
  var WIDE = "M118 94 C150 92 250 92 282 94 C292 130 300 170 306 210 C316 300 324 390 330 468 C296 474 256 474 222 472 C218 400 212 300 206 238 C204 224 202 218 200 216 C198 218 196 224 194 238 C188 300 182 400 178 472 C144 474 104 474 70 468 C76 390 84 300 94 210 C100 170 108 130 118 94 Z";
  var WIDE_BAND = "M120 54 C150 58 250 58 280 54 C281 68 282 82 282 96 C250 92 150 92 118 96 C118 82 119 68 120 54 Z";
  var WIDE_IN = "M120 54 C150 58 250 58 280 54 C252 64 148 64 120 54 Z";
  var JS_F = "M150 60 C156 60 166 60 172 60 C176 110 186 130 200 134 C214 130 224 110 228 60 C234 60 244 60 250 60 C256 108 272 148 290 172 C296 200 296 228 292 250 C298 270 300 296 296 330 C292 380 288 430 286 470 C266 472 246 472 228 472 C224 420 220 340 214 300 C211 270 206 254 200 248 C194 254 189 270 186 300 C180 340 176 420 172 472 C154 472 134 472 114 470 C112 430 108 380 104 330 C100 296 102 270 108 250 C104 228 104 200 110 172 C128 148 144 108 150 60 Z";
  var JS_B = JS_F.replace("C176 110 186 130 200 134 C214 130 224 110 228 60", "C180 140 190 180 200 186 C210 180 220 140 228 60");
  var SS_F = "M150 60 C156 60 166 60 172 60 C176 110 186 130 200 134 C214 130 224 110 228 60 C234 60 244 60 250 60 C256 108 272 148 290 172 C296 200 296 228 292 250 C298 272 302 300 304 326 C306 340 307 352 308 362 C280 368 250 370 222 370 C220 344 217 324 213 310 C209 286 206 272 200 266 C194 272 191 286 187 310 C183 324 180 344 178 370 C150 370 120 368 92 362 C93 352 94 340 96 326 C98 300 102 272 108 250 C104 228 104 200 110 172 C128 148 144 108 150 60 Z";
  var SS_B = SS_F.replace("C176 110 186 130 200 134 C214 130 224 110 228 60", "C180 140 190 180 200 186 C210 180 220 140 228 60");

  var G = {
    tee: {
      label: "Camiseta",
      front: TEE_F, back: TEE_B,
      innerF: "M152 72 C168 98 232 98 248 72 C232 80 168 80 152 72 Z",
      ribF: "M152 73 C168 99 232 99 248 73", ribB: "M152 73 C170 83 230 83 248 73",
      seamsF: both(["M101 427 C150 435 250 435 299 427", "M30 172 L80 196", "M100 92 C106 120 105 146 100 167"]).slice(0, 3).concat(["M100 92 C106 120 105 146 100 167", "M300 92 C294 120 295 146 300 167", "M370 172 L320 196", "M30 172 L80 196"]),
      seamsB: ["M101 427 C150 435 250 435 299 427", "M30 172 L80 196", "M370 172 L320 196", "M100 92 C106 120 105 146 100 167", "M300 92 C294 120 295 146 300 167", "M156 76 C172 87 228 87 244 76"],
      folds: both(["M110 186 C134 206 150 236 158 266", "M60 142 C70 160 80 176 92 188", "M168 432 C171 412 175 396 182 384", "M108 300 C116 320 122 340 124 362"]),
      glows: [[190, 250, 55, 160], [120, 140, 30, 40], [280, 140, 30, 40]],
      mark: [252, 140], bottom: 446
    },
    longsleeve: {
      label: "Camiseta manga larga",
      front: LS_F, back: LS_B,
      innerF: "M152 72 C168 98 232 98 248 72 C232 80 168 80 152 72 Z",
      ribF: "M152 73 C168 99 232 99 248 73", ribB: "M152 73 C170 83 230 83 248 73",
      seamsF: ["M101 427 C150 435 250 435 299 427", "M100 92 C106 124 104 160 98 190", "M300 92 C294 124 296 160 302 190"],
      seamsB: ["M101 427 C150 435 250 435 299 427", "M100 92 C106 124 104 160 98 190", "M300 92 C294 124 296 160 302 190", "M156 76 C172 87 228 87 244 76"],
      bands: both(["M35 372 C46 376 58 378 72 378 L70 399 C57 399 43 397 33 392 Z"]),
      folds: both(["M112 200 C134 222 150 248 158 274", "M346 248 C340 256 334 259 326 259", "M350 292 C343 298 335 300 326 299", "M354 336 C347 341 339 343 330 342", "M168 432 C171 412 175 396 182 384"]),
      glows: [[190, 250, 55, 160], [345, 260, 9, 90], [55, 260, 9, 90]],
      mark: [252, 140], bottom: 446
    },
    bra: {
      label: "Top deportivo",
      front: BRA_F, back: BRA_B,
      innerF: "M162 96 C166 140 178 172 200 182 C222 172 234 140 238 96 C232 128 218 146 200 148 C182 146 168 128 162 96 Z",
      bands: ["M97 286 C160 298 240 298 303 286 C304 296 305 307 306 318 C240 332 160 332 94 318 C95 307 96 296 97 286 Z"],
      seamsF: ["M165 100 C170 146 182 176 200 186 C218 176 230 146 235 100", "M99 308 C160 320 240 320 301 308", "M100 292 C160 304 240 304 300 292"],
      seamsB: ["M165 100 C171 132 186 152 200 155 C214 152 229 132 235 100", "M99 308 C160 320 240 320 301 308", "M100 292 C160 304 240 304 300 292", "M200 156 L200 284"],
      folds: both(["M112 238 C138 262 172 270 194 256", "M146 120 C148 150 152 176 160 196"]),
      glows: [[152, 222, 34, 28], [248, 222, 34, 28]],
      adjusters: [[140, 124], [244, 124]],
      bow: [200, 186, 0.62, "front"],
      mark: [200, 306], markSize: 0.55,
      bottom: 330, scale: 1.32, cy: 210
    },
    crossbra: {
      label: "Top espalda cruzada",
      front: XBRA_F, back: XBRA_B,
      innerF: "M158 96 C166 148 182 176 200 180 C218 176 234 148 242 96 C234 126 220 142 200 144 C180 142 166 126 158 96 Z",
      straps: ["M132 94 L158 94 L300 250 L270 255 Z", "M268 94 L242 94 L100 250 L130 255 Z"],
      bands: ["M97 286 C160 298 240 298 303 286 C304 296 305 307 306 318 C240 332 160 332 94 318 C95 307 96 296 97 286 Z"],
      seamsF: ["M161 100 C168 150 184 176 200 184 C216 176 232 150 239 100", "M99 308 C160 320 240 320 301 308", "M100 292 C160 304 240 304 300 292"],
      seamsB: ["M99 308 C160 320 240 320 301 308", "M100 292 C160 304 240 304 300 292", "M100 258 C150 247 250 247 300 258"],
      folds: both(["M112 240 C138 262 172 270 194 256"]),
      glows: [[152, 222, 34, 28], [248, 222, 34, 28]],
      bow: [200, 158, 0.8, "back"],
      mark: [200, 306], markSize: 0.55,
      bottom: 330, scale: 1.32, cy: 210
    },
    leggings: {
      label: "Leggings",
      front: LEG, back: LEG,
      band: LEG_BAND, innerF: LEG_IN, innerB: LEG_IN,
      seamsF: both(["M194 216 C188 300 182 390 177 468", "M118 460 C136 462 156 462 174 461"]).concat(["M200 110 L200 206", "M121 60 C150 64 250 64 279 60"]),
      seamsB: both(["M194 216 C188 300 182 390 177 468", "M118 460 C136 462 156 462 174 461"]).concat(["M200 110 L200 206", "M121 60 C150 64 250 64 279 60", "M112 156 C160 176 240 176 288 156", "M170 68 L230 68 L230 98 L170 98 Z"]),
      linesB: ["M174 75 L226 75"],
      folds: both(["M186 242 C174 224 158 212 138 206", "M124 328 C140 336 156 336 172 328", "M120 446 C136 442 156 442 173 446", "M118 432 C136 428 156 428 174 432", "M122 140 C150 146 170 150 190 150"]),
      glows: [[150, 280, 16, 150], [250, 280, 16, 150], [200, 82, 70, 14]],
      bow: [200, 100, 0.5, "front"],
      mark: [254, 82], markSize: 0.55, bottom: 472
    },
    leggings78: {
      label: "Leggings 7/8",
      front: LEG78, back: LEG78,
      band: LEG_BAND, innerF: LEG_IN, innerB: LEG_IN,
      seamsF: both(["M194 216 C189 290 185 350 180 410", "M115 403 C135 405 157 405 178 404"]).concat(["M200 110 L200 206", "M121 60 C150 64 250 64 279 60"]),
      seamsB: both(["M194 216 C189 290 185 350 180 410", "M115 403 C135 405 157 405 178 404"]).concat(["M200 110 L200 206", "M121 60 C150 64 250 64 279 60", "M112 156 C160 176 240 176 288 156", "M170 68 L230 68 L230 98 L170 98 Z"]),
      linesB: ["M174 75 L226 75"],
      folds: both(["M186 242 C174 224 158 212 138 206", "M124 328 C140 336 156 336 172 328", "M116 392 C134 388 156 388 178 392", "M122 140 C150 146 170 150 190 150"]),
      glows: [[150, 270, 16, 130], [250, 270, 16, 130], [200, 82, 70, 14]],
      mark: [254, 82], markSize: 0.55, bottom: 414
    },
    widepant: {
      label: "Pantalón amplio",
      front: WIDE, back: WIDE,
      band: WIDE_BAND, innerF: WIDE_IN, innerB: WIDE_IN,
      shirring: true,
      seamsF: both(["M74 456 C108 461 146 462 178 460"]).concat(["M200 98 L200 214"]),
      seamsB: both(["M74 456 C108 461 146 462 178 460", "M138 140 L172 140 L172 178 C160 182 150 182 138 178 Z"]).concat(["M200 98 L200 214"]),
      folds: both(["M146 112 C136 240 124 350 110 466", "M176 300 C177 370 180 420 184 468", "M110 240 C104 320 96 400 88 466", "M186 236 C176 220 160 206 140 200"]),
      glows: [[150, 300, 22, 160], [250, 300, 22, 160]],
      drawstring: true,
      mark: [258, 76], markSize: 0.5, bottom: 472
    },
    jumpsuit: {
      label: "Mono",
      front: JS_F, back: JS_B,
      innerF: "M172 62 C176 110 186 130 200 134 C214 130 224 110 228 62 C222 92 212 104 200 106 C188 104 178 92 172 62 Z",
      seamsF: both(["M194 258 C186 330 180 400 174 468", "M118 460 C134 462 154 462 172 461"]).concat(["M175 66 C179 114 188 134 200 138 C212 134 221 114 225 66", "M110 238 C160 248 240 248 290 238", "M200 140 L200 246"]),
      seamsB: both(["M194 258 C186 330 180 400 174 468", "M118 460 C134 462 154 462 172 461"]).concat(["M175 66 C181 140 190 182 200 190 C210 182 219 140 225 66", "M110 238 C160 248 240 248 290 238", "M200 192 L200 246", "M108 292 C160 310 240 310 292 292"]),
      folds: both(["M126 196 C146 214 176 220 196 210", "M118 244 C140 252 168 254 190 252", "M188 280 C176 266 160 258 140 256", "M120 352 C136 360 152 360 170 352", "M118 446 C136 442 154 442 172 446"]),
      glows: [[160, 190, 24, 40], [240, 190, 24, 40], [152, 340, 14, 110], [248, 340, 14, 110]],
      mark: [244, 150], markSize: 0.6, bottom: 472
    },
    shortsuit: {
      label: "Mono corto",
      front: SS_F, back: SS_B,
      innerF: "M172 62 C176 110 186 130 200 134 C214 130 224 110 228 62 C222 92 212 104 200 106 C188 104 178 92 172 62 Z",
      seamsF: both(["M96 352 C124 358 152 360 178 360"]).concat(["M175 66 C179 114 188 134 200 138 C212 134 221 114 225 66", "M110 238 C160 248 240 248 290 238", "M200 140 L200 264"]),
      seamsB: both(["M96 352 C124 358 152 360 178 360"]).concat(["M175 66 C181 140 190 182 200 190 C210 182 219 140 225 66", "M110 238 C160 248 240 248 290 238", "M200 192 L200 264", "M106 292 C160 308 240 308 294 292"]),
      folds: both(["M126 196 C146 214 176 220 196 210", "M118 244 C140 252 168 254 190 252", "M190 296 C178 282 160 274 136 272", "M104 340 C124 344 150 346 176 344"]),
      glows: [[160, 190, 24, 40], [240, 190, 24, 40], [150, 310, 18, 40], [250, 310, 18, 40]],
      mark: [244, 150], markSize: 0.6, bottom: 370
    }
  };

  /* -------------------------------------------------------------- color */
  function mix(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    var t = amt < 0 ? 0 : 255, p = Math.abs(amt);
    r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  function lum(hex) {
    var n = parseInt(hex.slice(1), 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  }

  /* --------------------------------------- filtros compartidos (una vez) */
  function ensureDefs() {
    if (document.getElementById("rz-defs")) return;
    var d = document.createElement("div");
    d.innerHTML = '<svg id="rz-defs" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false"><defs>' +
      '<filter id="rz-b2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2"/></filter>' +
      '<filter id="rz-b4" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4"/></filter>' +
      '<filter id="rz-b8" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="8"/></filter>' +
      '<filter id="rz-b16" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="16"/></filter>' +
      '<filter id="rz-b26" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="26"/></filter>' +
      '<filter id="rz-grain" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="1.3" numOctaves="1" seed="7" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .9 -.38"/></filter>' +
      '<filter id="rz-grain-l" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="1" seed="21" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .8 -.36"/></filter>' +
      '<filter id="rz-mottle" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .5 -.18"/></filter>' +
      "</defs></svg>";
    (document.body || document.documentElement).appendChild(d.firstChild);
  }

  /**
   * Dibuja una prenda.
   * @param {string} type   clave de G
   * @param {object} color  {hex, shade, name}
   * @param {object} opts   {view: 'front'|'back'|'detail', bg, cls, label}
   */
  function render(type, color, opts) {
    opts = opts || {};
    ensureDefs();
    var view = opts.view || "front";
    var def = G[type] || G.tee;
    var id = "g" + (++uid);
    var hex = color.hex, L = lum(hex);
    var dark = mix(hex, -0.55), deep = mix(hex, -0.38), soft = mix(hex, -0.16), light = mix(hex, L > 0.8 ? 0.35 : 0.22);
    var seamC = L > 0.62 ? mix(hex, -0.3) : mix(hex, 0.26);
    var label = opts.label || (def.label + ", " + color.name + (view === "back" ? " (espalda)" : view === "detail" ? " (detalle del tejido)" : ""));
    var cls = "garment" + (opts.cls ? " " + opts.cls : "");
    if (view === "detail") return renderDetail(id, def, color, cls, label, seamC);

    var isBack = view === "back";
    var outline = isBack ? def.back : def.front;
    var shapes = [outline];
    if (def.band) shapes.push(def.band);
    if (def.straps && isBack) shapes = shapes.concat(def.straps);
    var seams = (isBack ? def.seamsB : def.seamsF) || [];
    var lines = (isBack ? def.linesB : def.linesF) || [];
    var rib = isBack ? def.ribB : def.ribF;
    var inner = isBack ? def.innerB : def.innerF;
    var k0 = def.scale || 1, cy0 = def.cy || 250;
    var bottom = cy0 + ((def.bottom || 470) - cy0) * k0;
    var shadowW = (type === "bra" || type === "crossbra") ? 150 : (type === "widepant" ? 150 : 125);

    var s = [];
    s.push('<svg class="' + cls + '" viewBox="0 0 400 500" role="img" aria-label="' + label + '" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">');
    s.push("<defs>");
    s.push('<clipPath id="' + id + 'c">' + shapes.map(function (d) { return '<path d="' + d + '"/>'; }).join("") + "</clipPath>");
    // punto jersey: pequeñas «v» verticales
    s.push('<pattern id="' + id + 'k" width="3.2" height="4" patternUnits="userSpaceOnUse"><path d="M0 0 L1.6 3.2 L3.2 0" fill="none" stroke="#000" stroke-opacity=".07" stroke-width=".7"/><path d="M0 1 L1.6 4.2 L3.2 1" fill="none" stroke="#fff" stroke-opacity=".07" stroke-width=".5"/></pattern>');
    s.push('<pattern id="' + id + 'r" width="5" height="10" patternUnits="userSpaceOnUse"><rect width="2.4" height="10" fill="#000" opacity=".09"/><rect x="2.6" width="1" height="10" fill="#fff" opacity=".1"/></pattern>');
    s.push('<radialGradient id="' + id + 'lt" cx=".38" cy=".26" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".5" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".14"/></radialGradient>');
    s.push('<linearGradient id="' + id + 'v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></linearGradient>');
    s.push('<linearGradient id="' + id + 'in" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + dark + '"/><stop offset="1" stop-color="' + deep + '"/></linearGradient>');
    s.push("</defs>");

    // sombra de contacto + ambiente
    s.push('<ellipse cx="200" cy="' + (bottom + 12) + '" rx="' + shadowW + '" ry="10" fill="#3a3528" opacity=".16" filter="url(#rz-b8)"/>');
    s.push('<ellipse cx="200" cy="' + (bottom + 6) + '" rx="' + (shadowW * 0.72) + '" ry="4" fill="#2a261c" opacity=".2" filter="url(#rz-b4)"/>');

    s.push(k0 !== 1 ? '<g transform="translate(200 ' + cy0 + ") scale(" + k0 + ") translate(-200 -" + cy0 + ')">' : "<g>");
    // sombra proyectada suave detrás de la prenda
    s.push('<path d="' + outline + '" fill="#2a261c" opacity=".14" transform="translate(5 9)" filter="url(#rz-b8)"/>');

    // interior (cuello / cintura) — debajo
    if (inner) s.push('<path d="' + inner + '" fill="url(#' + id + 'in)"/>');

    // tejido base
    s.push('<g clip-path="url(#' + id + 'c)">');
    s.push('<rect x="-20" y="-20" width="440" height="540" fill="' + hex + '"/>');
    s.push('<rect x="-20" y="-20" width="440" height="540" filter="url(#rz-mottle)" opacity="' + (L > 0.75 ? ".12" : ".22") + '"/>');
    s.push('<rect x="-20" y="-20" width="440" height="540" fill="url(#' + id + 'k)"/>');
    if (def.band) s.push('<path d="' + def.band + '" fill="#000" opacity=".06"/><path d="' + def.band + '" fill="url(#' + id + 'r)" opacity=".55"/>');
    (def.bands || []).forEach(function (d) { s.push('<path d="' + d + '" fill="#000" opacity=".07"/><path d="' + d + '" fill="url(#' + id + 'r)" opacity=".5"/>'); });
    if (def.shirring) for (var x = 124; x < 280; x += 7) s.push('<path d="M' + x + ' 58 C' + (x + 2) + " 70 " + (x - 2) + " 82 " + x + ' 94" stroke="' + deep + '" stroke-width="2.2" opacity=".35" fill="none" filter="url(#rz-b2)"/>');
    // volumen: sombra interior en bordes
    shapes.forEach(function (d) { s.push('<path d="' + d + '" fill="none" stroke="' + dark + '" stroke-width="34" opacity="' + (L > 0.75 ? ".2" : ".34") + '" filter="url(#rz-b16)"/>'); });
    // brillos de volumen
    (def.glows || []).forEach(function (g) { s.push('<ellipse cx="' + g[0] + '" cy="' + g[1] + '" rx="' + g[2] + '" ry="' + g[3] + '" fill="' + light + '" opacity="' + (L > 0.8 ? ".55" : ".5") + '" filter="url(#rz-b16)"/>'); });
    // pliegues: sombra + brillo desplazado
    (def.folds || []).forEach(function (d) {
      s.push('<path d="' + d + '" fill="none" stroke="' + dark + '" stroke-width="8" stroke-linecap="round" opacity="' + (L > 0.75 ? ".22" : ".34") + '" filter="url(#rz-b4)"/>');
      s.push('<path d="' + d + '" fill="none" stroke="' + light + '" stroke-width="5" stroke-linecap="round" opacity=".6" transform="translate(3.5 -3.5)" filter="url(#rz-b4)"/>');
    });
    // sombras bajo tirantes cruzados
    if (def.straps && isBack) {
      s.push('<path d="' + def.straps[1] + '" fill="' + dark + '" opacity=".28" transform="translate(2 5)" filter="url(#rz-b4)"/>');
      s.push('<path d="' + def.straps[1] + '" fill="' + hex + '"/><path d="' + def.straps[1] + '" fill="url(#' + id + 'k)"/>');
      s.push('<path d="' + def.straps[0] + '" fill="' + dark + '" opacity=".28" transform="translate(-2 5)" filter="url(#rz-b4)"/>');
      s.push('<path d="' + def.straps[0] + '" fill="' + hex + '"/><path d="' + def.straps[0] + '" fill="url(#' + id + 'k)"/>');
      s.push('<path d="M120 252 C150 244 250 244 280 252" stroke="' + dark + '" stroke-width="5" opacity=".2" fill="none" filter="url(#rz-b4)"/>');
    }
    // cinturilla sobre las piernas: sombra
    if (def.band) s.push('<path d="M112 112 C150 108 250 108 288 112" stroke="' + dark + '" stroke-width="7" opacity=".3" fill="none" filter="url(#rz-b4)"/>');
    // luz general y grano
    s.push('<rect x="-20" y="-20" width="440" height="540" fill="url(#' + id + 'lt)"/>');
    s.push('<rect x="-20" y="-20" width="440" height="540" fill="url(#' + id + 'v)"/>');
    s.push('<rect x="-20" y="-20" width="440" height="540" filter="url(#rz-grain)" opacity=".16"/>');
    s.push('<rect x="-20" y="-20" width="440" height="540" filter="url(#rz-grain-l)" opacity=".14"/>');
    s.push("</g>");

    // borde de canalé del cuello (con volumen)
    if (rib) {
      s.push('<path d="' + rib + '" fill="none" stroke="' + soft + '" stroke-width="9" stroke-linecap="round"/>');
      s.push('<path d="' + rib + '" fill="none" stroke="' + light + '" stroke-width="2" stroke-linecap="round" opacity=".55" transform="translate(0 -2.5)"/>');
      s.push('<path d="' + rib + '" fill="none" stroke="' + dark + '" stroke-width="1.2" opacity=".35" transform="translate(0 4)"/>');
    }
    // borde de la abertura interior
    if (inner) s.push('<path d="' + inner + '" fill="none" stroke="' + light + '" stroke-width="1.4" opacity=".5"/>');

    // costuras: doble pespunte con relieve
    seams.forEach(function (d) {
      s.push('<path d="' + d + '" fill="none" stroke="' + dark + '" stroke-width="2.6" opacity=".16" filter="url(#rz-b2)"/>');
      s.push('<path d="' + d + '" fill="none" stroke="' + seamC + '" stroke-width="1" stroke-dasharray="2.6 2.2" opacity=".85" stroke-linecap="round" transform="translate(-1.6 0)"/>');
      s.push('<path d="' + d + '" fill="none" stroke="' + seamC + '" stroke-width="1" stroke-dasharray="2.6 2.2" opacity=".85" stroke-linecap="round" transform="translate(1.6 0)"/>');
    });
    lines.forEach(function (d) { s.push('<path d="' + d + '" fill="none" stroke="' + dark + '" stroke-width="1.6" opacity=".5" stroke-linecap="round"/><path d="' + d + '" fill="none" stroke="' + light + '" stroke-width="1" opacity=".5" transform="translate(0 1.6)"/>'); });

    // reguladores de tirantes
    (def.adjusters || []).forEach(function (p) {
      s.push('<rect x="' + (p[0] - 1) + '" y="' + (p[1] + 2) + '" width="18" height="9" rx="2.5" fill="#000" opacity=".2" filter="url(#rz-b2)"/>');
      s.push('<rect x="' + p[0] + '" y="' + p[1] + '" width="16" height="8" rx="2.4" fill="' + mix(hex, -0.22) + '"/><rect x="' + (p[0] + 2) + '" y="' + (p[1] + 1.5) + '" width="12" height="1.4" rx=".7" fill="#fff" opacity=".35"/>');
    });
    // lazo decorativo (detalle «mono» para yoga y pilates)
    if (def.bow && (def.bow[3] === "both" || (def.bow[3] === "back") === isBack)) {
      var bx = def.bow[0], by = def.bow[1], bk = def.bow[2] || 1, bc = mix(hex, -0.08), bd = mix(hex, -0.3), bl = mix(hex, 0.3);
      s.push('<g transform="translate(' + bx + " " + by + ") scale(" + bk + ')">');
      s.push('<path d="M-2 2 C-8 14 -10 26 -16 38 L-6 36 L-2 42 C0 28 2 16 2 2 Z" fill="' + bd + '" opacity=".9"/>');
      s.push('<path d="M2 2 C8 14 12 26 18 36 L8 35 L4 41 C2 28 0 16 -2 2 Z" fill="' + bc + '"/>');
      s.push('<g filter="url(#rz-b2)" opacity=".25"><path d="M0 2 C-14 -12 -34 -16 -34 0 C-34 14 -14 12 0 2 Z M0 2 C14 -12 34 -16 34 0 C34 14 14 12 0 2 Z" fill="#000" transform="translate(1.5 3)"/></g>');
      s.push('<path d="M0 2 C-14 -12 -34 -16 -34 0 C-34 14 -14 12 0 2 Z" fill="' + bc + '"/>');
      s.push('<path d="M0 2 C14 -12 34 -16 34 0 C34 14 14 12 0 2 Z" fill="' + bc + '"/>');
      s.push('<path d="M-4 1 C-14 -6 -24 -8 -26 -2" stroke="' + bd + '" stroke-width="2" fill="none" opacity=".45" stroke-linecap="round"/><path d="M4 1 C14 -6 24 -8 26 -2" stroke="' + bd + '" stroke-width="2" fill="none" opacity=".45" stroke-linecap="round"/>');
      s.push('<path d="M-28 -6 C-22 -10 -14 -8 -8 -3" stroke="' + bl + '" stroke-width="2.2" fill="none" opacity=".6" stroke-linecap="round"/><path d="M28 -6 C22 -10 14 -8 8 -3" stroke="' + bl + '" stroke-width="2.2" fill="none" opacity=".6" stroke-linecap="round"/>');
      s.push('<rect x="-6" y="-4" width="12" height="12" rx="4" fill="' + bd + '"/><rect x="-5" y="-3" width="10" height="4" rx="2" fill="' + bl + '" opacity=".5"/>');
      s.push("</g>");
    }
    // cordón
    if (def.drawstring && !isBack) {
      var c = L > 0.6 ? mix(hex, -0.3) : mix(hex, 0.5);
      ["M194 82 C188 108 186 128 182 146", "M206 82 C212 108 214 128 218 146"].forEach(function (d) {
        s.push('<path d="' + d + '" stroke="#000" stroke-width="4" opacity=".2" fill="none" stroke-linecap="round" transform="translate(1.5 3)" filter="url(#rz-b2)"/>');
        s.push('<path d="' + d + '" stroke="' + c + '" stroke-width="3.4" fill="none" stroke-linecap="round"/>');
        s.push('<path d="' + d + '" stroke="#fff" stroke-width="1" opacity=".35" fill="none" stroke-linecap="round" transform="translate(-.8 0)"/>');
      });
      s.push('<rect x="179" y="144" width="7" height="10" rx="2" fill="' + mix(c, -0.25) + '"/><rect x="214" y="144" width="7" height="10" rx="2" fill="' + mix(c, -0.25) + '"/>');
      s.push('<circle cx="194" cy="79" r="3.4" fill="' + mix(hex, -0.45) + '"/><circle cx="206" cy="79" r="3.4" fill="' + mix(hex, -0.45) + '"/>');
    }
    // logotipo estampado
    if (def.mark && !isBack) {
      var k = def.markSize || 0.75;
      var mc = L > 0.62 ? mix(hex, -0.42) : mix(hex, 0.5);
      // logotipo Raíz estampado (unos 34 x 14 unidades a escala 1)
      s.push('<g transform="translate(' + def.mark[0] + " " + def.mark[1] + ") scale(" + k + ')" opacity=".85"><path transform="translate(-17 -7) scale(' + (14 / 100) + ')" d="' + WM + '" fill="' + mc + '" fill-rule="evenodd"/></g>');
    }
    // contorno muy sutil
    shapes.forEach(function (d) { s.push('<path d="' + d + '" fill="none" stroke="' + dark + '" stroke-width="1" stroke-linejoin="round" opacity=".28"/>'); });
    s.push("</g></svg>");
    return s.join("");
  }

  /* Detalle macro del tejido: canalé, costura flatlock y etiqueta tejida */
  function renderDetail(id, def, color, cls, label, seamC) {
    var hex = color.hex, dark = mix(hex, -0.5), light = mix(hex, 0.3);
    var s = [];
    s.push('<svg class="' + cls + '" viewBox="0 0 400 500" role="img" aria-label="' + label + '" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">');
    s.push("<defs>");
    s.push('<pattern id="' + id + 'rib" width="8" height="9" patternUnits="userSpaceOnUse"><rect width="8" height="9" fill="' + hex + '"/><path d="M0.5 0 L4 7 L7.5 0" fill="none" stroke="' + dark + '" stroke-opacity=".28" stroke-width="1.5"/><path d="M0.5 2 L4 9 L7.5 2" fill="none" stroke="' + light + '" stroke-opacity=".45" stroke-width="1.1"/></pattern>');
    s.push('<radialGradient id="' + id + 'lt" cx=".3" cy=".22" r=".95"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></radialGradient>');
    s.push("</defs>");
    s.push('<rect width="400" height="500" fill="url(#' + id + 'rib)"/>');
    s.push('<rect width="400" height="500" filter="url(#rz-mottle)" opacity=".7"/>');
    // ondulación suave del tejido
    s.push('<path d="M-40 120 C80 90 200 160 440 110" stroke="' + light + '" stroke-width="40" opacity=".22" fill="none" filter="url(#rz-b16)"/>');
    s.push('<path d="M-40 250 C100 220 260 290 440 240" stroke="' + dark + '" stroke-width="30" opacity=".18" fill="none" filter="url(#rz-b16)"/>');
    // dobladillo
    s.push('<path d="M-20 338 C90 308 220 368 420 308 L420 520 L-20 520 Z" fill="#000" opacity=".22" filter="url(#rz-b8)"/>');
    s.push('<path d="M-20 346 C90 316 220 376 420 316 L420 520 L-20 520 Z" fill="url(#' + id + 'rib)"/>');
    s.push('<path d="M-20 346 C90 316 220 376 420 316" fill="none" stroke="' + light + '" stroke-opacity=".6" stroke-width="3" filter="url(#rz-b2)"/>');
    s.push('<path d="M-20 392 C90 362 220 422 420 362" fill="none" stroke="' + seamC + '" stroke-width="1.6" stroke-dasharray="4 3"/><path d="M-20 400 C90 370 220 430 420 370" fill="none" stroke="' + seamC + '" stroke-width="1.6" stroke-dasharray="4 3"/>');
    // costura plana (flatlock)
    var zig = [];
    for (var x = -10; x <= 410; x += 9) zig.push((zig.length ? "L" : "M") + x + " " + ((x + 10) / 9 % 2 === 0 ? 178 : 194));
    s.push('<path d="M-10 186 C120 182 280 182 410 186" stroke="#000" stroke-width="16" opacity=".1" fill="none" filter="url(#rz-b4)"/>');
    s.push('<path d="' + zig.join(" ") + '" stroke="' + seamC + '" stroke-width="1.3" fill="none" opacity=".9"/>');
    s.push('<path d="M-10 174 C120 170 280 170 410 174" stroke="' + seamC + '" stroke-width="1.6" fill="none" stroke-dasharray="4 3"/>');
    s.push('<path d="M-10 198 C120 194 280 194 410 198" stroke="' + seamC + '" stroke-width="1.6" fill="none" stroke-dasharray="4 3"/>');
    // etiqueta tejida
    s.push('<g transform="translate(232 62) rotate(4)"><rect x="2" y="6" width="120" height="58" rx="3" fill="#000" opacity=".3" filter="url(#rz-b8)"/><rect x="0" y="0" width="118" height="56" rx="3" fill="#f3eee4"/><rect x="0" y="0" width="118" height="56" rx="3" fill="url(#' + id + 'lt)" opacity=".6"/><rect x="5" y="5" width="108" height="46" rx="2" fill="none" stroke="#4e6b47" stroke-opacity=".35" stroke-dasharray="2 2"/>');
    s.push('<path transform="translate(' + (59 - 0.12 * WM_W) + ' 16) scale(.24)" d="' + WM + '" fill="#2f4a31" fill-rule="evenodd"/></g>');
    s.push('<rect width="400" height="500" fill="url(#' + id + 'lt)"/>');
    s.push('<rect width="400" height="500" filter="url(#rz-grain)" opacity=".25"/>');
    s.push("</svg>");
    return s.join("");
  }

  window.RAIZ_GARMENTS = { render: render, types: G, mix: mix };
})();
