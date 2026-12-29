/* ==========================================================================
   RAÍZ: Asistente de la tienda
   --------------------------------------------------------------------------
   Chat flotante disponible en todas las páginas.
   · Modo local (por defecto): responde con los datos reales de la tienda
     (data.js): productos, precios, tallas, stock, composición, envíos.
     No inventa datos: lo que está pendiente lo dice.
   · Modo IA: si el servidor tiene ANTHROPIC_API_KEY, GET /api/assistant
     devuelve {enabled:true} y las preguntas se envían a Claude con el
     catálogo como contexto. Si falla, vuelve al modo local.
   ========================================================================== */
(function () {
  "use strict";

  function boot() {
    var R = window.RAIZ, D = window.RAIZ_DATA;
    if (!R || !D || document.getElementById("rz-assistant")) return;
    var $ = R.$, $$ = R.$$, esc = R.esc, norm = R.norm, money = R.money, I = R.I, CFG = D.CONFIG;

    var KEY = "raiz_assistant_v1";
    var state = load() || { msgs: [], lastProduct: null, pendingSize: null };
    var aiEnabled = false, busy = false;

    /* ------------------------------------------------------------ helpers */
    function load() { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { return null; } }
    function save() { try { state.msgs = state.msgs.slice(-40); sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
    function has(t, words) { return words.some(function (w) { return t.indexOf(w) !== -1; }); }
    function pend(txt) { return '<span class="tbd">' + esc(txt || "Pendiente") + "</span>"; }
    function link(href, label) { return '<a class="rz-ai__link" href="' + href + '">' + esc(label) + "</a>"; }

    var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 3c5 3 5.5 9.5 0 13-5.5-3.5-5-10 0-13Z" stroke-linejoin="round"/><path d="M12 6v14" stroke-linecap="round"/><path d="M19 4.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" fill="currentColor" stroke="none"/></svg>';
    var SEND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 12h13m-5-6 6 6-6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    /* ------------------------------------------------------------- render */
    var root = document.createElement("div");
    root.id = "rz-assistant";
    root.className = "rz-ai";
    var CHAT = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.5c-4.97 0-9 3.36-9 7.5 0 2.2 1.14 4.18 2.96 5.55-.15 1.3-.68 2.5-1.6 3.45 1.86.06 3.6-.55 4.9-1.52.86.21 1.78.32 2.74.32 4.97 0 9-3.36 9-7.5s-4.03-7.8-9-7.8Z"/></svg>';
    var CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m9 6 6 6-6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m15 6-6 6 6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4.5 4.5" stroke-linecap="round"/></svg>';
    var T_HOME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z" stroke-linejoin="round"/></svg>';
    var T_MSG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 4c-4.7 0-8.5 3.1-8.5 7 0 2 1 3.9 2.7 5.1-.1 1.2-.6 2.3-1.5 3.2 1.7.1 3.3-.5 4.5-1.4.9.2 1.8.3 2.8.3 4.7 0 8.5-3.1 8.5-7s-3.8-7.2-8.5-7.2Z" stroke-linejoin="round"/></svg>';
    var T_HELP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6" stroke-linecap="round"/><circle cx="12" cy="16.8" r=".9" fill="currentColor" stroke="none"/></svg>';
    var T_NEWS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 10v4h3l6 4V6L7 10H4Z" stroke-linejoin="round"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11" stroke-linecap="round"/></svg>';
    var LOGO_MARK = '<svg viewBox="0 0 81.5 100" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="M22.3 99.7C22.4 99.6 22.5 95.1 22.5 80.6C22.5 60.4 22.5 60.9 23.3 61.3C23.4 61.4 23.9 61.9 24.3 62.5C26.3 65 26.8 65.7 28.5 67.9C29.6 69.2 30.7 70.8 31.2 71.4C31.6 71.9 32.4 72.9 32.8 73.5C33.3 74.1 34 75 34.4 75.6C34.8 76.1 35.6 77.1 36.2 77.9C38.3 80.6 40.4 83.3 41.5 84.7C42.1 85.5 43.3 87.1 44.2 88.2C45.1 89.3 46.2 90.8 46.6 91.4C47.1 92 48.1 93.3 48.8 94.2C49.5 95.1 50.6 96.5 51.2 97.3C51.8 98.1 52.5 99 52.8 99.3L53.4 99.9L67.3 99.9C79.6 99.9 81.2 99.9 81.3 99.7C81.5 99.5 81.5 99.4 81.2 99C81.1 98.8 79.2 96.6 77 94C74.9 91.4 72.7 88.8 72.2 88.2C71.3 87 70.7 86.3 68.3 83.4C67.5 82.4 64.9 79.3 62.4 76.3C53.7 65.7 49.2 60.4 48.7 59.8C48.4 59.5 48.2 59.1 48.2 58.9C48.2 58.6 48.9 58.1 49.8 57.8C50.8 57.5 54 55.8 55.4 54.9C63.8 49.3 68.1 40.8 68.1 29.6C68.1 18.5 64.1 10.6 55.7 5.2C54 4 50 2.1 48.6 1.8C48.2 1.7 47.6 1.5 47.2 1.4C46.8 1.2 46.1 1 45.6 1C45.1 0.9 44.1 0.7 43.5 0.6C41.6 0.1 38.7 0 19.2 0C0.8 0 0.4 0 0.2 0.3C0 0.6 0 7.6 0 50.1C0 88.3 0 99.6 0.2 99.7C0.5 100 22 100 22.3 99.7ZM23 44.1C22.8 44 22.6 43.8 22.6 43.6C22.5 43.4 22.5 37.6 22.5 30.8C22.6 18.6 22.6 18.4 22.9 18.2C23.2 18 23.8 17.9 26.6 18C32.4 18.1 35.6 18.7 38.4 20C40.9 21.3 42.5 23.2 43.7 26.6C44.1 27.5 44.1 27.8 44.1 31.1C44.1 34.4 44.1 34.7 43.7 35.7C42.7 38.8 41 41 38.9 42.1C37.3 42.9 36.3 43.3 35.5 43.4C35.1 43.4 34.4 43.6 34.1 43.7C33.8 43.9 32.7 44 31.7 44.1C29.2 44.3 23.5 44.3 23 44.1Z"/></svg>';

    var HELP_Q = [
      "¿Qué talla soy?", "¿De qué materiales están hechas las prendas?", "¿Cuánto cuesta el envío?", "¿Puedo devolver un producto?",
      "¿Los leggings transparentan?", "¿Qué métodos de pago aceptáis?", "¿Cómo es el packaging?", "¿Cómo debo lavar mis prendas?",
      "¿Cuánto tarda en llegar mi pedido?", "¿Dónde está Raíz?"
    ];
    var NEWS = (D.PRODUCTS || []).filter(function (p) { return p.isNew; }).slice(0, 4);
    function helpRows(list) {
      return list.map(function (q) { return '<button type="button" class="rz-ai__row" data-ask="' + esc(q) + '"><span>' + esc(q) + "</span>" + CHEV + "</button>"; }).join("");
    }

    root.innerHTML =
      '<p class="rz-ai__teaser" hidden><button type="button" class="rz-ai__teaser-x" aria-label="Cerrar aviso">' + I.close + '</button>' +
        '<span class="rz-ai__teaser-who">' + LOGO_MARK + ' Raíz</span><span class="rz-ai__teaser-txt">¡Hola! ¿Te ayudo a encontrar tu talla o tu prenda ideal?</span></p>' +
      '<button class="rz-ai__fab" type="button" aria-expanded="false" aria-controls="rz-ai-panel" aria-label="Abrir ayuda de Raíz">' +
        '<span class="rz-ai__fab-ico rz-ai__fab-ico--chat">' + CHAT + '</span><span class="rz-ai__fab-ico rz-ai__fab-ico--x">' + I.close + '</span>' +
        '<span class="rz-ai__badge" aria-hidden="true">1</span><span class="sr-only rz-ai__badge-sr">1 mensaje nuevo</span></button>' +
      '<section class="rz-ai__panel" id="rz-ai-panel" role="dialog" aria-modal="false" aria-label="Ayuda de Raíz" hidden data-view="home">' +
        /* --- Inicio --- */
        '<div class="rz-ai__view rz-ai__view--home" data-v="home">' +
          '<div class="rz-ai__scroll">' +
            '<header class="rz-ai__hero">' +
              '<div class="rz-ai__brand"><span class="rz-ai__brand-mark">' + LOGO_MARK + '</span><strong>Raíz Ayuda</strong>' +
                '<button class="rz-ai__icon" type="button" data-ai-close aria-label="Cerrar">' + I.close + '</button></div>' +
              '<h2 class="rz-ai__hello">Hola. ¿En qué podemos ayudarte?</h2>' +
              '<p class="rz-ai__team"><span class="rz-ai__faces"><i>' + LOGO_MARK + '</i><i>R</i><i>' + ICON + '</i></span>Respondemos al momento, a cualquier hora.</p>' +
            '</header>' +
            '<button type="button" class="rz-ai__cta" data-go="chat"><span><strong>Envíanos un mensaje</strong><small>Asistente Raíz · en línea</small></span>' + SEND + '</button>' +
            '<div class="rz-ai__box">' +
              '<label class="rz-ai__search"><span class="sr-only">Buscar en el centro de ayuda</span><input type="search" data-help-q placeholder="Buscar en el centro de ayuda">' + SEARCH + '</label>' +
              '<div class="rz-ai__rows" data-home-rows>' + helpRows(HELP_Q.slice(0, 4)) + '</div>' +
            '</div>' +
            '<a class="rz-ai__promo" href="tienda.html?orden=novedades">' +
              '<img src="assets/img/hero-1600.webp" alt="" loading="lazy" width="1600" height="1280">' +
              '<span class="rz-ai__promo-txt"><small>Colección 01</small><strong>Muévete desde la raíz</strong><em>Una sola colección, para moverte como quieras.</em></span>' +
            '</a>' +
          '</div>' +
        '</div>' +
        /* --- Mensajes --- */
        '<div class="rz-ai__view rz-ai__view--chat" data-v="chat" hidden>' +
          '<header class="rz-ai__head">' +
            '<button class="rz-ai__icon" type="button" data-go="home" aria-label="Volver al inicio">' + BACK + '</button>' +
            '<span class="rz-ai__avatar">' + ICON + "</span>" +
            '<div class="rz-ai__title"><strong>Asistente Raíz</strong><span class="rz-ai__status"><i></i><em>En línea</em></span></div>' +
            '<button class="rz-ai__icon" type="button" data-ai-reset aria-label="Empezar de nuevo" title="Empezar de nuevo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
            '<button class="rz-ai__icon" type="button" data-ai-close aria-label="Cerrar">' + I.close + "</button>" +
          "</header>" +
          '<div class="rz-ai__log" role="log" aria-live="polite"></div>' +
          '<div class="rz-ai__chips"></div>' +
          '<form class="rz-ai__form" autocomplete="off">' +
            '<label class="sr-only" for="rz-ai-input">Escribe tu pregunta</label>' +
            '<input id="rz-ai-input" class="rz-ai__input" type="text" maxlength="400" placeholder="Escribe un mensaje…">' +
            '<button class="rz-ai__send" type="submit" aria-label="Enviar">' + SEND + "</button>" +
          "</form>" +
          '<p class="rz-ai__note">Asistente automático. Puede equivocarse: revisa la ficha del producto antes de comprar.</p>' +
        '</div>' +
        /* --- Ayuda --- */
        '<div class="rz-ai__view rz-ai__view--help" data-v="help" hidden>' +
          '<header class="rz-ai__bar"><strong>Ayuda</strong><button class="rz-ai__icon" type="button" data-ai-close aria-label="Cerrar">' + I.close + '</button></header>' +
          '<div class="rz-ai__scroll">' +
            '<label class="rz-ai__search rz-ai__search--lg"><span class="sr-only">Buscar en el centro de ayuda</span><input type="search" data-help-q placeholder="Buscar en el centro de ayuda">' + SEARCH + '</label>' +
            '<p class="rz-ai__count" data-help-count>' + HELP_Q.length + ' artículos</p>' +
            '<div class="rz-ai__rows rz-ai__rows--flat" data-help-rows>' + helpRows(HELP_Q) + '</div>' +
            '<p class="rz-ai__empty" data-help-empty hidden>Sin resultados. <button type="button" data-ask-typed>Pregúntaselo al asistente</button></p>' +
            '<a class="rz-ai__more" href="faq.html">Ver todas las preguntas frecuentes ' + CHEV + '</a>' +
          '</div>' +
        '</div>' +
        /* --- Novedades --- */
        '<div class="rz-ai__view rz-ai__view--news" data-v="news" hidden>' +
          '<header class="rz-ai__bar"><strong>Novedades</strong><button class="rz-ai__icon" type="button" data-ai-close aria-label="Cerrar">' + I.close + '</button></header>' +
          '<div class="rz-ai__scroll">' +
            '<article class="rz-ai__news-hero"><img src="assets/img/hero-1600.webp" alt="" loading="lazy" width="1600" height="1280"><div><small>Lanzamiento</small><strong>Llega la Colección 01</strong><p>Prendas deportivas de fibras naturales, diseñadas en Valencia: una sola colección para cualquier entrenamiento.</p><a class="rz-ai__pill" href="tienda.html">Ver la colección</a></div></article>' +
            '<h3 class="rz-ai__sub">Recién llegadas</h3>' +
            '<div class="rz-ai__news">' + NEWS.map(function (p) {
              var c = p.colors[0];
              return '<a class="rz-ai__news-item" href="' + R.productUrl(p, c) + '"><span class="rz-ai__news-art">' + R.garment(p, c, "front") + '</span><span><strong>' + esc(p.name) + '</strong><small>' + money(p.price) + '</small></span>' + CHEV + '</a>';
            }).join("") + '</div>' +
          '</div>' +
        '</div>' +
        /* --- Pestañas --- */
        '<nav class="rz-ai__tabs" aria-label="Secciones de ayuda">' +
          '<button type="button" data-go="home" aria-current="page">' + T_HOME + '<span>Inicio</span></button>' +
          '<button type="button" data-go="chat">' + T_MSG + '<span>Mensajes</span><i class="rz-ai__tab-dot" aria-hidden="true"></i></button>' +
          '<button type="button" data-go="help">' + T_HELP + '<span>Ayuda</span></button>' +
          '<button type="button" data-go="news">' + T_NEWS + '<span>Novedades</span></button>' +
        '</nav>' +
      "</section>";
    document.body.appendChild(root);

    var fab = $(".rz-ai__fab", root), panel = $(".rz-ai__panel", root), log = $(".rz-ai__log", root),
        chips = $(".rz-ai__chips", root), form = $(".rz-ai__form", root), input = $(".rz-ai__input", root);

    function scrollEnd() { log.scrollTop = log.scrollHeight; }

    function bubble(m, animate) {
      var el = document.createElement("div");
      el.className = "rz-ai__msg rz-ai__msg--" + m.role + (animate ? " is-new" : "");
      el.innerHTML = m.role === "user" ? "<p>" + esc(m.text) + "</p>" : m.html;
      log.appendChild(el);
      bindMsg(el);
      return el;
    }

    function renderLog() {
      log.innerHTML = "";
      state.msgs.forEach(function (m) { bubble(m, false); });
      scrollEnd();
    }

    function setChips(list) {
      chips.innerHTML = (list || []).map(function (c) { return '<button type="button" class="rz-ai__chip" data-q="' + esc(c) + '">' + esc(c) + "</button>"; }).join("");
    }
    var DEFAULT_CHIPS = ["Recomiéndame algo", "¿Qué talla soy?", "Envíos y devoluciones", "Composición de los materiales"];

    function say(html, chipList) {
      var m = { role: "bot", html: html };
      state.msgs.push(m); save();
      bubble(m, true); scrollEnd();
      setChips(chipList || DEFAULT_CHIPS);
    }

    function typing(on) {
      var t = $(".rz-ai__typing", log);
      if (on && !t) {
        t = document.createElement("div");
        t.className = "rz-ai__msg rz-ai__msg--bot rz-ai__typing";
        t.setAttribute("aria-label", "Escribiendo");
        t.innerHTML = "<span></span><span></span><span></span>";
        log.appendChild(t); scrollEnd();
      } else if (!on && t) t.remove();
    }

    /* ------------------------------------------------ product mini cards */
    function pcard(p, colorId) {
      var c = colorId || p.colors[0];
      return '<article class="rz-ai__card" data-pid="' + esc(p.id) + '" data-color="' + esc(c) + '">' +
        '<a class="rz-ai__card-media" href="' + R.productUrl(p, c) + '" aria-hidden="true" tabindex="-1">' + R.garment(p, c, "front") + "</a>" +
        '<div class="rz-ai__card-body">' +
          '<a class="rz-ai__card-name" href="' + R.productUrl(p, c) + '">' + esc(p.name) + "</a>" +
          '<span class="rz-ai__card-meta">' + money(p.price) + " · " + esc(p.compShort || "") + "</span>" +
          '<div class="rz-ai__card-actions"><button type="button" class="rz-ai__mini" data-ai-add>Añadir</button>' +
          '<a class="rz-ai__mini rz-ai__mini--ghost" href="' + R.productUrl(p, c) + '">Ver</a></div>' +
          '<div class="rz-ai__sizes" hidden></div>' +
        "</div></article>";
    }
    function cards(list) { return '<div class="rz-ai__cards">' + list.map(function (x) { return pcard(x.p || x, x.color); }).join("") + "</div>"; }

    function bindMsg(el) {
      Array.prototype.forEach.call(el.querySelectorAll("[data-ai-add]"), function (b) {
        b.addEventListener("click", function () {
          var card = b.closest(".rz-ai__card"), p = R.product(card.getAttribute("data-pid")), box = $(".rz-ai__sizes", card);
          if (!p) return;
          box.innerHTML = '<span class="rz-ai__sizes-label">Elige talla:</span>' + p.sizes.map(function (s) {
            var out = R.stockOf(p, s) <= 0;
            return '<button type="button" class="rz-ai__size"' + (out ? ' disabled title="Agotada"' : "") + ' data-size="' + s + '">' + s + "</button>";
          }).join("");
          box.hidden = false; scrollEnd();
          Array.prototype.forEach.call(box.querySelectorAll("[data-size]"), function (sb) {
            sb.addEventListener("click", function () {
              var s = sb.getAttribute("data-size"), c = card.getAttribute("data-color");
              if (R.Cart.add(p.id, c, s, 1)) {
                box.innerHTML = '<span class="rz-ai__added">' + I.check + " Añadido: talla " + esc(s) + ", " + esc(R.color(c).name) + "</span>";
                R.toast(p.name + " añadido a la cesta", { href: "carrito.html", label: "Ver cesta" });
                state.lastProduct = p.id; save();
              }
            });
          });
        });
      });
    }

    /* ---------------------------------------------------- understanding */
    var CAT_WORDS = {
      camisetas: ["camiseta", "camis", "manga larga", "tshirt", "t-shirt", "remera"],
      tops: ["top", "sujetador", "bra ", "bralette"],
      "pantalones-leggings": ["legging", "mallas", "malla", "pantalon", "pantalones", "7/8"],
      monos: ["mono", "monos", "jumpsuit", "body", "enterizo"]
    };
    var PRACTICE_WORDS = { pilates: ["pilates", "reformer"], yoga: ["yoga"], barre: ["barre", "ballet"], fuerza: ["fuerza", "gym", "gimnasio", "pesas", "crossfit", "entrenar"] };

    function findProducts(t) {
      // Producto concreto por nombre
      var exact = D.PRODUCTS.filter(function (p) {
        var n = norm(p.name).replace(/ raiz$/, "");
        return t.indexOf(n) !== -1;
      });
      if (exact.length) return { list: exact, specific: true };
      if (has(t, ["manga larga"])) return { list: D.PRODUCTS.filter(function (p) { return p.garment === "longsleeve"; }), specific: true };
      if (has(t, ["espalda cruzada", "cruzada"])) return { list: D.PRODUCTS.filter(function (p) { return p.garment === "crossbra"; }), specific: true };
      if (has(t, ["7/8", "78"])) return { list: D.PRODUCTS.filter(function (p) { return p.garment === "leggings78"; }), specific: true };
      if (has(t, ["amplio", "ancho", "wide"])) return { list: D.PRODUCTS.filter(function (p) { return p.garment === "widepant"; }), specific: true };
      if (has(t, ["mono corto", "corto"])) return { list: D.PRODUCTS.filter(function (p) { return p.garment === "shortsuit"; }), specific: true };

      var list = D.PRODUCTS.slice(), filtered = false;
      Object.keys(CAT_WORDS).forEach(function (cat) {
        if (has(t, CAT_WORDS[cat])) { list = list.filter(function (p) { return p.category === cat; }); filtered = true; }
      });
      // Una sola colección: ninguna prenda es "de" un deporte. Se detecta para explicarlo, no para filtrar.
      var sport = Object.keys(PRACTICE_WORDS).some(function (pr) { return has(t, PRACTICE_WORDS[pr]); });
      var colorHit = null;
      Object.keys(D.COLORS).forEach(function (cid) {
        var n = norm(D.COLORS[cid].name);
        if (t.indexOf(n) !== -1 || t.indexOf(cid) !== -1) colorHit = colorHit || cid;
      });
      var ALIAS = { rosa: ["rosa", "rosita", "pink"], lavanda: ["lila", "morado", "violeta", "malva"], menta: ["menta", "verde agua"], celeste: ["azul", "celeste", "cielo"],
        melocoton: ["naranja", "coral", "salmon", "melocoton"], vainilla: ["amarillo", "vainilla", "mantequilla"], "verde-hoja": ["verde"], crudo: ["blanco", "beige", "crema", "neutro"] };
      Object.keys(ALIAS).forEach(function (cid) { if (!colorHit && has(t, ALIAS[cid])) colorHit = cid; });
      if (has(t, ["pastel"])) { list = list.filter(function (p) { return p.colors.length; }); filtered = true; }
      if (colorHit) { list = list.filter(function (p) { return p.colors.indexOf(colorHit) !== -1; }); filtered = true; }
      if (has(t, ["nuevo", "novedad", "novedades", "ultimo", "recien"])) { list = list.filter(function (p) { return p.isNew; }); filtered = true; }
      if (has(t, ["vendido", "popular", "favorito de", "top ventas", "exito"])) { list = list.filter(function (p) { return p.bestseller; }); filtered = true; }
      var m = t.match(/(menos de|por debajo de|hasta|max(?:imo)?|maximo de|barat\w*)\s*(\d{2,3})?/);
      var num = t.match(/(\d{2,3})\s*(€|eur|euros)/);
      var cap = num ? +num[1] : (m && m[2] ? +m[2] : null);
      if (cap) { list = list.filter(function (p) { return p.price <= cap; }); filtered = true; }
      else if (m && /barat/.test(m[0])) { list = list.sort(function (a, b) { return a.price - b.price; }); filtered = true; }
      return { list: list, specific: false, filtered: filtered, color: colorHit, cap: cap, sport: sport };
    }

    function sizeFromMeasures(t) {
      var get = function (re) { var m = t.match(re); return m ? parseFloat(m[1].replace(",", ".")) : null; };
      var waist = get(/cintura\D{0,12}(\d{2,3}(?:[.,]\d)?)/), hip = get(/cadera\D{0,12}(\d{2,3}(?:[.,]\d)?)/), chest = get(/(?:pecho|busto|contorno)\D{0,12}(\d{2,3}(?:[.,]\d)?)/);
      var eu = get(/(?:talla|uso (?:la )?(?:talla )?)\s*(3[2-9]|4[0-6])\b/);
      if (!waist && !hip && !chest && !eu) return null;
      var rows = D.SIZE_CHART.rows;
      function idxFor(col, v) {
        for (var i = 0; i < rows.length; i++) {
          var r = rows[i][col].split(/[–-]/).map(Number);
          if (v <= r[1]) return i;
        }
        return rows.length - 1;
      }
      var picks = [];
      if (chest) picks.push(idxFor(1, chest));
      if (waist) picks.push(idxFor(2, waist));
      if (hip) picks.push(idxFor(3, hip));
      if (eu) {
        for (var i = 0; i < rows.length; i++) { if (rows[i][4].split(/[–-]/).map(Number).some(function (n, k, arr) { return arr.length > 1 ? eu >= arr[0] && eu <= arr[1] : eu === n; })) { picks.push(i); break; } }
      }
      if (!picks.length) return null;
      var hi = Math.max.apply(null, picks), lo = Math.min.apply(null, picks);
      return { size: rows[hi][0], between: hi !== lo ? rows[lo][0] : null, used: { chest: chest, waist: waist, hip: hip, eu: eu } };
    }

    function compHtml(p) {
      return "<strong>" + esc(p.name) + "</strong>: " + p.composition.map(function (c) {
        return esc(c.fiber) + " " + (c.pct == null ? pend("% pendiente") : c.pct + " %");
      }).join(", ") + (p.composition.some(function (c) { return c.note; }) ? ' <span class="rz-ai__muted">(' + esc(p.composition.map(function (c) { return c.note; }).filter(Boolean).join("; ")) + ")</span>" : "") +
        ((p.certs || []).length ? ". Certificaciones: <strong>" + certNames(p) + "</strong>" : "");
    }

    function certNames(p) { return (p.certs || []).map(function (id) { var c = D.CERTS.find(function (x) { return x.id === id; }); return c ? esc(c.name) : ""; }).join(" y "); }

    /* ---------------------------------------------------- local answers */
    function answerLocal(raw) {
      var t = norm(raw).replace(/[¿?¡!.,;:]/g, " ").replace(/\s+/g, " ").trim();
      var last = state.lastProduct && R.product(state.lastProduct);

      if (!t) return { html: "<p>Cuéntame qué buscas y te ayudo.</p>" };

      // Certificaciones
      if (has(t, ["certific", "gots", "oeko", "oekotex", "sello", "sustancias nocivas", "toxic"])) {
        return { html: "<p>Todas las prendas de la Colección 01 cuentan con dos certificaciones de calidad:</p><ul class=\"rz-ai__list\">" +
          D.CERTS.map(function (c) { return "<li><strong>" + esc(c.name) + "</strong>: " + esc(c.desc) + "</li>"; }).join("") + "</ul>" +
          "<p>Los números de licencia se publicarán en cada ficha " + pend("Pendiente") + ".</p>", chips: ["Composición de los materiales", "¿Qué talla soy?", "Recomiéndame algo"] };
      }

      // Saludos y cortesía
      if (/^(hola|buenas|hey|buenos dias|buenas tardes|buenas noches|ola)\b/.test(t) && t.split(" ").length <= 4)
        return { html: "<p>¡Hola! Soy el asistente de Raíz. Puedo ayudarte a elegir prenda y talla, contarte de qué están hechas o resolver dudas de envío. ¿Qué te apetece?</p>" };
      if (/^(gracias|muchas gracias|genial|perfecto|vale|ok|okay|guay)\b/.test(t))
        return { html: "<p>¡A ti! Si necesitas algo más, aquí estoy.</p>" };
      if (has(t, ["eres una ia", "eres un bot", "eres humano", "quien eres", "que eres"]))
        return { html: "<p>Soy un asistente automático de la tienda. Respondo con la información del catálogo de Raíz; para algo que no sepa, te indicaré dónde mirarlo.</p>" };

      // Carrito
      if (has(t, ["carrito", "cesta", "mi pedido actual", "que llevo"])) {
        var tt = R.Cart.totals();
        if (!tt.count) return { html: "<p>Tu cesta está vacía de momento. ¿Te enseño las novedades?</p>", chips: ["Novedades", "Lo más vendido"] };
        return { html: "<p>Llevas <strong>" + tt.count + (tt.count === 1 ? " prenda" : " prendas") + "</strong> por " + money(tt.subtotal) + ". " +
          (tt.freeLeft > 0 ? "Te faltan " + money(tt.freeLeft) + " para el envío gratis " + pend("Provisional") + "." : "Ya tienes envío gratis " + pend("Provisional") + ".") +
          "</p><p>" + link("carrito.html", "Ver cesta") + " · " + link("checkout.html", "Tramitar pedido") + "</p>" };
      }

      // Tallas
      var meas = sizeFromMeasures(t);
      if (meas) {
        var who = last ? " para <strong>" + esc(last.name) + "</strong>" : "";
        var stockLine = "";
        if (last) {
          var st = R.stockOf(last, meas.size);
          stockLine = st <= 0 ? " Ahora mismo la " + meas.size + " está agotada en ese modelo." : st <= 3 ? " Quedan pocas unidades en " + meas.size + "." : " Hay stock en " + meas.size + ".";
        }
        return { html: "<p>Con esas medidas te recomiendo la <strong>talla " + meas.size + "</strong>" + who + "." +
          (meas.between ? " Estás entre " + meas.between + " y " + meas.size + ": si prefieres un ajuste más ceñido, elige la " + meas.between + "." : "") + stockLine + "</p>" +
          '<p class="rz-ai__muted">La tabla de medidas es provisional ' + pend("Provisional") + ". " + link("guia-tallas.html", "Ver guía de tallas") + "</p>",
          chips: last ? ["Añadir " + last.name.replace(/ RAÍZ$/, "") + " talla " + meas.size, "Composición", "Envíos"] : null, size: meas.size };
      }
      if (has(t, ["talla", "tallas", "que talla", "medida", "medidas", "me queda", "ajuste", "tallaje", "talle"])) {
        var sizeQ = t.match(/\b(xs|s|m|l|xl)\b/);
        if (last && sizeQ && has(t, ["hay", "queda", "stock", "disponible", "tienes", "teneis"])) return stockAnswer(last, sizeQ[1].toUpperCase());
        return { html: "<p>Te ayudo a encontrar tu talla. Dime tus medidas en cm (por ejemplo: <em>cintura 70, cadera 96</em>) o la talla que usas normalmente (36, 38, 40…).</p>" +
          '<p class="rz-ai__muted">Nuestras tallas van de XS a XL. ' + link("guia-tallas.html", "Guía de tallas") + " " + pend("Medidas provisionales") + "</p>",
          chips: ["Cintura 70, cadera 96", "Uso la 38", "Uso la 42"] };
      }

      // Stock de un producto
      var sz = t.match(/\b(talla\s+)?(xs|xl|s|m|l)\b/);
      if (has(t, ["stock", "disponible", "disponibilidad", "agotad", "hay de", "queda", "quedan"])) {
        var fp = findProducts(t), prod = fp.specific ? fp.list[0] : last;
        if (prod) return stockAnswer(prod, sz ? sz[2].toUpperCase() : null);
      }

      // Composición y materiales
      if (has(t, ["composicion", "material", "materiales", "tejido", "tela", "fibra", "algodon", "organic", "de que esta", "hecho de", "hecha de", "poliester", "elastano", "lycra"])) {
        var fc = findProducts(t);
        var target = fc.specific ? fc.list : (last && !fc.filtered ? [last] : null);
        if (target) {
          state.lastProduct = target[0].id;
          return { html: target.map(function (p) { return "<p>" + compHtml(p) + "</p><p>" + esc(p.material) + " " + esc(p.design || "") + "</p>"; }).join("") +
            '<p class="rz-ai__muted">Los porcentajes marcados como pendientes aún no están confirmados por la marca.</p>' + cards(target.slice(0, 2)) };
        }
        return { html: "<p>Todas las prendas de Raíz están hechas con <strong>fibras naturales</strong>. Esta es la composición de cada una:</p><ul class=\"rz-ai__list\">" +
          D.PRODUCTS.map(function (p) { return "<li>" + compHtml(p) + "</li>"; }).join("") + "</ul>" +
          '<p class="rz-ai__muted">Algunos porcentajes están pendientes de confirmar.</p>', chips: ["Leggings", "Camiseta", "Mono"] };
      }

      // Lavado y cuidado
      if (has(t, ["lavar", "lavado", "lavadora", "cuidado", "secadora", "planchar", "encoge", "encoger"]))
        return { html: "<p>Las instrucciones de lavado de cada prenda todavía no están publicadas " + pend("Pendiente") + ". Como pauta general para fibras naturales: agua fría, del revés y secado al aire. Revisa siempre la etiqueta interior de la prenda.</p>" };

      // Envíos
      if (has(t, ["envio", "envios", "enviais", "entrega", "llega", "tarda", "cuanto tarda", "plazo", "gastos", "mensajeria", "express", "urgente", "canarias", "baleares", "portugal", "extranjero", "internacional"])) {
        var sh = CFG.shipping;
        return { html: "<p>Estas son las condiciones de envío actuales " + pend("Provisionales") + ":</p><ul class=\"rz-ai__list\">" +
          "<li>Estándar: " + money(sh.standard) + "</li><li>Gratis a partir de " + money(sh.freeFrom) + "</li><li>Exprés: " + money(sh.express) + "</li><li>Zona: " + esc(sh.zone) + "</li></ul>" +
          "<p>Los plazos de entrega y los envíos fuera de la península están " + pend("Pendientes de confirmar") + ".</p><p>" + link("envios.html", "Envíos y devoluciones") + "</p>",
          chips: ["Devoluciones", "¿Qué talla soy?", "Recomiéndame algo"] };
      }
      // Devoluciones
      if (has(t, ["devol", "devuelvo", "cambio", "cambiar", "reembolso", "desistimiento"]))
        return { html: "<p>La política de cambios y devoluciones aún está " + pend("Pendiente de publicar") + ". Como consumidor en España tienes, por ley, un derecho de desistimiento mínimo de 14 días naturales en compras online.</p><p>" + link("envios.html", "Ver envíos y devoluciones") + "</p>" };
      // Pagos
      if (has(t, ["pago", "pagar", "tarjeta", "bizum", "paypal", "transferencia", "apple pay", "google pay", "plazos", "klarna"]))
        return { html: "<p>La pasarela de pago todavía <strong>no está conectada</strong>, así que de momento no se pueden completar compras online " + pend("Pendiente") + ". Puedes preparar tu cesta y revisar el pedido; los métodos de pago se anunciarán cuando esté activa.</p>" };
      // Contacto
      if (has(t, ["contacto", "contactar", "email", "correo", "telefono", "llamar", "whatsapp", "hablar con", "persona", "atencion al cliente"]))
        return { html: "<p>Los datos de contacto (email y teléfono) se publicarán en breve " + pend("Pendiente") + ". Mientras tanto puedes usar el formulario de la página de contacto.</p><p>" + link("contacto.html", "Ir a contacto") + "</p>" };
      // Marca
      if (has(t, ["quienes sois", "sobre raiz", "la marca", "empresa", "fundador", "donde estais", "valencia", "sostenib", "filosofia", "por que raiz", "ecolog"]))
        return { html: "<p>Raíz es una marca de ropa deportiva hecha con <strong>fibras naturales</strong>: una sola colección en la que cada prenda sirve para cualquier entrenamiento y para el día a día. Es una sociedad limitada creada por dos socias fundadoras, con sede inicial en Valencia.</p><p>El packaging usa bolsa de bioplástico vegetal y papel reciclado con tintas al agua.</p><p>" + link("nosotros.html", "Conoce la marca") + "</p>" };
      // Tienda física / descuentos
      if (has(t, ["tienda fisica", "donde comprar", "probar", "probador"]))
        return { html: "<p>Por ahora Raíz vende online. Si abre punto de venta físico, se anunciará en la web " + pend("Pendiente") + ".</p>" };
      if (has(t, ["descuento", "cupon", "codigo", "rebaja", "oferta", "promo"]))
        return { html: "<p>Ahora mismo no hay códigos de descuento activos. Suscríbete a la newsletter del pie de página para enterarte de los lanzamientos.</p>" };
      // Añadir directo desde chip
      var addM = t.match(/^anadir (.+) talla (xs|xl|s|m|l)$/);
      if (addM && last) {
        if (R.Cart.add(last.id, last.colors[0], addM[2].toUpperCase(), 1)) {
          R.toast(last.name + " añadido a la cesta", { href: "carrito.html", label: "Ver cesta" });
          return { html: "<p>Hecho: he añadido <strong>" + esc(last.name) + "</strong> en talla " + addM[2].toUpperCase() + " y color " + esc(R.color(last.colors[0]).name) + " a tu cesta.</p><p>" + link("carrito.html", "Ver cesta") + "</p>" };
        }
        return { html: "<p>Esa talla está agotada en este modelo. ¿Pruebo con otra?</p>" };
      }

      // Recomendaciones y productos
      var f = findProducts(t);
      var wantsReco = has(t, ["recomienda", "recomiendame", "recomendacion", "busco", "quiero", "necesito", "regalo", "que me", "algo para", "para hacer", "ensename", "muestrame", "ver", "tienes", "teneis", "novedad", "vendido", "precio", "cuesta", "cuanto vale", "cuanto es"]);
      if (f.specific) {
        var p0 = f.list[0]; state.lastProduct = p0.id;
        if (has(t, ["precio", "cuesta", "cuanto vale", "cuanto es"]))
          return { html: "<p><strong>" + esc(p0.name) + "</strong> cuesta " + money(p0.price) + ".</p>" + cards([p0]) };
        return { html: "<p><strong>" + esc(p0.name) + "</strong>: " + esc(p0.tagline || "") + " " + esc(p0.description) + "</p><p>" + compHtml(p0) + ". Colores: " +
          p0.colors.map(function (c) { return esc(R.color(c).name); }).join(", ") + ". Tallas XS a XL.</p>" + cards(f.list.slice(0, 2)),
          chips: ["¿Qué talla soy?", "¿Hay stock en M?", "Envíos"] };
      }
      var SPORT_NOTE = "<p>En Raíz no hay ropa «de yoga» o «de pilates»: es <strong>una sola colección</strong> y cada prenda sirve para cualquier entrenamiento y para tu día a día.</p>";
      if (f.sport && !f.filtered) {
        var sp = D.PRODUCTS.filter(function (p) { return p.bestseller || p.isNew; }).slice(0, 3);
        state.lastProduct = sp[0].id;
        return { html: SPORT_NOTE + "<p>Para empezar, estas son las favoritas:</p>" + cards(sp) + "<p>" + link("tienda.html", "Ver toda la colección") + "</p>",
          chips: ["Leggings", "Tops", "Menos de 50 €", "¿Qué talla soy?"] };
      }
      if (f.filtered || wantsReco) {
        var list = f.list.length ? f.list : [];
        if (!list.length) return { html: "<p>No encuentro nada con esas condiciones" + (f.cap ? " por debajo de " + money(f.cap) : "") + ". Te enseño lo más vendido, por si te encaja:</p>" + cards(D.PRODUCTS.filter(function (p) { return p.bestseller; }).slice(0, 3)) };
        if (!f.filtered) list = D.PRODUCTS.filter(function (p) { return p.bestseller || p.isNew; });
        var pick = list.slice(0, 3);
        state.lastProduct = pick[0].id;
        var intro = f.filtered ? "Esto es lo que te recomiendo" + (f.cap ? " por menos de " + money(f.cap) : "") + ":" : "Para empezar, estas son las prendas favoritas y novedades:";
        return { html: (f.sport ? SPORT_NOTE : "") + "<p>" + intro + "</p>" + cards(pick.map(function (p) { return { p: p, color: f.color && p.colors.indexOf(f.color) !== -1 ? f.color : null }; })) +
          (list.length > 3 ? "<p>" + link("tienda.html", "Ver las " + list.length + " opciones en la tienda") + "</p>" : ""),
          chips: ["Leggings", "Tops", "Menos de 50 €", "¿Qué talla soy?"] };
      }

      // Seguimiento corto sobre el último producto
      if (last && sz) return stockAnswer(last, sz[2].toUpperCase());
      if (last && has(t, ["color", "colores"])) return { html: "<p><strong>" + esc(last.name) + "</strong> está disponible en " + last.colors.map(function (c) { return esc(R.color(c).name); }).join(", ") + ".</p>" + cards([last]) };

      return { html: "<p>No estoy seguro de haberte entendido. Puedo ayudarte con:</p><ul class=\"rz-ai__list\"><li>Recomendarte prendas por deporte, color o precio</li><li>Encontrar tu talla con tus medidas</li><li>Composición y materiales</li><li>Envíos, devoluciones y pagos</li></ul><p>También puedes mirar las " + link("faq.html", "preguntas frecuentes") + ".</p>" };
    }

    function stockAnswer(p, s) {
      state.lastProduct = p.id;
      if (!s) {
        var rows = p.sizes.map(function (x) { var n = R.stockOf(p, x); return x + ": " + (n <= 0 ? "agotada" : n <= 3 ? "últimas unidades" : "disponible"); });
        return { html: "<p>Disponibilidad de <strong>" + esc(p.name) + "</strong>:</p><ul class=\"rz-ai__list\"><li>" + rows.join("</li><li>") + "</li></ul>" + cards([p]) };
      }
      var n = R.stockOf(p, s);
      return { html: "<p><strong>" + esc(p.name) + "</strong> en talla " + s + ": " + (n <= 0 ? "ahora mismo está <strong>agotada</strong>." : n <= 3 ? "quedan <strong>pocas unidades</strong>." : "<strong>disponible</strong>.") + "</p>" + cards([p]),
        chips: n > 0 ? ["Añadir " + p.name.replace(/ RAÍZ$/, "") + " talla " + s, "Composición", "Envíos"] : null };
    }

    /* --------------------------------------------------------- AI mode */
    function context() {
      var parts = [];
      if (R.page) parts.push("Página actual: " + R.page);
      var pid = new URLSearchParams(location.search).get("id");
      if (pid && R.product(pid)) parts.push("Producto que está viendo: " + R.product(pid).name);
      var tt = R.Cart.totals();
      parts.push("Cesta: " + tt.count + " prendas, subtotal " + tt.subtotal.toFixed(2) + " €");
      if (window.RAIZ_LANG === "en") parts.push("Idioma de la web: inglés. Responde en inglés");
      return parts.join(". ");
    }

    function detectProducts(text) {
      var t = norm(text);
      return D.PRODUCTS.filter(function (p) { return t.indexOf(norm(p.name)) !== -1 || t.indexOf(norm(p.name.replace(/ RAÍZ$/, ""))) !== -1; }).slice(0, 3);
    }

    function mdLite(s) {
      return esc(s)
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\[([^\]]+)\]\((\/?[a-z0-9\-]+(?:\.html)?(?:\?[^)\s]*)?)\)/gi, '<a class="rz-ai__link" href="$2">$1</a>')
        .split(/\n{2,}/).map(function (para) {
          if (/^\s*[-•] /m.test(para)) return '<ul class="rz-ai__list">' + para.split(/\n/).map(function (l) { return "<li>" + l.replace(/^\s*[-•] /, "") + "</li>"; }).join("") + "</ul>";
          return "<p>" + para.replace(/\n/g, "<br>") + "</p>";
        }).join("");
    }

    function askAI(text) {
      var history = state.msgs.filter(function (m) { return m.role === "user" || m.text; }).slice(-12).map(function (m) {
        return { role: m.role === "user" ? "user" : "assistant", content: m.text || "" };
      });
      return fetch("/api/assistant", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: history, context: context() })
      }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (j) { if (!j || !j.reply) throw new Error("empty"); return j.reply; });
    }

    /* ------------------------------------------------------------ flow */
    /* En inglés: traduce palabras clave para que el motor local las entienda. */
    var EN_KW = [
      [/\b(hi|hello|hey)\b/g, "hola"], [/\b(thanks|thank you|great|perfect|cool)\b/g, "gracias"],
      [/\b(what size|which size|my size|size guide|fit me|sizing)\b/g, "que talla"], [/\bsizes?\b/g, "talla"],
      [/\b(bust|chest)\b/g, "pecho"], [/\bwaist\b/g, "cintura"], [/\bhips?\b/g, "cadera"], [/\bi wear( a)?\b/g, "uso la"],
      [/\b(made of|materials?|fabrics?|composition|cotton|fibres?|fibers?)\b/g, "composicion material"],
      [/\b(wash|washing|care)\b/g, "lavar"], [/\b(shipping|delivery|deliver|ship)\b/g, "envio"],
      [/\b(returns?|refunds?|exchanges?)\b/g, "devolucion"], [/\b(payment|pay|card|paypal)\b/g, "pago"],
      [/\b(contact|email|phone|whatsapp)\b/g, "contacto"], [/\b(discount|coupon|promo|code)\b/g, "descuento"],
      [/\b(cart|basket|bag)\b/g, "carrito"], [/\b(in stock|stock|available|availability)\b/g, "stock"],
      [/\b(who are you|about you|the brand|about raiz)\b/g, "quienes sois"], [/\b(store|shop) (near|physical)\b/g, "tienda fisica"],
      [/\b(recommend|suggest|something for)\b/g, "recomiendame algo para"], [/\b(best ?sellers?|popular)\b/g, "mas vendido"],
      [/\b(new|new in|latest)\b/g, "novedades"], [/\b(under|less than|below|cheaper than)\b/g, "menos de"],
      [/\badd\b/g, "añadir"], [/\b(t-?shirts?|tees?)\b/g, "camiseta"], [/\blong sleeve\b/g, "manga larga"],
      [/\bbras?\b/g, "top"], [/\bcross ?back\b/g, "espalda cruzada"], [/\b(pants|trousers)\b/g, "pantalon"],
      [/\bshort jumpsuit\b/g, "mono corto"], [/\b(jumpsuits?|unitards?|onesies?)\b/g, "mono"],
      [/\bpink\b/g, "rosa"], [/\blavender|lilac|purple\b/g, "lavanda"], [/\bmint\b/g, "menta"], [/\b(sky )?blue\b/g, "celeste"],
      [/\bpeach\b/g, "melocoton"], [/\bvanilla|yellow\b/g, "vainilla"], [/\bgreen\b/g, "verde"], [/\b(ecru|white|cream|natural)\b/g, "crudo"],
      [/\bstrength\b/g, "fuerza"]
    ];
    function toEs(t) {
      if (window.RAIZ_LANG !== "en") return t;
      var x = " " + t.toLowerCase() + " ";
      EN_KW.forEach(function (r) { x = x.replace(r[0], r[1]); });
      return x.trim();
    }

    function handle(text, shown) {
      text = String(text || "").trim();
      if (!text || busy) return;
      shown = String(shown || text).trim();
      var q = shown === text ? toEs(text) : text;
      var um = { role: "user", text: shown };
      state.msgs.push(um); save();
      bubble(um, true); scrollEnd();
      setChips([]);
      busy = true; typing(true);
      var delay = R.reduceMotion ? 50 : 450 + Math.min(900, text.length * 12);

      var done = function (html, chipList, plain) {
        typing(false); busy = false;
        var m = { role: "bot", html: html };
        if (plain) m.text = plain;
        state.msgs.push(m); save();
        bubble(m, true); scrollEnd();
        setChips(chipList || DEFAULT_CHIPS);
      };

      if (aiEnabled) {
        askAI(shown).then(function (reply) {
          var found = detectProducts(reply);
          if (found.length) state.lastProduct = found[0].id;
          done(mdLite(reply) + (found.length ? cards(found) : ""), null, reply);
        }).catch(function () {
          var a = answerLocal(q);
          done(a.html, a.chips);
        });
      } else {
        setTimeout(function () {
          var a = answerLocal(q);
          var tmp = document.createElement("div"); tmp.innerHTML = a.html;
          done(a.html, a.chips, tmp.textContent.slice(0, 600));
        }, delay);
      }
    }

    function greet() {
      var p = R.product(new URLSearchParams(location.search).get("id"));
      if (p) state.lastProduct = p.id;
      say("<p>¡Hola! Soy el asistente de <strong>Raíz</strong>. Te ayudo a elegir prenda y talla, te cuento de qué están hechas y resuelvo dudas de envío." +
        (p ? " Veo que estás mirando <strong>" + esc(p.name) + "</strong>: pregúntame lo que quieras sobre ella." : "") + "</p>",
        p ? ["¿Qué talla soy?", "Composición", "¿Hay stock en M?", "Envíos"] : DEFAULT_CHIPS);
    }

    var SEEN = "raiz_ai_seen_v1", view = "home";
    var seen = false; try { seen = localStorage.getItem(SEEN) === "1"; } catch (e) {}
    var teaser = $(".rz-ai__teaser", root);
    if (seen) root.classList.add("is-seen");
    function markSeen() {
      if (seen) return; seen = true; root.classList.add("is-seen");
      try { localStorage.setItem(SEEN, "1"); } catch (e) {}
      teaser.hidden = true;
    }
    if (!seen) setTimeout(function () {
      if (seen || root.classList.contains("is-open") || document.querySelector(".gate.is-open")) return;
      teaser.hidden = false; requestAnimationFrame(function () { teaser.classList.add("is-in"); });
    }, 4000);
    $(".rz-ai__teaser-x", root).addEventListener("click", function (e) { e.stopPropagation(); teaser.classList.remove("is-in"); teaser.hidden = true; });
    teaser.addEventListener("click", function (e) { if (!e.target.closest(".rz-ai__teaser-x")) { open(); go("chat"); } });

    function go(v) {
      view = v; panel.setAttribute("data-view", v);
      $$(".rz-ai__view", root).forEach(function (el) { el.hidden = el.getAttribute("data-v") !== v; });
      $$(".rz-ai__tabs button", root).forEach(function (b) { if (b.getAttribute("data-go") === v) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
      if (v === "chat") {
        if (!state.msgs.length) greet(); else { renderLog(); setChips(DEFAULT_CHIPS); }
        setTimeout(function () { input.focus(); scrollEnd(); }, 60);
      }
    }
    function open(v) {
      panel.hidden = false;
      requestAnimationFrame(function () { root.classList.add("is-open"); });
      fab.setAttribute("aria-expanded", "true"); fab.setAttribute("aria-label", "Cerrar ayuda de Raíz");
      markSeen();
      go(typeof v === "string" ? v : view);
    }
    function close() {
      root.classList.remove("is-open");
      fab.setAttribute("aria-expanded", "false"); fab.setAttribute("aria-label", "Abrir ayuda de Raíz");
      setTimeout(function () { if (!root.classList.contains("is-open")) panel.hidden = true; }, 260);
      fab.focus();
    }
    function tr(q) { return window.RAIZ_I18N && RAIZ_I18N.t ? RAIZ_I18N.t(q) : q; }
    function askQ(q, shown) { open("chat"); handle(q, shown || tr(q)); }

    fab.addEventListener("click", function () { root.classList.contains("is-open") ? close() : open(); });
    $$("[data-ai-close]", root).forEach(function (b) { b.addEventListener("click", close); });
    root.addEventListener("click", function (e) {
      var g = e.target.closest("[data-go]"); if (g) { go(g.getAttribute("data-go")); return; }
      var a = e.target.closest("[data-ask]"); if (a) { askQ(a.getAttribute("data-ask")); return; }
      if (e.target.closest("[data-ask-typed]")) { var q = $("[data-v=help] [data-help-q]", root).value.trim(); if (q) askQ(q); }
    });
    // Buscador del centro de ayuda (filtra; Enter pregunta al asistente)
    $$("[data-help-q]", root).forEach(function (inp) {
      var home = !inp.closest("[data-v=help]");
      inp.addEventListener("input", function () {
        var t = norm(inp.value.trim());
        var list = HELP_Q.filter(function (q) { return !t || norm(tr(q)).indexOf(t) !== -1 || norm(q).indexOf(t) !== -1; });
        if (home) { $("[data-home-rows]", root).innerHTML = helpRows((t ? list : HELP_Q).slice(0, 4)) || '<p class="rz-ai__empty">Pulsa Enter para preguntárselo al asistente.</p>'; return; }
        $("[data-help-rows]", root).innerHTML = helpRows(list);
        $("[data-help-count]", root).textContent = list.length + (list.length === 1 ? " artículo" : " artículos");
        $("[data-help-empty]", root).hidden = list.length > 0;
      });
      inp.addEventListener("keydown", function (e) { if (e.key === "Enter" && inp.value.trim()) { e.preventDefault(); var q = inp.value.trim(); inp.value = ""; inp.dispatchEvent(new Event("input")); askQ(q); } });
    });
    $("[data-ai-reset]", root).addEventListener("click", function () { state = { msgs: [], lastProduct: null }; save(); log.innerHTML = ""; greet(); input.focus(); });
    form.addEventListener("submit", function (e) { e.preventDefault(); var v = input.value; input.value = ""; handle(v); });
    chips.addEventListener("click", function (e) { var b = e.target.closest(".rz-ai__chip"); if (b) handle(b.getAttribute("data-q") || b.textContent, b.textContent); });
    root.addEventListener("keydown", function (e) { if (e.key === "Escape" && root.classList.contains("is-open")) { e.stopPropagation(); close(); } });

    // Botones externos: <button data-open-assistant>
    document.addEventListener("click", function (e) { if (e.target.closest("[data-open-assistant]")) { e.preventDefault(); open(); } });

    // Comprueba si el servidor tiene IA conectada
    fetch("/api/assistant", { headers: { accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { aiEnabled = !!(j && j.enabled); })
      .catch(function () { aiEnabled = false; });

    // Evita solapar la barra fija de compra en la ficha de producto
    var atc = document.querySelector(".sticky-atc");
    if (atc && "MutationObserver" in window) {
      var sync = function () { root.classList.toggle("is-raised", atc.classList.contains("is-visible")); };
      new MutationObserver(sync).observe(atc, { attributes: true, attributeFilter: ["class"] }); sync();
    }

    window.RAIZ_ASSISTANT = { open: open, close: close, ask: askQ, answerLocal: answerLocal };
  }

  if (document.readyState === "complete") setTimeout(boot, 0);
  else window.addEventListener("load", boot);
})();
