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
    var $ = R.$, esc = R.esc, norm = R.norm, money = R.money, I = R.I, CFG = D.CONFIG;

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
    root.innerHTML =
      '<button class="rz-ai__fab" type="button" aria-expanded="false" aria-controls="rz-ai-panel">' + ICON +
        '<span class="rz-ai__fab-label">Asistente</span></button>' +
      '<section class="rz-ai__panel" id="rz-ai-panel" role="dialog" aria-modal="false" aria-label="Asistente de Raíz" hidden>' +
        '<header class="rz-ai__head">' +
          '<span class="rz-ai__avatar">' + ICON + "</span>" +
          '<div class="rz-ai__title"><strong>Asistente Raíz</strong><span class="rz-ai__status"><i></i><em>En línea</em></span></div>' +
          '<button class="rz-ai__icon" type="button" data-ai-reset aria-label="Empezar de nuevo" title="Empezar de nuevo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
          '<button class="rz-ai__icon" type="button" data-ai-close aria-label="Cerrar asistente">' + I.close + "</button>" +
        "</header>" +
        '<div class="rz-ai__log" role="log" aria-live="polite"></div>' +
        '<div class="rz-ai__chips"></div>' +
        '<form class="rz-ai__form" autocomplete="off">' +
          '<label class="sr-only" for="rz-ai-input">Escribe tu pregunta</label>' +
          '<input id="rz-ai-input" class="rz-ai__input" type="text" maxlength="400" placeholder="Pregunta por tallas, envíos, materiales…">' +
          '<button class="rz-ai__send" type="submit" aria-label="Enviar">' + SEND + "</button>" +
        "</form>" +
        '<p class="rz-ai__note">Asistente automático. Puede equivocarse: revisa la ficha del producto antes de comprar.</p>' +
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
      Object.keys(PRACTICE_WORDS).forEach(function (pr) {
        if (has(t, PRACTICE_WORDS[pr])) { list = list.filter(function (p) { return p.practices.indexOf(pr) !== -1; }); filtered = true; }
      });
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
      return { list: list, specific: false, filtered: filtered, color: colorHit, cap: cap };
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
      }).join(", ") + (p.composition.some(function (c) { return c.note; }) ? ' <span class="rz-ai__muted">(' + esc(p.composition.map(function (c) { return c.note; }).filter(Boolean).join("; ")) + ")</span>" : "");
    }

    /* ---------------------------------------------------- local answers */
    function answerLocal(raw) {
      var t = norm(raw).replace(/[¿?¡!.,;:]/g, " ").replace(/\s+/g, " ").trim();
      var last = state.lastProduct && R.product(state.lastProduct);

      if (!t) return { html: "<p>Cuéntame qué buscas y te ayudo.</p>" };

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
        return { html: "<p>Raíz es una marca de ropa deportiva hecha con <strong>fibras naturales</strong>, pensada para pilates, yoga, barre y fuerza. Es una sociedad limitada creada por dos socias fundadoras, con sede inicial en Valencia.</p><p>El packaging usa bolsa de bioplástico vegetal y papel reciclado con tintas al agua.</p><p>" + link("nosotros.html", "Conoce la marca") + "</p>" };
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
      if (f.filtered || wantsReco) {
        var list = f.list.length ? f.list : [];
        if (!list.length) return { html: "<p>No encuentro nada con esas condiciones" + (f.cap ? " por debajo de " + money(f.cap) : "") + ". Te enseño lo más vendido, por si te encaja:</p>" + cards(D.PRODUCTS.filter(function (p) { return p.bestseller; }).slice(0, 3)) };
        if (!f.filtered) list = D.PRODUCTS.filter(function (p) { return p.bestseller || p.isNew; });
        var pick = list.slice(0, 3);
        state.lastProduct = pick[0].id;
        var intro = f.filtered ? "Esto es lo que te recomiendo" + (f.cap ? " por menos de " + money(f.cap) : "") + ":" : "Para empezar, estas son las prendas favoritas y novedades:";
        return { html: "<p>" + intro + "</p>" + cards(pick.map(function (p) { return { p: p, color: f.color && p.colors.indexOf(f.color) !== -1 ? f.color : null }; })) +
          (list.length > 3 ? "<p>" + link("tienda.html", "Ver las " + list.length + " opciones en la tienda") + "</p>" : ""),
          chips: ["Para pilates", "Para yoga", "Menos de 50 €", "¿Qué talla soy?"] };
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

    function open() {
      panel.hidden = false;
      requestAnimationFrame(function () { root.classList.add("is-open"); });
      fab.setAttribute("aria-expanded", "true");
      if (!state.msgs.length) greet(); else { renderLog(); setChips(DEFAULT_CHIPS); }
      setTimeout(function () { input.focus(); }, 60);
    }
    function close() {
      root.classList.remove("is-open");
      fab.setAttribute("aria-expanded", "false");
      setTimeout(function () { if (!root.classList.contains("is-open")) panel.hidden = true; }, 260);
      fab.focus();
    }

    fab.addEventListener("click", function () { root.classList.contains("is-open") ? close() : open(); });
    $("[data-ai-close]", root).addEventListener("click", close);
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

    window.RAIZ_ASSISTANT = { open: open, close: close, ask: function (q) { if (!root.classList.contains("is-open")) open(); handle(q); }, answerLocal: answerLocal };
  }

  if (document.readyState === "complete") setTimeout(boot, 0);
  else window.addEventListener("load", boot);
})();
