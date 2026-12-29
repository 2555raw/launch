/* ==========================================================================
   RAÍZ — Núcleo de la tienda
   Header, footer, carrito, favoritos, búsqueda, consentimiento, UI común.
   ========================================================================== */
(function () {
  "use strict";

  var D = window.RAIZ_DATA;
  var GR = window.RAIZ_GARMENTS;
  var CFG = D.CONFIG;

  /* ------------------------------------------------------------------ util */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var fmtMoney = new Intl.NumberFormat(CFG.locale, { style: "currency", currency: CFG.currency });
  function money(n) { return fmtMoney.format(n); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function store(key, val) {
    try {
      if (val === undefined) return JSON.parse(localStorage.getItem(key) || "null");
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { return null; }
  }
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var page = document.body.getAttribute("data-page") || "";

  function product(id) { return D.PRODUCTS.find(function (p) { return p.id === id; }); }
  function color(id) { return D.COLORS[id] || D.COLORS.crudo; }
  function category(id) { return D.CATEGORIES.find(function (c) { return c.id === id; }); }
  /* Si el producto tiene fotos reales (data.js → photos: { color: { front, back, detail } })
     se usan; si no, se dibuja la ilustración SVG. */
  function garment(p, colorId, view, cls) {
    var ph = p.photos && (p.photos[colorId] || p.photos["*"]);
    if (ph && ph[view || "front"]) {
      return '<img class="garment' + (cls ? " " + cls : "") + '" src="' + esc(ph[view || "front"]) + '" alt="' + esc(p.name + ", " + color(colorId).name) + '" loading="lazy" decoding="async">';
    }
    return GR.render(p.garment, color(colorId), { view: view, cls: cls });
  }
  function productUrl(p, colorId) { return "producto.html?id=" + encodeURIComponent(p.id) + (colorId ? "&color=" + encodeURIComponent(colorId) : ""); }
  function stockOf(p, size) { return p.stock && p.stock[size] != null ? p.stock[size] : 10; }

  /* ----------------------------------------------------------------- iconos */
  var I = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4.5 4.5" stroke-linecap="round"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.2c1.4-3.6 4.3-5.4 7.5-5.4s6.1 1.8 7.5 5.4" stroke-linecap="round"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" stroke-linejoin="round"/></svg>',
    bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8Z" stroke-linejoin="round"/><path d="M9 10V7a3 3 0 0 1 6 0v3" stroke-linecap="round"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 8h16M4 16h16" stroke-linecap="round"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke-linecap="round"/></svg>',
    arrow: '<svg class="arrow" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    arrowUR: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chevL: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m15 5-7 7 7 7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chevR: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m9 5 7 7-7 7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke-linecap="round"/></svg>',
    minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 12h14" stroke-linecap="round"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 12.5 4.2 4.2L19 7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    filter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke-linecap="round"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
    leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 3c5 3 5.5 9.5 0 13-5.5-3.5-5-10 0-13Z" stroke-linejoin="round"/><path d="M12 6v14m0-3c-1.6 1-2.6 2-3 3.5M12 17c1.6 1 2.6 2 3 3.5" stroke-linecap="round"/></svg>',
    seam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 9c6-2 12-2 18 0M3 15c6-2 12-2 18 0" stroke-dasharray="2 2.4" stroke-linecap="round"/><path d="m5 10 2 4m3-4.6 2 4.6m3-4.6 2 4.6" stroke-linecap="round"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m3.5 7.5 8.5-4 8.5 4v9l-8.5 4-8.5-4v-9Z" stroke-linejoin="round"/><path d="m3.5 7.5 8.5 4 8.5-4M12 11.5v9" stroke-linejoin="round"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
    truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 6.5h11v9H3zM14 9.5h4l3 3v3h-7" stroke-linejoin="round"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/></svg>',
    return: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M9 14 4 9l5-5" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 9h10a6 6 0 0 1 0 12h-3" stroke-linecap="round"/></svg>',
    ruler: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m3 16 13-13 5 5L8 21Z" stroke-linejoin="round"/><path d="m7 12 2 2m1-5 2 2m1-5 2 2" stroke-linecap="round"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" stroke-linecap="round"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".9" fill="currentColor"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M14 3.5v11.2a3.8 3.8 0 1 1-3.8-3.8M14 3.5c.5 2.6 2.4 4.4 5 4.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m4 7 8 6 8-6" stroke-linejoin="round"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.4"/></svg>'
  };

  /* Logotipo: hoja que nace de una raíz */
  /* Logotipo Raíz (wordmark). Se pinta con currentColor. */
  var WORDMARK_D = "M113 99.6C113.6 99.4 114.3 99.2 114.7 99.2C115.1 99.1 115.6 98.9 115.9 98.8C116.2 98.6 116.7 98.5 117 98.4C117.5 98.3 118.6 97.8 119.5 97.3C119.7 97.2 120.1 97 120.4 96.9C121.2 96.5 124 94.4 125.2 93.3C126.7 91.9 127 91.7 127.2 92.1C127.3 92.3 127.4 93.6 127.4 95.2C127.4 97.8 127.4 98 127.6 98.2C128.1 98.4 147.1 98.4 147.4 98.1C147.5 98 147.6 91.1 147.6 68.2C147.6 38.9 147.6 38.5 147.3 38.3C147.1 38.2 143.7 38.1 137.4 38.1C128.9 38.1 127.7 38.2 127.4 38.4C127.1 38.6 127 38.7 127 40.8C127 42.5 127 42.9 126.8 43.1C126.6 43.4 126.5 43.4 126.1 43.1C125.9 43 125.6 42.7 125.3 42.5C124.9 42.2 123.1 40.9 122.2 40.3C121.6 39.9 120.7 39.4 118.5 38.4C118.1 38.3 117.7 38.1 117.6 38.1C117.4 38.1 117 38 116.7 37.8C116.4 37.7 115.7 37.4 115.1 37.4C114.6 37.3 113.8 37.1 113.3 36.9C112.6 36.7 111.8 36.7 107.4 36.7C102.6 36.7 102.2 36.7 101 37C100.4 37.2 99.5 37.4 99.1 37.5C98.5 37.6 97.7 37.9 95.3 38.8C92.1 40 88 43.1 85.2 46.5C83.4 48.6 83.2 49 82.1 50.7C76.5 59.9 75.8 72.9 80.5 83C82.2 86.8 85.3 90.8 88.4 93.4C90.4 95.1 92.6 96.5 94.4 97.3C96.8 98.4 97.9 98.8 99.9 99.3C100.6 99.4 101.3 99.6 101.4 99.7C101.8 99.9 104.4 100 108.1 100C111.5 99.9 112.1 99.9 113 99.6ZM21.6 98.1C21.7 98 21.8 93.7 21.8 79.7C21.8 60 21.8 60.6 22.5 61C22.7 61.1 23.2 61.6 23.6 62.1C25.4 64.5 26 65.2 27.6 67.4C28.6 68.6 29.8 70.1 30.2 70.7C30.6 71.2 31.3 72.2 31.8 72.7C32.2 73.3 32.9 74.2 33.3 74.7C33.7 75.3 34.5 76.3 35.1 77C37.1 79.7 39.1 82.2 40.1 83.6C40.7 84.4 41.9 85.9 42.8 87C43.6 88.1 44.7 89.5 45.1 90.1C45.6 90.7 46.5 91.9 47.2 92.8C47.9 93.7 49 95 49.5 95.8C50.1 96.6 50.8 97.5 51.1 97.8L51.7 98.3L65.1 98.3C77 98.3 78.6 98.3 78.7 98.1C78.9 97.9 78.9 97.8 78.6 97.5C78.5 97.3 76.6 95.1 74.5 92.6C72.5 90.1 70.4 87.6 69.9 87C69 85.9 68.5 85.1 66.1 82.3C65.3 81.4 62.8 78.3 60.4 75.5C51.9 65.3 47.6 60.1 47.1 59.5C46.9 59.2 46.6 58.8 46.6 58.7C46.6 58.3 47.3 57.8 48.2 57.6C49.2 57.2 52.3 55.7 53.6 54.8C61.8 49.3 65.9 41.1 65.9 30.3C65.9 19.5 62.1 11.9 54 6.6C52.3 5.5 48.4 3.7 47 3.4C46.7 3.3 46.1 3.1 45.7 2.9C45.3 2.8 44.6 2.6 44.1 2.6C43.6 2.5 42.7 2.3 42.1 2.2C40.2 1.7 37.4 1.6 18.6 1.6C0.8 1.6 0.4 1.6 0.2 1.9C0 2.2 0 9 0 50.1C0 87.1 0 98 0.2 98.1C0.4 98.4 21.3 98.4 21.6 98.1ZM179.9 98.1C180.1 97.9 180.1 95 180.1 68.2L180.1 38.6L179.8 38.4C179.5 38.2 178.3 38.1 169.9 38.1C161.5 38.1 160.3 38.2 160 38.4L159.6 38.6L159.6 68.2C159.6 95 159.6 97.9 159.9 98.1C160.1 98.3 161.2 98.3 169.9 98.3C178.6 98.3 179.7 98.3 179.9 98.1ZM247.6 98.1C247.7 97.9 247.8 95.9 247.8 90.4C247.8 83.9 247.7 83 247.5 82.8C247.3 82.5 245.9 82.5 234.2 82.4C222.3 82.4 221.1 82.3 221 82.1C220.9 81.9 224.6 76.2 234.6 61.3C235.5 60 238.9 54.9 242.2 50C245.4 45.1 248.5 40.6 249 40C249.4 39.3 249.8 38.7 249.8 38.6C249.8 38.5 249.6 38.4 249.5 38.3C249.3 38.2 239.9 38.1 220.2 38.1C192.9 38.1 191.3 38.1 191 38.4L190.6 38.7L190.7 46.1C190.7 52 190.8 53.6 190.9 53.8C191.1 53.9 193.5 54 202.9 54C213.9 54.1 214.6 54.1 214.8 54.4C214.9 54.6 214.9 54.8 214.6 55.2C214.4 55.7 205.9 68.3 201.3 75.2C197.9 80.2 186.6 97.1 186.3 97.5C186.2 97.7 186.2 97.9 186.2 98.1C186.3 98.3 188.6 98.3 216.9 98.3C243 98.3 247.4 98.3 247.6 98.1ZM111 82.3C108.9 82.1 106.6 81.2 104.8 79.9C102.1 77.9 100.2 74.9 99.6 71.6C99.3 69.8 99.3 66.6 99.6 65C100.3 61.7 102.1 58.9 104.7 57C106.1 55.9 106.9 55.5 108.7 54.8L110 54.3L113.4 54.3C116.8 54.3 116.8 54.3 117.9 54.7C119.6 55.3 120.8 56 122 56.9C124.6 58.8 126.1 61 127 64.3C127.4 65.5 127.4 65.9 127.4 68.3C127.4 70.7 127.4 71.1 127 72.5C125.8 76.8 122.8 80.1 118.4 81.7C117.7 82 116.8 82.2 115.5 82.3C113.5 82.4 113.1 82.4 111 82.3ZM22.3 44.3C22.1 44.2 21.9 44 21.8 43.8C21.8 43.6 21.8 38.1 21.8 31.4C21.8 19.6 21.8 19.4 22.2 19.2C22.4 19 23 19 25.8 19C31.4 19.1 34.4 19.7 37.2 21C39.6 22.2 41.1 24.1 42.3 27.3C42.7 28.3 42.7 28.6 42.7 31.7C42.7 34.9 42.7 35.2 42.3 36.2C41.3 39.2 39.7 41.3 37.7 42.3C36.1 43.1 35.1 43.5 34.3 43.6C33.9 43.7 33.3 43.8 33 43.9C32.7 44.1 31.7 44.2 30.6 44.3C28.3 44.5 22.7 44.5 22.3 44.3ZM171.3 28.3C175.3 26.1 176.6 25.3 177.4 24.8C177.8 24.5 178.7 24 179.4 23.6C180.1 23.3 180.9 22.8 181.3 22.6C181.9 22.2 183.9 21 187.2 19.1C187.9 18.8 188.5 18.4 188.7 18.3C188.8 18.2 189.4 17.8 190 17.5C190.7 17.1 191.8 16.5 192.6 16C193.3 15.6 194.6 14.8 195.3 14.4C196.9 13.6 197.3 13.1 197 12.7C196.6 12.2 195.4 10.7 194.4 9.3C193.8 8.6 192.8 7.4 192.1 6.5C191.4 5.6 190.4 4.3 189.8 3.6C189.2 2.8 188.4 1.8 188.1 1.3C187.2 0.3 186.8 0 186.3 0.4C185.9 0.6 184.9 1.5 180.9 4.9C179.7 6 178.1 7.4 177.4 8C176.6 8.7 174.7 10.3 173.2 11.7C171.6 13.1 169 15.3 167.5 16.6C163.7 19.9 163.5 20.1 163.5 20.5C163.5 20.8 164 21.7 164.9 22.9C165.7 23.9 166.9 25.5 167.5 26.4C169 28.5 169.5 29 169.8 29C170 29 170.7 28.7 171.3 28.3Z";
  var LOGO = '<svg class="brand__logo" viewBox="0 0 249.8 100" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="' + WORDMARK_D + '"/></svg>';
  var LOGO_STACK = '<svg viewBox="0 0 249.8 100" fill="currentColor" fill-rule="evenodd" role="img" aria-label="Raíz"><path d="' + WORDMARK_D + '"/></svg>';

  /* ------------------------------------------------------------- carrito */
  var CART_KEY = "raiz_cart_v1";
  var FAV_KEY = "raiz_favs_v1";

  var Cart = {
    items: function () {
      var list = store(CART_KEY) || [];
      return list.filter(function (it) { return product(it.id); });
    },
    save: function (list) { store(CART_KEY, list); emit("raiz:cart"); },
    key: function (id, c, s) { return id + "|" + c + "|" + s; },
    count: function () { return Cart.items().reduce(function (a, it) { return a + it.qty; }, 0); },
    add: function (id, c, s, qty) {
      var p = product(id); if (!p) return false;
      var max = Math.min(10, stockOf(p, s));
      if (max <= 0) return false;
      var list = Cart.items(), k = Cart.key(id, c, s);
      var ex = list.find(function (it) { return it.key === k; });
      if (ex) ex.qty = Math.min(max, ex.qty + (qty || 1));
      else list.push({ key: k, id: id, color: c, size: s, qty: Math.min(max, qty || 1), added: Date.now() });
      Cart.save(list);
      if (typeof Track !== "undefined") Track.event("add_to_cart", { currency: "EUR", value: p.price * (qty || 1), items: [Track.item(p, { item_variant: c + " / " + s, quantity: qty || 1 })] });
      return true;
    },
    setQty: function (k, qty) {
      var list = Cart.items(), it = list.find(function (x) { return x.key === k; });
      if (!it) return;
      var max = Math.min(10, stockOf(product(it.id), it.size));
      it.qty = Math.max(1, Math.min(max, qty));
      Cart.save(list);
    },
    change: function (k, changes) {
      var list = Cart.items(), it = list.find(function (x) { return x.key === k; });
      if (!it) return;
      var c = changes.color || it.color, s = changes.size || it.size;
      var nk = Cart.key(it.id, c, s);
      var max = Math.min(10, stockOf(product(it.id), s));
      if (nk !== k) {
        var other = list.find(function (x) { return x.key === nk; });
        if (other) { other.qty = Math.min(max, other.qty + it.qty); list.splice(list.indexOf(it), 1); }
        else { it.color = c; it.size = s; it.key = nk; it.qty = Math.min(it.qty, Math.max(1, max)); }
      }
      Cart.save(list);
    },
    remove: function (k) { Cart.save(Cart.items().filter(function (x) { return x.key !== k; })); },
    clear: function () { Cart.save([]); },
    totals: function (method) {
      var items = Cart.items();
      var subtotal = items.reduce(function (a, it) { return a + product(it.id).price * it.qty; }, 0);
      var sh = CFG.shipping, shipping = 0;
      if (items.length) {
        if (method === "express") shipping = sh.express;
        else shipping = subtotal >= sh.freeFrom ? 0 : sh.standard;
      }
      return { subtotal: subtotal, shipping: shipping, total: subtotal + shipping, count: items.reduce(function (a, it) { return a + it.qty; }, 0), freeLeft: Math.max(0, sh.freeFrom - subtotal) };
    }
  };

  var Favs = {
    list: function () { return (store(FAV_KEY) || []).filter(function (id) { return product(id); }); },
    has: function (id) { return Favs.list().indexOf(id) > -1; },
    toggle: function (id) {
      var l = Favs.list(), i = l.indexOf(id), on;
      if (i > -1) { l.splice(i, 1); on = false; } else { l.push(id); on = true; }
      store(FAV_KEY, l); emit("raiz:favs");
      return on;
    }
  };

  function emit(name, detail) { document.dispatchEvent(new CustomEvent(name, { detail: detail })); }

  /* --------------------------------------------------------------- header */
  function navLink(href, label, key) {
    var cur = (page === key) ? ' aria-current="page"' : "";
    return '<a href="' + href + '"' + cur + '>' + label + "</a>";
  }

  function renderHeader() {
    var slot = $("#site-header"); if (!slot) return;
    var cats = D.CATEGORIES.map(function (c) { return '<li><a href="tienda.html?categoria=' + c.id + '">' + esc(c.name) + "</a></li>"; }).join("");

    slot.outerHTML =
      '<div class="ubar" role="navigation" aria-label="Enlaces de ayuda"><div class="wrap ubar__inner">' +
        '<span class="ubar__left">Colección 01 · Valencia</span>' +
        '<span class="ubar__right"><a href="faq.html">Ayuda</a><span aria-hidden="true">|</span><a href="contacto.html">Contacto</a><span aria-hidden="true">|</span><a href="cuenta.html">Iniciar sesión</a><span aria-hidden="true">|</span>' + langSwitch("lang-switch lang-switch--ubar") + "</span>" +
      "</div></div>" +
      '<header class="site-header" id="header">' +
        '<div class="wrap header-inner">' +
          '<a class="brand" href="index.html" aria-label="Raíz, inicio">' + LOGO + "</a>" +
          '<nav class="main-nav" aria-label="Principal">' +
            '<div class="nav-item">' + navLink("tienda.html?novedades=1", "Novedades", "novedades") + "</div>" +
            '<div class="nav-item">' + navLink("tienda.html", "Tienda", "tienda") +
              '<div class="mega"><div class="wrap mega__inner">' +
                '<div class="mega__col"><h3>Categorías</h3><ul>' + cats + '<li><a href="tienda.html">Ver todo</a></li></ul></div>' +
                '<div class="mega__col"><h3>Colección 01</h3><ul><li><a href="tienda.html">Toda la colección</a></li><li><a href="index.html#coleccion">El lanzamiento</a></li><li><a href="faq.html#faq-productos">Materiales</a></li><li><a href="envios.html#packaging">Packaging</a></li></ul></div>' +
                '<div class="mega__col"><h3>Descubre</h3><ul><li><a href="tienda.html?novedades=1">Novedades</a></li><li><a href="tienda.html?masvendidos=1">Más vendidos</a></li><li><a href="favoritos.html">Tus favoritos</a></li><li><a href="guia-tallas.html">Guía de tallas</a></li></ul></div>' +
                '<a class="mega__feature" href="tienda.html"><img src="assets/img/olive-800.webp" alt="Leggings en tono salvia de la Colección 01" loading="lazy" width="800" height="533"><span>Colección 01: ver todo</span></a>' +
              "</div></div>" +
            "</div>" +
            '<div class="nav-item">' + navLink("index.html#coleccion", "Colección 01", "colecciones") + "</div>" +
            '<div class="nav-item">' + navLink("nosotros.html", "Filosofía", "nosotros") + "</div>" +
            '<div class="nav-item">' + navLink("faq.html", "Ayuda", "faq") + "</div>" +
          "</nav>" +
          '<div class="header-actions">' +
            '<button class="search-pill" type="button" data-open-search aria-label="Buscar">' + I.search + "<span>Buscar</span></button>" +
            '<a class="icon-btn hide-tablet" href="favoritos.html" aria-label="Favoritos">' + I.heart + '<span class="badge-count" data-fav-count></span></a>' +
            '<button class="icon-btn" type="button" aria-label="Carrito" data-open-cart>' + I.bag + '<span class="badge-count" data-cart-count></span></button>' +
            '<button class="icon-btn menu-toggle" type="button" aria-label="Abrir menú" aria-expanded="false" aria-controls="mobile-menu" data-open-menu>' + I.menu + "</button>" +
          "</div>" +
        "</div>" +
      "</header>" +
      '<div class="announce" role="region" aria-label="Avisos"><div class="announce__track">' +
        '<p class="announce__item is-active">Envío gratis desde ' + money(CFG.shipping.freeFrom) + ' <span class="tbd">Provisional</span></p>' +
        '<p class="announce__item">Colección 01 · Prendas deportivas de fibras naturales</p>' +
        '<p class="announce__item">Diseñadas para pilates, yoga, barre y fuerza</p>' +
      "</div></div>" +
      renderMobileMenu(cats) + renderSearch() + renderDrawer() +
      '<div class="scrim" data-scrim></div><div class="toast-region" aria-live="polite" aria-atomic="false"></div>';
  }

  /* Selector de idioma: muestra el idioma activo y cambia al otro. */
  function langSwitch(cls) {
    var en = window.RAIZ_LANG === "en";
    return '<button class="' + cls + '" type="button" data-lang-switch data-i18n-skip lang="' + (en ? "es" : "en") + '" aria-label="' + (en ? "Ver la web en español" : "View the site in English") + '">' +
      '<span' + (en ? "" : ' class="is-on"') + '>ES</span><span aria-hidden="true">/</span><span' + (en ? ' class="is-on"' : "") + ">EN</span></button>";
  }
  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-lang-switch]") || !window.RAIZ_I18N) return;
    window.RAIZ_I18N.set(window.RAIZ_LANG === "en" ? "es" : "en");
  });

  function renderMobileMenu(cats) {
    return '<div class="mobile-menu" id="mobile-menu" role="dialog" aria-modal="true" aria-label="Menú">' +
      '<div class="mobile-menu__top"><a class="brand" href="index.html">' + LOGO + '</a><button class="icon-btn" type="button" aria-label="Cerrar menú" data-close-menu>' + I.close + "</button></div>" +
      '<div class="mobile-menu__body"><ul class="mobile-menu__list stagger">' +
        '<li><a href="tienda.html?novedades=1">Novedades ' + I.chevR.replace("<svg", '<svg width="18" height="18"') + "</a></li>" +
        '<li><a href="tienda.html">Tienda ' + I.chevR.replace("<svg", '<svg width="18" height="18"') + '</a><ul class="mobile-menu__sub">' + cats + "</ul></li>" +
        '<li><a href="index.html#coleccion">Colección 01 ' + I.chevR.replace("<svg", '<svg width="18" height="18"') + "</a></li>" +
        '<li><a href="nosotros.html">Filosofía ' + I.chevR.replace("<svg", '<svg width="18" height="18"') + "</a></li>" +
        '<li><a href="faq.html">Ayuda ' + I.chevR.replace("<svg", '<svg width="18" height="18"') + "</a></li>" +
        '<li><a href="contacto.html">Contacto ' + I.chevR.replace("<svg", '<svg width="18" height="18"') + "</a></li>" +
      "</ul></div>" +
      '<div class="mobile-menu__foot">' +
        langSwitch("lang-switch lang-switch--menu") +
        '<a href="cuenta.html">' + I.user + " Mi cuenta</a>" +
        '<a href="favoritos.html">' + I.heart + " Favoritos</a>" +
        '<a href="carrito.html">' + I.bag + " Carrito</a>" +
      "</div></div>";
  }

  function renderSearch() {
    return '<div class="search-panel" id="search-panel" role="dialog" aria-modal="true" aria-label="Buscar productos">' +
      '<div class="container"><div class="search-panel__bar">' +
        '<a class="brand" href="index.html">' + LOGO + "</a>" +
        '<div class="search-field">' + I.search + '<input type="search" id="search-input" placeholder="Buscar leggings, tops, yoga…" autocomplete="off" aria-label="Buscar"></div>' +
        '<button class="icon-btn" type="button" aria-label="Cerrar búsqueda" data-close-search>' + I.close + "</button>" +
      "</div>" +
      '<div class="search-panel__body"><div><h3>Búsquedas populares</h3><ul class="search-suggest">' +
        ["Leggings", "Top", "Mono", "Pilates", "Yoga", "Verde hoja"].map(function (t) { return '<li><button type="button" data-suggest="' + t + '">' + t + "</button></li>"; }).join("") +
      '</ul></div><div><h3 id="search-heading">Novedades</h3><div class="search-results" id="search-results" aria-live="polite"></div></div></div>' +
      "</div></div>";
  }

  function renderDrawer() {
    return '<aside class="drawer" id="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">' +
      '<div class="drawer__head"><h2 id="drawer-title">Tu carrito <span class="muted" data-cart-count-text></span></h2><button class="icon-btn" type="button" aria-label="Cerrar carrito" data-close-cart>' + I.close + "</button></div>" +
      '<div class="drawer__body" id="drawer-body"></div>' +
      '<div class="drawer__foot" id="drawer-foot"></div>' +
    "</aside>";
  }

  /* --------------------------------------------------------------- footer */
  function renderFooter() {
    var slot = $("#site-footer"); if (!slot) return;
    var c = CFG.company;
    var social = function (url, label, icon) {
      return url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener" aria-label="' + label + '">' + icon + "</a>"
        : '<a href="contacto.html#pendientes" aria-label="' + label + ' (enlace pendiente)" title="Enlace pendiente">' + icon + "</a>";
    };
    var V = [
      ['<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M16 4c7 4.5 7.6 13.5 0 18.5C8.4 17.5 9 8.5 16 4Z" stroke-linejoin="round"/><path d="M16 9v20m0-5c-2.6 1.4-4.4 3.2-5.2 5.5M16 24c2.6 1.4 4.4 3.2 5.2 5.5" stroke-linecap="round"/></svg>', "Solo fibras naturales en lo que toca tu piel.", "Ver composición", "tienda.html"],
      ['<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M6 26 26 6M21 6h5v5" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 18c3 0 6 3 6 6" stroke-linecap="round" stroke-dasharray="2 3"/></svg>', "Costuras planas que evitan los roces.", "Guía de tallas", "guia-tallas.html"],
      ['<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M7 11h18l-1.6 15H8.6L7 11Z" stroke-linejoin="round"/><path d="M12 11V9a4 4 0 0 1 8 0v2" stroke-linecap="round"/></svg>', "Packaging de bioplástico vegetal y papel reciclado.", "Envíos", "envios.html"],
      ['<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M16 28s9-8.2 9-15a9 9 0 0 0-18 0c0 6.8 9 15 9 15Z" stroke-linejoin="round"/><circle cx="16" cy="13" r="3.2"/></svg>', "Diseñado por dos socias en " + esc(c.city) + ".", "Nuestra historia", "nosotros.html"],
      ['<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 16s5-8 13-8 13 8 13 8-5 8-13 8S3 16 3 16Z" stroke-linejoin="round"/><circle cx="16" cy="16" r="4"/></svg>', "Transparencia sobre lo que llevas puesto.", "Preguntas frecuentes", "faq.html"]
    ];
    var li = function (href, label) { return '<li><a href="' + href + '">' + label + "</a></li>"; };
    slot.outerHTML =
      '<footer class="fx">' +
        '<nav class="wrap fx-top" aria-label="Explora Raíz">' +
          '<div><h2>Prendas</h2><ul>' + D.CATEGORIES.map(function (x) { return li("tienda.html?categoria=" + x.id, esc(x.name)); }).join("") + li("tienda.html", "Ver todo") + "</ul></div>" +
          '<div><h2>Colección 01</h2><ul>' + li("tienda.html", "Toda la colección") + li("index.html#coleccion", "El lanzamiento") + li("faq.html#faq-productos", "Materiales") + li("envios.html#packaging", "Packaging") + "</ul></div>" +
          '<div><h2>Descubre</h2><ul>' + li("tienda.html?novedades=1", "Novedades") + li("tienda.html?masvendidos=1", "Más vendidos") + li("guia-tallas.html", "Guía de tallas") + li("favoritos.html", "Tus favoritos") + "</ul></div>" +
          '<div><h2>Por qué Raíz</h2><ul>' + V.map(function (v) { return '<li><a href="' + v[3] + '">' + v[1] + "</a></li>"; }).join("") + "</ul></div>" +
        "</nav>" +
        '<div class="wrap fx-main">' +
          '<div class="fx-col"><h2>Ayuda</h2><ul>' + li("contacto.html", "Atención al cliente") + li("envios.html", "Envío") + li("envios.html#devoluciones", "Devoluciones") + li("faq.html", "Preguntas frecuentes") + li("guia-tallas.html", "Guía de tallas") + li("contacto.html#contact-form", "Formulario de contacto") +
            '<li><button type="button" data-open-assistant>Asistente</button></li></ul></div>' +
          '<div class="fx-col"><h2>Raíz</h2><ul>' + li("nosotros.html", "Sobre nosotras") + li("nosotros.html", "Nuestra historia") + li("cuenta.html", "Iniciar sesión") + li("contacto.html", "Contacto") +
            '<li class="fx-social">' + social(c.instagram, "Instagram", I.instagram) + social(c.tiktok, "TikTok", I.tiktok) + "</li></ul></div>" +
          '<div class="fx-col fx-news"><h2>Suscripción a la newsletter</h2>' +
            "<p>Suscríbete para enterarte de lanzamientos, nuevos colores e ideas para moverte.</p>" +
            '<form class="f-nl" data-newsletter novalidate>' +
              '<label class="sr-only" for="fx-email">Correo electrónico *</label><span class="nl-form__row"><input id="fx-email" type="email" name="email" autocomplete="email" placeholder="Tu email" required><button class="pbtn pbtn--dark pbtn--sm" type="submit">Suscribirme</button></span>' +
              '<label class="checkbox-line"><input type="checkbox" name="ok" required> <span>Acepto recibir comunicaciones de Raíz y la <a href="privacidad.html">Política de privacidad</a>. Puedo darme de baja cuando quiera.</span></label>' +
              '<p class="form-status" role="status" aria-live="polite"></p>' +
            "</form></div>" +
          '<div class="fx-loc"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z"/></svg>' + esc(c.city) + ", España" + langSwitch("lang-switch lang-switch--foot") + "</div>" +
        "</div>" +
        '<div class="wrap fx-bottom"><p>© ' + new Date().getFullYear() + " Raíz · " + esc(c.legalForm) + "</p>" +
          '<ul class="fx-legal"><li><a href="terminos.html">Términos y condiciones</a></li><li><a href="privacidad.html">Política de privacidad</a></li><li><a href="cookies.html">Política de cookies</a></li><li><button type="button" data-open-consent>Configuración de cookies</button></li></ul>' +
          '<div class="footer-pay" aria-label="Métodos de pago previstos"><span class="pay-chip">VISA</span><span class="pay-chip">MC</span><span class="pay-chip">PayPal</span><span class="pay-chip"> Pay</span></div>' +
        "</div>" +
      "</footer>";
  }

  /* ---------------------------------------------------------- comportamiento */
  var lastFocus = null;
  var openLayer = null;

  function lock(on) { document.body.classList.toggle("is-locked", on); }
  function scrim(on) { var s = $("[data-scrim]"); if (s) s.classList.toggle("is-visible", on); }

  function openPanel(el, opts) {
    closePanel();
    lastFocus = document.activeElement;
    openLayer = el;
    el.classList.add("is-open");
    if (!(opts && opts.noScrim)) scrim(true);
    lock(true);
    setTimeout(function () {
      var f = el.querySelector((opts && opts.focus) || "input, button, a");
      if (f) f.focus({ preventScroll: true });
    }, 60);
  }
  function closePanel() {
    if (!openLayer) return;
    openLayer.classList.remove("is-open");
    if (openLayer.id === "mobile-menu") { var t = $("[data-open-menu]"); if (t) t.setAttribute("aria-expanded", "false"); }
    openLayer = null;
    scrim(false); lock(false);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  function trapFocus(e) {
    if (!openLayer || e.key !== "Tab") return;
    var f = $$('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])', openLayer).filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function bindHeader() {
    var header = $("#header"); if (!header) return;
    var lastY = window.scrollY, ticking = false;
    function onScroll() {
      var y = window.scrollY;
      header.classList.toggle("is-scrolled", y > 10);
      if (y > 320 && y > lastY + 4 && !openLayer) header.classList.add("is-hidden");
      else if (y < lastY - 4 || y < 320) header.classList.remove("is-hidden");
      lastY = y; ticking = false;
    }
    window.addEventListener("scroll", function () { if (!ticking) { requestAnimationFrame(onScroll); ticking = true; } }, { passive: true });
    onScroll();

    // aviso rotativo
    var items = $$(".announce__item"), ai = 0;
    if (items.length > 1 && !reduceMotion) setInterval(function () {
      items[ai].classList.remove("is-active"); ai = (ai + 1) % items.length; items[ai].classList.add("is-active");
    }, 4200);

    document.addEventListener("click", function (e) {
      var t = e.target.closest("[data-open-menu],[data-close-menu],[data-open-search],[data-close-search],[data-open-cart],[data-close-cart],[data-scrim],[data-suggest],[data-open-consent],[data-open-sizeguide]");
      if (!t) return;
      if (t.hasAttribute("data-open-menu")) { openPanel($("#mobile-menu"), { noScrim: true }); t.setAttribute("aria-expanded", "true"); }
      else if (t.hasAttribute("data-close-menu")) closePanel();
      else if (t.hasAttribute("data-open-search")) { openPanel($("#search-panel"), { focus: "#search-input" }); runSearch(""); }
      else if (t.hasAttribute("data-close-search")) closePanel();
      else if (t.hasAttribute("data-open-cart")) { e.preventDefault(); openCart(); }
      else if (t.hasAttribute("data-close-cart")) closePanel();
      else if (t.hasAttribute("data-scrim")) closePanel();
      else if (t.hasAttribute("data-suggest")) { var inp = $("#search-input"); inp.value = t.getAttribute("data-suggest"); runSearch(inp.value); inp.focus(); }
      else if (t.hasAttribute("data-open-consent")) { e.preventDefault(); Consent.openSettings(); }
      else if (t.hasAttribute("data-open-sizeguide")) { e.preventDefault(); openSizeGuide(); }
    });

    $$("#mobile-menu a").forEach(function (a) { a.addEventListener("click", function () { if (a.getAttribute("href").indexOf("#") > -1) closePanel(); }); });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { if ($(".modal.is-open")) closeModal(); else closePanel(); }
      trapFocus(e);
      if (e.key === "/" && !/input|textarea|select/i.test(document.activeElement.tagName) && !$(".gate.is-open")) { e.preventDefault(); openPanel($("#search-panel"), { focus: "#search-input" }); runSearch(""); }
    });

    var si = $("#search-input"), st;
    if (si) {
      si.addEventListener("input", function () { clearTimeout(st); st = setTimeout(function () { runSearch(si.value); }, 120); });
      si.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && si.value.trim()) { location.href = "tienda.html?q=" + encodeURIComponent(si.value.trim()); }
      });
    }
  }

  function searchProducts(q) {
    var n = norm(q).trim();
    if (!n) return D.PRODUCTS.filter(function (p) { return p.isNew; });
    var terms = n.split(/\s+/);
    return D.PRODUCTS.filter(function (p) {
      var hay = norm([p.name, category(p.category).name, p.group, p.tagline, p.practices.join(" "), p.colors.map(function (c) { return color(c).name; }).join(" "), p.material].join(" "));
      return terms.every(function (t) { return hay.indexOf(t) > -1 || (t.length > 3 && hay.indexOf(t.replace(/s$/, "")) > -1); });
    });
  }

  function runSearch(q) {
    var res = searchProducts(q), box = $("#search-results"), h = $("#search-heading");
    if (!box) return;
    h.textContent = q.trim() ? (res.length + " resultado" + (res.length === 1 ? "" : "s") + " para «" + q.trim() + "»") : "Novedades";
    box.innerHTML = res.length ? res.slice(0, 8).map(function (p) { return card(p, { compact: true }); }).join("")
      : '<p class="search-empty">No hemos encontrado productos. Prueba con «leggings», «top» o «mono».</p>';
    bindCards(box);
  }

  /* --------------------------------------------------------- tarjeta producto */
  function card(p, opts) {
    opts = opts || {};
    var c0 = opts.color && p.colors.indexOf(opts.color) > -1 ? opts.color : p.colors[0];
    var fav = Favs.has(p.id);
    var cat = category(p.category);
    var quick = opts.compact ? "" : '<div class="card__quick" aria-label="Añadir rápido: elige talla">' +
      p.sizes.map(function (s) {
        var out = stockOf(p, s) <= 0;
        return '<button type="button" data-quick-add="' + s + '"' + (out ? " disabled" : "") + ' aria-label="Añadir talla ' + s + ' al carrito' + (out ? " (agotada)" : "") + '">' + s + "</button>";
      }).join("") + "</div>";
    var flag = p.isNew ? "Novedad" : (p.bestseller && !opts.compact ? "Más vendido" : "");
    var nCol = p.colors.length;
    return '<article class="card" data-product="' + p.id + '" data-color="' + c0 + '">' +
      '<div class="card__media">' +
        '<button class="card__fav fav-btn" type="button" data-fav="' + p.id + '" aria-pressed="' + fav + '" aria-label="' + (fav ? "Quitar de favoritos" : "Añadir a favoritos") + ": " + esc(p.name) + '">' + I.heart + "</button>" +
        '<a class="card__art" href="' + productUrl(p, c0) + '" tabindex="-1" aria-hidden="true">' + garment(p, c0, "front", "garment--front") + "</a>" +
        quick +
      "</div>" +
      '<div class="card__info">' +
        (flag ? '<p class="card__flag">' + flag + "</p>" : "") +
        '<h3 class="card__name"><a href="' + productUrl(p, c0) + '">' + esc(p.name) + "</a></h3>" +
        '<p class="card__cat">' + esc(cat ? cat.name : "") + (p.compShort ? " · " + esc(p.compShort) : "") + "</p>" +
        (opts.compact ? "" : '<div class="card__colors"><span class="card__ncol">' + nCol + (nCol === 1 ? " color" : " colores") + '</span><div class="card__swatches" role="group" aria-label="Colores">' + p.colors.map(function (cid) {
          var col = color(cid);
          return '<button type="button" data-swatch="' + cid + '" style="background:' + col.hex + '" aria-pressed="' + (cid === c0) + '" aria-label="Color ' + col.name + '" title="' + col.name + '"></button>';
        }).join("") + "</div></div>") +
        '<p class="card__price">' + money(p.price) + (p.source === "provisional" && !opts.compact ? ' <span class="card__chip card__chip--tbd" title="No aparece en el documento de la marca">propuesta provisional</span>' : "") + "</p>" +
      "</div></article>";
  }

  function bindCards(root) {
    $$(".card", root).forEach(function (el) {
      if (el.__bound) return; el.__bound = true;
      var p = product(el.getAttribute("data-product"));
      // la vista trasera se dibuja al pasar el ratón (ahorra trabajo al cargar)
      function addBack() {
        if (el.__back) return; el.__back = true;
        $(".card__art", el).insertAdjacentHTML("beforeend", garment(p, el.getAttribute("data-color"), "back", "garment--back"));
      }
      el.addEventListener("mouseenter", addBack);
      el.addEventListener("focusin", addBack);
      el.addEventListener("click", function (e) {
        var sw = e.target.closest("[data-swatch]");
        if (sw) {
          e.preventDefault();
          var cid = sw.getAttribute("data-swatch");
          el.setAttribute("data-color", cid);
          $$("[data-swatch]", el).forEach(function (b) { b.setAttribute("aria-pressed", String(b === sw)); });
          $(".card__art", el).innerHTML = garment(p, cid, "front", "garment--front");
          el.__back = false; if (el.matches(":hover")) addBack();
          $(".card__name a", el).setAttribute("href", productUrl(p, cid));
          $(".card__art", el).setAttribute("href", productUrl(p, cid));
          return;
        }
        var fv = e.target.closest("[data-fav]");
        if (fv) { e.preventDefault(); toggleFav(p, fv); return; }
        var qa = e.target.closest("[data-quick-add]");
        if (qa) {
          e.preventDefault();
          var size = qa.getAttribute("data-quick-add"), cid2 = el.getAttribute("data-color");
          if (Cart.add(p.id, cid2, size, 1)) {
            toast("Añadido: " + p.name + " · " + color(cid2).name + " · " + size, { href: "carrito.html", label: "Ver carrito" });
            bump("[data-cart-count]");
          }
        }
      });
    });
  }

  function toggleFav(p, btn) {
    var on = Favs.toggle(p.id);
    if (on) Track.event("add_to_wishlist", { currency: "EUR", value: p.price, items: [Track.item(p)] });
    $$('[data-fav="' + p.id + '"]').forEach(function (b) {
      b.setAttribute("aria-pressed", String(on));
      if (b.classList.contains("card__fav")) b.setAttribute("aria-label", (on ? "Quitar de favoritos" : "Añadir a favoritos") + ": " + p.name);
    });
    toast(on ? "Guardado en favoritos" : "Eliminado de favoritos", on ? { href: "favoritos.html", label: "Ver favoritos" } : null);
    if (on) bump("[data-fav-count]");
  }

  function bump(sel) {
    $$(sel).forEach(function (b) { b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); });
  }

  function updateCounts() {
    var n = Cart.count(), f = Favs.list().length;
    $$("[data-cart-count]").forEach(function (b) { b.textContent = n; b.classList.toggle("is-visible", n > 0); });
    $$("[data-cart-count-text]").forEach(function (b) { b.textContent = n ? "(" + n + ")" : ""; });
    $$("[data-fav-count]").forEach(function (b) { b.textContent = f; b.classList.toggle("is-visible", f > 0); });
    var cb = $("[data-open-cart]"); if (cb) cb.setAttribute("aria-label", "Carrito, " + n + " artículo" + (n === 1 ? "" : "s"));
  }

  /* ------------------------------------------------------------ líneas carrito */
  function lineItem(it, opts) {
    opts = opts || {};
    var p = product(it.id), col = color(it.color);
    var max = Math.min(10, stockOf(p, it.size));
    var sizeOpts = p.sizes.map(function (s) {
      var out = stockOf(p, s) <= 0;
      return '<option value="' + s + '"' + (s === it.size ? " selected" : "") + (out && s !== it.size ? " disabled" : "") + ">" + s + (out ? " (agotada)" : "") + "</option>";
    }).join("");
    var colOpts = p.colors.map(function (c) { return '<option value="' + c + '"' + (c === it.color ? " selected" : "") + ">" + color(c).name + "</option>"; }).join("");
    return '<div class="line-item" data-line="' + esc(it.key) + '">' +
      '<a class="line-item__img" href="' + productUrl(p, it.color) + '" tabindex="-1" aria-hidden="true">' + garment(p, it.color, "front") + "</a>" +
      '<div class="line-item__body">' +
        '<div class="line-item__top"><a class="line-item__name" href="' + productUrl(p, it.color) + '">' + esc(p.name) + '</a><span class="line-item__price">' + money(p.price * it.qty) + "</span></div>" +
        '<p class="line-item__meta">' + esc(category(p.category).name) + (it.qty > 1 ? " · " + money(p.price) + " / ud." : "") + "</p>" +
        '<div class="line-item__controls">' +
          '<label class="mini-select"><span class="sr-only">Color</span><select data-line-color aria-label="Color">' + colOpts + "</select></label>" +
          '<label class="mini-select"><span class="sr-only">Talla</span><select data-line-size aria-label="Talla">' + sizeOpts + "</select></label>" +
          '<div class="qty" role="group" aria-label="Cantidad"><button type="button" data-qty="-1" aria-label="Reducir cantidad"' + (it.qty <= 1 ? " disabled" : "") + ">" + I.minus + '</button><output aria-live="polite">' + it.qty + '</output><button type="button" data-qty="1" aria-label="Aumentar cantidad"' + (it.qty >= max ? " disabled" : "") + ">" + I.plus + "</button></div>" +
          '<button type="button" class="remove-btn" data-remove>Eliminar</button>' +
        "</div>" +
      "</div></div>";
  }

  function bindLines(root, rerender) {
    root.addEventListener("click", function (e) {
      var line = e.target.closest("[data-line]"); if (!line) return;
      var k = line.getAttribute("data-line");
      var q = e.target.closest("[data-qty]");
      if (q) {
        var it = Cart.items().find(function (x) { return x.key === k; });
        if (it) Cart.setQty(k, it.qty + parseInt(q.getAttribute("data-qty"), 10));
        rerender();
      }
      if (e.target.closest("[data-remove]")) {
        line.classList.add("is-removing");
        setTimeout(function () { Cart.remove(k); rerender(); toast("Producto eliminado del carrito"); }, reduceMotion ? 0 : 320);
      }
    });
    root.addEventListener("change", function (e) {
      var line = e.target.closest("[data-line]"); if (!line) return;
      var k = line.getAttribute("data-line");
      if (e.target.matches("[data-line-size]")) Cart.change(k, { size: e.target.value });
      if (e.target.matches("[data-line-color]")) Cart.change(k, { color: e.target.value });
      rerender();
    });
  }

  function shipProgress(t) {
    var sh = CFG.shipping;
    var pct = Math.min(100, Math.round(t.subtotal / sh.freeFrom * 100));
    var msg = t.freeLeft > 0 ? "Te faltan <strong>" + money(t.freeLeft) + "</strong> para el envío gratis" : "<strong>¡Tienes envío gratis!</strong>";
    return '<div class="ship-progress"><span>' + msg + ' <span class="tbd">Provisional</span></span><div class="ship-progress__bar"><span style="width:' + pct + '%"></span></div></div>';
  }

  function renderDrawerContent() {
    var body = $("#drawer-body"), foot = $("#drawer-foot"); if (!body) return;
    var items = Cart.items(), t = Cart.totals();
    if (!items.length) {
      body.innerHTML = '<div class="empty-state">' + I.bag + "<h2>Tu carrito está vacío</h2><p>Descubre la Colección 01, hecha con fibras naturales.</p>" +
        '<a class="btn" href="tienda.html">Ir a la tienda ' + I.arrow + "</a></div>";
      foot.innerHTML = "";
      foot.style.display = "none";
      return;
    }
    foot.style.display = "";
    body.innerHTML = shipProgress(t) + '<div style="margin-top:1.25rem">' + items.slice().reverse().map(function (it) { return lineItem(it); }).join("") + "</div>";
    foot.innerHTML =
      '<div class="drawer__row"><span>Subtotal</span><strong>' + money(t.subtotal) + "</strong></div>" +
      '<div class="drawer__row"><span>Envío <span class="tbd">Provisional</span></span><span>' + (t.shipping ? money(t.shipping) : "Gratis") + "</span></div>" +
      '<div class="drawer__row drawer__row--total"><span>Total</span><span>' + money(t.total) + "</span></div>" +
      '<a class="btn btn--block" href="checkout.html">Tramitar pedido ' + I.arrow + "</a>" +
      '<a class="btn btn--outline btn--block" href="carrito.html">Ver carrito</a>';
  }

  function openCart() {
    if (page === "carrito") { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    renderDrawerContent();
    openPanel($("#cart-drawer"), { focus: "[data-close-cart]" });
  }

  /* ---------------------------------------------------------------- toast */
  function toast(msg, link) {
    var region = $(".toast-region"); if (!region) return;
    var t = document.createElement("div");
    t.className = "toast"; t.setAttribute("role", "status");
    t.innerHTML = I.check + "<span>" + esc(msg) + "</span>" + (link ? '<a href="' + link.href + '">' + esc(link.label) + "</a>" : "");
    region.appendChild(t);
    while (region.children.length > 3) region.removeChild(region.firstChild);
    setTimeout(function () { t.classList.add("is-leaving"); setTimeout(function () { t.remove(); }, 320); }, 3600);
  }

  /* ---------------------------------------------------------------- modal */
  var modalEl = null, modalReturn = null;
  function openModal(html, label) {
    closeModal();
    modalReturn = document.activeElement;
    modalEl = document.createElement("div");
    modalEl.className = "modal";
    modalEl.setAttribute("role", "dialog"); modalEl.setAttribute("aria-modal", "true"); modalEl.setAttribute("aria-label", label || "Diálogo");
    modalEl.innerHTML = '<div class="modal__scrim" data-close-modal></div><div class="modal__dialog"><button class="icon-btn modal__close" type="button" aria-label="Cerrar" data-close-modal>' + I.close + "</button>" + html + "</div>";
    document.body.appendChild(modalEl);
    modalEl.addEventListener("click", function (e) { if (e.target.closest("[data-close-modal]")) closeModal(); });
    modalEl.addEventListener("keydown", function (e) {
      if (e.key !== "Tab") return;
      var f = $$('a[href], button:not([disabled]), input:not([disabled]), select', modalEl);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
    lock(true);
    requestAnimationFrame(function () { modalEl.classList.add("is-open"); var b = $(".modal__close", modalEl); if (b) b.focus(); });
    return modalEl;
  }
  function closeModal() {
    if (!modalEl) return;
    var m = modalEl; modalEl = null;
    m.classList.remove("is-open");
    if (!openLayer && !$(".gate.is-open")) lock(false);
    setTimeout(function () { m.remove(); }, 400);
    if (modalReturn && modalReturn.focus) modalReturn.focus({ preventScroll: true });
  }

  function sizeTable() {
    var sc = D.SIZE_CHART;
    return '<div class="table-wrap"><table class="sizes"><thead><tr>' + sc.headers.map(function (h) { return "<th scope=\"col\">" + h + "</th>"; }).join("") +
      "</tr></thead><tbody>" + sc.rows.map(function (r) { return "<tr>" + r.map(function (c, i) { return i ? "<td>" + c + "</td>" : '<th scope="row">' + c + "</th>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
  }

  function openSizeGuide() {
    openModal('<div style="display:grid;gap:1.25rem"><span class="eyebrow">Guía de tallas</span><h2 class="display" style="font-size:var(--fs-2xl)">Encuentra tu talla</h2>' +
      '<p class="muted small">Medidas del cuerpo en centímetros.</p>' + sizeTable() +
      '<div class="tbd-block"><strong>Tabla provisional.</strong> El documento de la marca no incluye medidas: estas cifras son orientativas y deben sustituirse por el patronaje definitivo de cada prenda.</div>' +
      '<a class="link-u" href="guia-tallas.html">Ver guía completa y cómo medirte ' + I.arrow + "</a></div>", "Guía de tallas");
  }

  /* ------------------------------------------------ consentimiento + bienvenida */
  var CONSENT_KEY = "raiz_consent";

  /* ----------------------------------------------------------- SEM / analítica
     Google Analytics 4, Google Ads y Meta Pixel. Nada se carga sin IDs en
     CONFIG.tracking ni sin el consentimiento de la categoría correspondiente. */
  var Track = {
    cfg: CFG.tracking || {},
    ready: { g: false, fb: false },
    enabled: function () { var t = Track.cfg; return !!(t.ga4 || t.googleAds || t.metaPixel); },
    boot: function () {
      if (!Track.enabled()) return;
      window.dataLayer = window.dataLayer || [];
      window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
      window.gtag("consent", "default", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", wait_for_update: 500 });
      Track.apply(Consent.get());
    },
    apply: function (c) {
      if (!c || !Track.enabled()) return;
      var t = Track.cfg, g = window.gtag;
      g("consent", "update", { analytics_storage: c.analytics ? "granted" : "denied", ad_storage: c.marketing ? "granted" : "denied", ad_user_data: c.marketing ? "granted" : "denied", ad_personalization: c.marketing ? "granted" : "denied" });
      var wantG = (t.ga4 && c.analytics) || (t.googleAds && c.marketing);
      if (wantG && !Track.ready.g) {
        Track.ready.g = true;
        var s = document.createElement("script"); s.async = true;
        s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(t.ga4 && c.analytics ? t.ga4 : t.googleAds);
        document.head.appendChild(s);
        g("js", new Date());
      }
      if (t.ga4 && c.analytics && !Track.ready.ga4) { Track.ready.ga4 = true; g("config", t.ga4, { anonymize_ip: true }); }
      if (t.googleAds && c.marketing && !Track.ready.ads) { Track.ready.ads = true; g("config", t.googleAds); }
      if (t.metaPixel && c.marketing && !Track.ready.fb) {
        Track.ready.fb = true;
        /* eslint-disable */
        !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");
        /* eslint-enable */
        window.fbq("init", t.metaPixel); window.fbq("track", "PageView");
      }
    },
    item: function (p, extra) {
      var it = { item_id: p.id, item_name: p.name, item_brand: "Raíz", item_category: (category(p.category) || {}).name, price: p.price, quantity: 1 };
      for (var k in extra) it[k] = extra[k];
      return it;
    },
    event: function (name, params) {
      if (!Track.enabled()) return;
      var c = Consent.get(); if (!c) return;
      params = params || {};
      if (window.gtag && (Track.ready.ga4 || Track.ready.ads)) window.gtag("event", name, params);
      if (name === "purchase" && Track.cfg.googleAds && Track.cfg.adsPurchaseLabel && Track.ready.ads)
        window.gtag("event", "conversion", { send_to: Track.cfg.googleAds + "/" + Track.cfg.adsPurchaseLabel, value: params.value, currency: "EUR" });
      if (window.fbq && Track.ready.fb) {
        var map = { view_item: "ViewContent", add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", search: "Search", generate_lead: "Lead", purchase: "Purchase", add_to_wishlist: "AddToWishlist" };
        if (map[name]) window.fbq("track", map[name], { value: params.value, currency: "EUR", content_ids: (params.items || []).map(function (i) { return i.item_id; }), content_type: "product" });
      }
    }
  };

  var Consent = {
    get: function () {
      var c = store(CONSENT_KEY);
      return c && c.v === CFG.consentVersion ? c : null;
    },
    set: function (choices) {
      var c = { v: CFG.consentVersion, date: new Date().toISOString(), necessary: true, analytics: !!choices.analytics, marketing: !!choices.marketing, terms: true };
      var prev = Consent.get();
      store(CONSENT_KEY, c);
      emit("raiz:consent", c);
      var revoked = prev && ((prev.analytics && !c.analytics) || (prev.marketing && !c.marketing));
      if (revoked) {
        // Al retirar el consentimiento se eliminan las cookies no esenciales y se recarga
        Consent.purge();
        toast("Preferencias guardadas. Recargando para aplicar los cambios…");
        setTimeout(function () { location.reload(); }, 900);
      } else { Consent.apply(); Track.apply(c); }
      return c;
    },
    /* Activa únicamente los scripts autorizados:
       <script type="text/plain" data-consent="analytics" data-src="…"></script> */
    apply: function () {
      var c = Consent.get(); if (!c) return;
      $$('script[type="text/plain"][data-consent]').forEach(function (s) {
        var cat = s.getAttribute("data-consent");
        if (!c[cat] || s.__done) return;
        s.__done = true;
        var n = document.createElement("script");
        if (s.getAttribute("data-src")) n.src = s.getAttribute("data-src"); else n.text = s.text;
        document.head.appendChild(n);
      });
    },
    purge: function () {
      // Borra cookies no esenciales del dominio (p. ej. _ga, _fbp) si existieran
      document.cookie.split(";").forEach(function (ck) {
        var name = ck.split("=")[0].trim();
        if (/^(_ga|_gid|_gat|_fbp|_fbc|_gcl|_tt|_pin)/.test(name)) {
          document.cookie = name + "=; Max-Age=0; path=/";
          document.cookie = name + "=; Max-Age=0; path=/; domain=." + location.hostname.replace(/^www\./, "");
        }
      });
    },
    categoriesHtml: function (c) {
      c = c || { analytics: false, marketing: false };
      return '<div class="consent-cat"><label class="switch"><span>Esenciales</span><input type="checkbox" checked disabled aria-describedby="cc-nec"></label><p id="cc-nec">Necesarias para que la tienda funcione: carrito, favoritos y guardar tus preferencias de privacidad. Se almacenan en tu navegador y no requieren consentimiento.</p></div>' +
        '<div class="consent-cat"><label class="switch"><span>Analíticas</span><input type="checkbox" name="analytics"' + (c.analytics ? " checked" : "") + ' aria-describedby="cc-an"></label><p id="cc-an">Nos ayudarían a entender cómo se usa la web para mejorarla. <strong>' + (CFG.tracking && CFG.tracking.ga4 ? "Herramienta: Google Analytics 4." : "Actualmente no hay ninguna herramienta analítica instalada.") + '</strong></p></div>' +
        '<div class="consent-cat"><label class="switch"><span>Marketing</span><input type="checkbox" name="marketing"' + (c.marketing ? " checked" : "") + ' aria-describedby="cc-mk"></label><p id="cc-mk">Permitirían medir campañas y mostrar publicidad relevante en Google, Instagram o TikTok. <strong>' + (CFG.tracking && (CFG.tracking.googleAds || CFG.tracking.metaPixel) ? "Herramientas: " + [CFG.tracking.googleAds ? "Google Ads" : "", CFG.tracking.metaPixel ? "Meta Pixel" : ""].filter(Boolean).join(" y ") + "." : "Actualmente no hay ninguna tecnología de marketing instalada.") + '</strong></p></div>';
    },
    openSettings: function () {
      var c = Consent.get() || { analytics: false, marketing: false };
      var m = openModal('<form class="consent-form" style="display:grid;gap:1.25rem" novalidate><span class="eyebrow">Privacidad</span><h2 class="display" style="font-size:var(--fs-2xl)">Configuración de cookies</h2>' +
        '<p class="muted small">Elige qué tecnologías permites. Puedes cambiar o retirar tu consentimiento en cualquier momento desde el pie de página. Más información en la <a class="link-u" href="cookies.html">Política de cookies</a>.</p>' +
        '<div>' + Consent.categoriesHtml(c) + "</div>" +
        '<div class="gate__actions"><button class="btn btn--outline" type="button" data-cc="reject">Rechazar no esenciales</button><button class="btn" type="submit">Guardar preferencias</button></div>' +
        (Consent.get() ? '<p class="muted small">Última actualización: ' + new Date(Consent.get().date).toLocaleString("es-ES") + "</p>" : "") +
        "</form>", "Configuración de cookies");
      var f = $("form", m);
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        Consent.set({ analytics: f.analytics.checked, marketing: f.marketing.checked });
        closeModal(); toast("Preferencias de privacidad guardadas");
      });
      $("[data-cc=reject]", f).addEventListener("click", function () {
        Consent.set({ analytics: false, marketing: false }); closeModal(); toast("Solo se usarán tecnologías esenciales");
      });
    },
    gate: function () {
      if (Consent.get()) { Consent.apply(); return; }
      var legalPage = /^(terminos|privacidad|cookies)$/.test(page);
      var g = document.createElement("div");
      g.className = "gate" + (legalPage ? " gate--banner" : "");
      g.setAttribute("role", "dialog");
      g.setAttribute("aria-modal", legalPage ? "false" : "true");
      g.setAttribute("aria-labelledby", "gate-title");
      g.innerHTML =
        '<div class="gate__media" aria-hidden="true"><img src="assets/img/hero-1600.webp" alt="" width="1600" height="1280"></div>' +
        '<div class="gate__panel">' +
          '<div class="gate__logo">' + LOGO_STACK + "</div>" +
          '<div style="display:grid;gap:1rem"><h2 class="gate__title" id="gate-title">Te damos la bienvenida a <em>Raíz</em>.</h2>' +
          '<p class="gate__text">Ropa deportiva de fibras naturales para pilates, yoga, barre y fuerza. Porque lo que toca tu piel durante el movimiento importa.</p></div>' +
          '<form class="gate__box" novalidate>' +
            '<p>Usamos solo almacenamiento <strong>esencial</strong> para que la tienda funcione (carrito, favoritos y tus preferencias). Las cookies analíticas y de marketing permanecen <strong>desactivadas</strong> salvo que las aceptes.</p>' +
            '<div class="gate__settings" hidden>' + Consent.categoriesHtml() + "</div>" +
            '<label class="checkbox-line" data-terms-line><input type="checkbox" name="terms" required> <span>He leído y acepto los <a href="terminos.html">Términos y condiciones</a> y la <a href="privacidad.html">Política de privacidad</a>.</span></label>' +
            '<p class="field__error" data-terms-error role="alert">Para continuar, acepta los Términos y condiciones.</p>' +
            '<div class="gate__actions">' +
              '<button class="btn" type="submit" data-choice="all">Aceptar todo y continuar</button>' +
              '<button class="btn btn--outline" type="submit" data-choice="essential">Solo esenciales</button>' +
            "</div>" +
            '<button class="gate__settings-link" type="button" data-toggle-settings aria-expanded="false">Configurar preferencias</button>' +
          "</form>" +
          '<nav class="gate__legal" aria-label="Información legal"><a href="terminos.html">Términos y condiciones</a><a href="privacidad.html">Política de privacidad</a><a href="cookies.html">Política de cookies</a></nav>' +
        "</div>";
      document.body.appendChild(g);
      if (!legalPage) lock(true);
      requestAnimationFrame(function () { requestAnimationFrame(function () { g.classList.add("is-open"); }); });

      var form = $("form", g), settings = $(".gate__settings", g), toggle = $("[data-toggle-settings]", g);
      var allBtn = $('[data-choice="all"]', g), essBtn = $('[data-choice="essential"]', g);
      var choice = "all";
      toggle.addEventListener("click", function () {
        var show = settings.hidden;
        settings.hidden = !show;
        toggle.setAttribute("aria-expanded", String(show));
        toggle.textContent = show ? "Ocultar preferencias" : "Configurar preferencias";
        allBtn.textContent = show ? "Guardar selección y continuar" : "Aceptar todo y continuar";
        allBtn.setAttribute("data-choice", show ? "custom" : "all");
      });
      $$("button[type=submit]", g).forEach(function (b) { b.addEventListener("click", function () { choice = b.getAttribute("data-choice"); }); });
      form.terms.addEventListener("change", function () { if (form.terms.checked) { $("[data-terms-line]", g).classList.remove("has-error"); $("[data-terms-error]", g).style.display = "none"; } });
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!form.terms.checked) {
          $("[data-terms-line]", g).classList.add("has-error");
          $("[data-terms-error]", g).style.display = "block";
          form.terms.focus();
          return;
        }
        var sel = { analytics: false, marketing: false };
        if (choice === "all") sel = { analytics: true, marketing: true };
        else if (choice === "custom") sel = { analytics: form.analytics.checked, marketing: form.marketing.checked };
        Consent.set(sel);
        g.classList.add("is-leaving");
        g.classList.remove("is-open");
        lock(false);
        setTimeout(function () { g.remove(); }, 750);
      });
      setTimeout(function () { if (!legalPage) { var cb = form.terms; cb.focus({ preventScroll: true }); } }, 700);
      g.addEventListener("keydown", function (e) {
        if (e.key !== "Tab" || legalPage) return;
        var f = $$("a[href], button:not([disabled]), input:not([disabled])", g).filter(function (x) { return x.offsetParent !== null; });
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      });
    }
  };

  /* ------------------------------------------------------------ newsletter */
  var NL_KEY = "raiz_nl_v1";
  function bindNewsletter(root) {
    $$("[data-newsletter]", root || document).forEach(function (f) {
      if (f.__nl) return; f.__nl = true;
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        var email = f.querySelector("input[type=email]"), ok = f.querySelector("input[type=checkbox]"), st = f.querySelector(".form-status"), btn = f.querySelector("button[type=submit]");
        var valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());
        var row = f.querySelector(".nl-form__row"); if (row) row.style.borderColor = valid ? "" : "var(--danger)";
        if (ok) ok.closest(".checkbox-line").classList.toggle("has-error", !ok.checked);
        if (!valid) { st.className = "form-status form-status--info is-visible"; st.textContent = "Introduce un email válido."; email.focus(); return; }
        if (ok && !ok.checked) { st.className = "form-status form-status--info is-visible"; st.textContent = "Para suscribirte, acepta la Política de privacidad."; return; }
        btn.disabled = true;
        st.className = "form-status form-status--info is-visible"; st.textContent = "Enviando…";
        fetch("/api/newsletter", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: email.value.trim(), consent: true, lang: document.documentElement.lang }) })
          .then(function (r) { return r.json().then(function (j) { return { status: r.status, j: j }; }); })
          .then(function (x) {
            if (x.status === 200 && x.j.ok) {
              st.className = "form-status form-status--ok is-visible";
              st.innerHTML = "<strong>¡Gracias!</strong> Ya formas parte de la comunidad Raíz. Revisa tu correo.";
              try { localStorage.setItem(NL_KEY, JSON.stringify({ subscribed: true, t: Date.now() })); } catch (err) {}
              Track.event("generate_lead", { lead_source: "newsletter" });
              f.reset();
            } else if (x.j.enabled === false) {
              st.className = "form-status form-status--info is-visible";
              st.innerHTML = "<strong>Formulario listo, servicio pendiente de conectar.</strong> Aún no hay una herramienta de newsletter configurada, así que tu email <strong>no se ha guardado</strong>.";
            } else {
              st.className = "form-status form-status--info is-visible";
              st.textContent = x.j.error === "email" ? "Introduce un email válido." : "No hemos podido completar la suscripción. Inténtalo de nuevo en unos minutos.";
            }
          })
          .catch(function () {
            st.className = "form-status form-status--info is-visible";
            st.textContent = "No hay conexión con el servidor. Inténtalo de nuevo en unos minutos.";
          })
          .then(function () { btn.disabled = false; });
      });
    });
  }

  /* Ventana de newsletter: aparece una vez (tras 20 s o al bajar media página),
     solo después de aceptar o configurar las cookies, y no vuelve en 30 días. */
  function newsletterPopup() {
    if (["home", "tienda", "nosotros"].indexOf(page) < 0) return;
    var st; try { st = JSON.parse(localStorage.getItem(NL_KEY) || "null"); } catch (e) { st = null; }
    if (st && (st.subscribed || Date.now() - st.t < 30 * 864e5)) return;
    var shown = false, timer;
    function show() {
      if (shown || !Consent.get() || document.querySelector(".modal") || document.body.classList.contains("is-locked")) return;
      shown = true; clearTimeout(timer); window.removeEventListener("scroll", onScroll);
      try { localStorage.setItem(NL_KEY, JSON.stringify({ subscribed: false, t: Date.now() })); } catch (e) {}
      openModal(
        '<div class="nl-pop"><div class="nl-pop__art" aria-hidden="true">' + garment(product("top-deportivo-raiz") || D.PRODUCTS[0], "rosa", "front") + "</div>" +
        '<div class="nl-pop__body"><span class="eyebrow">Newsletter</span><h2 class="display">Crece con <em>Raíz</em></h2>' +
        "<p>Lanzamientos, nuevos colores pastel e ideas para moverte. Un correo de vez en cuando, nunca spam.</p>" +
        '<form class="nl-form" data-newsletter novalidate><div class="nl-form__row"><label class="sr-only" for="nl-pop-email">Email</label><input id="nl-pop-email" type="email" placeholder="Tu email" autocomplete="email" required><button class="btn" type="submit">Suscribirme</button></div>' +
        '<label class="checkbox-line"><input type="checkbox" required> <span>Acepto recibir comunicaciones de Raíz y la <a href="privacidad.html">Política de privacidad</a>.</span></label>' +
        '<p class="form-status" role="status" aria-live="polite"></p></form></div></div>', "Suscríbete a la newsletter");
      bindNewsletter(document.querySelector(".modal"));
    }
    function onScroll() { if (window.scrollY > (document.documentElement.scrollHeight - innerHeight) * 0.5) show(); }
    timer = setTimeout(show, 20000);
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* --------------------------------------------------------- animaciones */
  function bindReveal() {
    var els = $$(".reveal, .reveal-img, .stagger-in");
    if (!("IntersectionObserver" in window) || reduceMotion) { els.forEach(function (e) { e.classList.add("is-in"); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    els.forEach(function (e) { io.observe(e); });

    $$("img.img-fade").forEach(function (img) {
      if (img.complete && img.naturalWidth) img.classList.add("is-loaded");
      else img.addEventListener("load", function () { img.classList.add("is-loaded"); }, { once: true });
    });

    // parallax suave
    var px = $$("[data-parallax]");
    if (px.length) {
      var tick = false;
      var run = function () {
        var vh = window.innerHeight;
        px.forEach(function (el) {
          var r = el.parentElement.getBoundingClientRect();
          if (r.bottom < 0 || r.top > vh) return;
          var prog = (r.top + r.height / 2 - vh / 2) / vh;
          el.style.transform = "translate3d(0," + (prog * -6) + "%,0) scale(1.14)";
        });
        tick = false;
      };
      window.addEventListener("scroll", function () { if (!tick) { requestAnimationFrame(run); tick = true; } }, { passive: true });
      run();
    }
  }

  /* --------------------------------------------------------- carrusel */
  function bindRails(root) {
    $$("[data-rail]", root).forEach(function (rail) {
      var scope = rail.closest("section") || rail.parentElement;
      var track = $(".rail__track", rail), prev = $("[data-rail-prev]", scope), next = $("[data-rail-next]", scope), bar = $(".rail__progress span", rail);
      if (!track) return;
      function upd() {
        var max = track.scrollWidth - track.clientWidth;
        if (prev) prev.disabled = track.scrollLeft <= 4;
        if (next) next.disabled = track.scrollLeft >= max - 4;
        if (bar) {
          var w = Math.max(10, track.clientWidth / track.scrollWidth * 100);
          bar.style.width = w + "%";
          bar.style.transform = "translateX(" + (max > 0 ? track.scrollLeft / max * (100 / w * 100 - 100) : 0) + "%)";
        }
      }
      function step(dir) { var c = track.firstElementChild; var w = c ? c.getBoundingClientRect().width + 20 : 300; track.scrollBy({ left: dir * w * 2, behavior: reduceMotion ? "auto" : "smooth" }); }
      if (prev) prev.addEventListener("click", function () { step(-1); });
      if (next) next.addEventListener("click", function () { step(1); });
      track.addEventListener("scroll", upd, { passive: true });
      window.addEventListener("resize", upd);
      upd();
    });
  }

  /* --------------------------------------------------------------- init */
  function init() {
    renderHeader();
    renderFooter();
    bindHeader();
    updateCounts();
    document.addEventListener("raiz:cart", function () { updateCounts(); if (openLayer && openLayer.id === "cart-drawer") renderDrawerContent(); });
    document.addEventListener("raiz:favs", updateCounts);
    window.addEventListener("storage", function (e) { if (e.key === CART_KEY) emit("raiz:cart"); if (e.key === FAV_KEY) emit("raiz:favs"); });
    var db = $("#drawer-body"); if (db) bindLines(db, function () { renderDrawerContent(); });
    Track.boot();
    bindNewsletter();
    newsletterPopup();
    var P = window.RAIZ_PAGES && window.RAIZ_PAGES[page];
    if (P) P();
    bindCards(document);
    bindRails(document);
    bindReveal();
    Consent.gate();
  }

  window.RAIZ = {
    $: $, $$: $$, money: money, esc: esc, norm: norm, I: I, LOGO: LOGO, LOGO_STACK: LOGO_STACK, WORDMARK_D: WORDMARK_D,
    product: product, color: color, category: category, garment: garment, productUrl: productUrl, stockOf: stockOf,
    Cart: Cart, Favs: Favs, card: card, bindCards: bindCards, bindRails: bindRails, lineItem: lineItem, bindLines: bindLines, shipProgress: shipProgress,
    toast: toast, openModal: openModal, closeModal: closeModal, openCart: openCart, openSizeGuide: openSizeGuide, sizeTable: sizeTable,
    toggleFav: toggleFav, bump: bump, Consent: Consent, Track: Track, searchProducts: searchProducts, reduceMotion: reduceMotion, page: page
  };

  /* Los scripts se cargan con «defer»: esperamos a DOMContentLoaded para que
     pages.js ya haya registrado la lógica de cada página. */
  if (document.readyState === "complete") init();
  else document.addEventListener("DOMContentLoaded", init);
})();
