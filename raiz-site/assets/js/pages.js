/* ==========================================================================
   RAÍZ — Lógica de cada página
   ========================================================================== */
(function () {
  "use strict";
  var D = window.RAIZ_DATA, CFG = D.CONFIG;
  var R = function () { return window.RAIZ; };

  function params() { return new URLSearchParams(location.search); }
  function setMeta(title, desc, canonicalPath) {
    function set(sel, val) { var m = document.querySelector(sel); if (m && val) m.setAttribute("content", val); }
    if (title) { document.title = title; set('meta[property="og:title"]', title); set('meta[name="twitter:title"]', title); }
    if (desc) { set('meta[name="description"]', desc); set('meta[property="og:description"]', desc); set('meta[name="twitter:description"]', desc); }
    var can = document.querySelector('link[rel="canonical"]');
    if (can && canonicalPath) {
      var base = can.href.replace(/^(https?:\/\/[^/]+).*$/, "$1");
      if (window.RAIZ_LANG === "en") canonicalPath += (canonicalPath.indexOf("?") > -1 ? "&" : "?") + "lang=en";
      can.href = base + canonicalPath; set('meta[property="og:url"]', base + canonicalPath);
    }
  }

  var PAGES = {};

  /* ================================================================ HOME */
  PAGES.home = function () {
    var r = R(), $ = r.$;
    var rail = $("#new-rail");
    if (rail) {
      var list = D.PRODUCTS.filter(function (p) { return p.isNew; }).concat(D.PRODUCTS.filter(function (p) { return !p.isNew; }));
      rail.innerHTML = list.map(function (p) { return r.card(p); }).join("");
    }
    var tiles = $("#cat-tiles");
    if (tiles) {
      tiles.innerHTML = D.CATEGORIES.map(function (c) {
        var n = D.PRODUCTS.filter(function (p) { return p.category === c.id; }).length;
        return '<a class="cat-tile" href="tienda.html?categoria=' + c.id + '">' +
          window.RAIZ_GARMENTS.render(c.garment, r.color(c.color), { view: "front", label: c.name }) +
          '<div class="cat-tile__label"><div><strong>' + r.esc(c.name) + "</strong><span>" + n + " modelo" + (n === 1 ? "" : "s") + '</span></div><span class="cat-tile__arrow">' + r.I.arrowUR + "</span></div></a>";
      }).join("");
    }
    var feat = $("#featured-grid");
    if (feat) feat.innerHTML = featCards(D.PRODUCTS.filter(function (p) { return p.source === "doc"; }));
    var icons = $("#icons-row");
    if (icons) icons.innerHTML = D.PRODUCTS.map(function (p) {
      var c = p.colors[0];
      return '<a class="icon-item" href="' + r.productUrl(p, c) + '"><span class="icon-item__art">' + r.garment(p, c, "front") + "</span><span>" + r.esc(p.name.replace(/ RAÍZ$/, "")) + "</span></a>";
    }).join("");
  };

  /* Tarjeta editorial con fondo de color (portada y tienda) */
  var FEAT_BG = {};
  function featCards(list) {
    var r = R();
    return list.map(function (p) {
      var c = p.colors[0];
      return '<article class="feat-card">' +
        '<a class="feat-card__media" href="' + r.productUrl(p, c) + '" style="background:' + (FEAT_BG[c] || "#f5f5f5") + '" tabindex="-1" aria-hidden="true">' + r.garment(p, c, "front") + "</a>" +
        '<h3 class="feat-card__name"><a href="' + r.productUrl(p, c) + '">' + r.esc(p.name) + "</a></h3>" +
        '<p class="feat-card__line">' + r.esc((p.tagline || "").replace(/\.$/, "")) + "</p>" +
        '<p class="feat-card__line">' + r.esc(p.compShort || "") + " · " + r.money(p.price) + "</p>" +
        '<a class="feat-card__btn" href="' + r.productUrl(p, c) + '">Ver</a>' +
      "</article>";
    }).join("");
  }

  /* ================================================================ TIENDA */
  PAGES.tienda = function () {
    var r = R(), $ = r.$, $$ = r.$$;
    var grid = $("#shop-grid"), filtersEl = $("#filters"), layout = $(".shop-layout");
    var prices = D.PRODUCTS.map(function (p) { return p.price; });
    var PMIN = Math.floor(Math.min.apply(null, prices) / 5) * 5, PMAX = Math.ceil(Math.max.apply(null, prices) / 5) * 5;

    var q = params();
    var list = function (k) { return (q.get(k) || "").split(",").filter(Boolean); };
    var S = {
      cat: list("categoria"), prac: [], size: list("talla"), color: list("color"),
      min: q.get("min") ? +q.get("min") : PMIN, max: q.get("max") ? +q.get("max") : PMAX,
      isNew: q.get("novedades") === "1", best: q.get("masvendidos") === "1",
      q: q.get("q") || "", sort: q.get("orden") || "destacados"
    };

    function count(fn) { return D.PRODUCTS.filter(fn).length; }

    function renderFilters() {
      var cats = D.CATEGORIES.map(function (c) {
        return '<label class="check"><input type="checkbox" data-f="cat" value="' + c.id + '"' + (S.cat.indexOf(c.id) > -1 ? " checked" : "") + "> " + r.esc(c.name) + '<span class="count">' + count(function (p) { return p.category === c.id; }) + "</span></label>";
      }).join("");
      var pr = D.PRACTICES.map(function (c) {
        return '<label class="check"><input type="checkbox" data-f="prac" value="' + c.id + '"' + (S.prac.indexOf(c.id) > -1 ? " checked" : "") + "> " + r.esc(c.name) + '<span class="count">' + count(function (p) { return p.practices.indexOf(c.id) > -1; }) + "</span></label>";
      }).join("");
      var sizes = D.SIZES.map(function (s) { return '<button type="button" class="size-chip" data-f="size" value="' + s + '" aria-pressed="' + (S.size.indexOf(s) > -1) + '">' + s + "</button>"; }).join("");
      var usedColors = Object.keys(D.COLORS).filter(function (c) { return D.PRODUCTS.some(function (p) { return p.colors.indexOf(c) > -1; }); });
      var colors = usedColors.map(function (c) {
        var col = D.COLORS[c];
        return '<button type="button" class="color-chip" data-f="color" value="' + c + '" aria-pressed="' + (S.color.indexOf(c) > -1) + '"><span class="dot" style="background:' + col.hex + '"></span>' + col.name + "</button>";
      }).join("");

      filtersEl.innerHTML =
        '<div class="filters-sheet-head"><h2>Filtrar</h2><button class="icon-btn" type="button" data-close-filters aria-label="Cerrar filtros">' + r.I.close + "</button></div>" +
        '<div class="filters-body">' +
          '<details class="filter-group" open><summary>Destacados</summary><div class="filter-group__body">' +
            '<label class="switch"><span>Novedades</span><input type="checkbox" data-f="isNew"' + (S.isNew ? " checked" : "") + "></label>" +
            '<label class="switch"><span>Más vendidos <span class="tbd" title="No hay datos de ventas: selección editorial">Provisional</span></span><input type="checkbox" data-f="best"' + (S.best ? " checked" : "") + "></label>" +
          "</div></details>" +
          '<details class="filter-group" open><summary>Categoría</summary><div class="filter-group__body">' + cats + "</div></details>" +
          '<details class="filter-group" open><summary>Precio</summary><div class="filter-group__body price-range">' +
            '<div class="price-range__vals"><span data-pmin>' + r.money(S.min) + "</span><span data-pmax>" + r.money(S.max) + "</span></div>" +
            '<div class="dual-range"><div class="dual-range__track"><div class="dual-range__fill"></div></div>' +
              '<input type="range" min="' + PMIN + '" max="' + PMAX + '" step="1" value="' + S.min + '" data-f="min" aria-label="Precio mínimo">' +
              '<input type="range" min="' + PMIN + '" max="' + PMAX + '" step="1" value="' + S.max + '" data-f="max" aria-label="Precio máximo">' +
            "</div></div></details>" +
          '<details class="filter-group" open><summary>Talla</summary><div class="filter-group__body"><div class="size-chips">' + sizes + '</div><button type="button" class="link-u" data-open-sizeguide style="justify-self:start;margin-top:.4rem">Guía de tallas</button></div></details>' +
          '<details class="filter-group" open><summary>Color</summary><div class="filter-group__body"><div class="color-chips">' + colors + "</div></div></details>" +
          
        "</div>" +
        '<div class="filters-sheet-foot"><button class="btn btn--outline" type="button" data-clear-all>Borrar</button><button class="btn" type="button" data-close-filters data-apply-label>Ver resultados</button></div>';
      updRange();
    }

    function updRange() {
      var fill = $(".dual-range__fill", filtersEl); if (!fill) return;
      fill.style.left = ((S.min - PMIN) / (PMAX - PMIN) * 100) + "%";
      fill.style.right = (100 - (S.max - PMIN) / (PMAX - PMIN) * 100) + "%";
      $("[data-pmin]", filtersEl).textContent = r.money(S.min);
      $("[data-pmax]", filtersEl).textContent = r.money(S.max);
    }

    function apply() {
      var res = (S.q ? r.searchProducts(S.q) : D.PRODUCTS.slice()).filter(function (p) {
        if (S.cat.length && S.cat.indexOf(p.category) < 0) return false;
        if (S.prac.length && !S.prac.some(function (x) { return p.practices.indexOf(x) > -1; })) return false;
        if (S.size.length && !S.size.some(function (s) { return p.sizes.indexOf(s) > -1 && r.stockOf(p, s) > 0; })) return false;
        if (S.color.length && !S.color.some(function (c) { return p.colors.indexOf(c) > -1; })) return false;
        if (p.price < S.min || p.price > S.max) return false;
        if (S.isNew && !p.isNew) return false;
        if (S.best && !p.bestseller) return false;
        return true;
      });
      var sorters = {
        destacados: function (a, b) { return (b.bestseller - a.bestseller) || (b.isNew - a.isNew) || (a.source === "doc" ? -1 : 1); },
        novedades: function (a, b) { return b.added.localeCompare(a.added); },
        "precio-asc": function (a, b) { return a.price - b.price; },
        "precio-desc": function (a, b) { return b.price - a.price; }
      };
      res.sort(sorters[S.sort] || sorters.destacados);

      // título
      var title = "Colección 01";
      var INTRO = {
        "": "Una sola colección de prendas de fibras naturales. Cada pieza sirve para cualquier entrenamiento y para tu día a día: tejidos transpirables, costuras planas que evitan los roces y colores suaves.",
        camisetas: "Camisetas ligeras de tejido orgánico, con caída limpia y costuras planas. Para empezar la clase cómoda y terminarla igual.",
        tops: "Tops con sujeción que acompaña sin apretar, tirantes ajustables y detalles delicados. Para cualquier entrenamiento.",
        "pantalones-leggings": "Con una cintura alta que se adapta a tu cuerpo y a tu movimiento, nuestros leggings destacan por su flexibilidad y su tacto suave. Costuras planas para olvidarte de los roces.",
        monos: "Una sola pieza, cero ajustes durante la clase. Monos de fibras naturales que acompañan cada estiramiento."
      };
      var intro = INTRO[""];
      if (S.cat.length === 1) { title = r.category(S.cat[0]).name; intro = INTRO[S.cat[0]] || intro; }
      else if (S.prac.length === 1 && !S.cat.length) title = "Para " + D.PRACTICES.find(function (x) { return x.id === S.prac[0]; }).name.toLowerCase();
      else if (S.isNew && !S.cat.length) title = "Novedades";
      else if (S.best && !S.cat.length) title = "Más vendidos";
      if (S.q) title = "Resultados para «" + S.q + "»";
      $("#shop-title").textContent = title;
      var ie = $("#shop-intro"); if (ie) ie.textContent = intro;
      var ce = $("#shop-count"); if (ce) ce.textContent = res.length + (res.length === 1 ? " artículo" : " artículos");
      setMeta(title + " | Raíz, ropa deportiva de fibras naturales");
      var bc = $("#bc-current"); if (bc) bc.textContent = S.cat.length === 1 || S.q || S.isNew || S.best || S.prac.length === 1 ? title : "Todo";
      renderFeatured(res);
      if (r.Track) {
        clearTimeout(apply.__t);
        apply.__t = setTimeout(function () {
          r.Track.event("view_item_list", { item_list_name: title, items: res.slice(0, 20).map(function (p, i) { return r.Track.item(p, { index: i }); }) });
          if (S.q) r.Track.event("search", { search_term: S.q });
        }, 800);
      }

      // color preferente en tarjetas si se filtra por color
      grid.innerHTML = res.length ? res.map(function (p) {
        var pref = S.color.find(function (c) { return p.colors.indexOf(c) > -1; });
        return r.card(p, { color: pref });
      }).join("") : '<div class="empty-state" style="grid-column:1/-1">' + r.I.leaf + "<h2>No hay productos con estos filtros</h2><p>Prueba a quitar algún filtro o a ampliar el rango de precio.</p>" + '<button class="btn btn--outline" type="button" data-clear-all>Borrar filtros</button></div>';
      r.bindCards(grid);
      if (!r.reduceMotion) { grid.classList.remove("is-in"); void grid.offsetWidth; grid.classList.add("stagger-in"); requestAnimationFrame(function () { grid.classList.add("is-in"); }); }

      var lbl = $("[data-apply-label]", filtersEl); if (lbl) lbl.textContent = "Ver " + res.length + " resultado" + (res.length === 1 ? "" : "s");

      // chips activos
      var chips = [];
      S.cat.forEach(function (c) { chips.push(["cat", c, r.category(c).name]); });
      S.prac.forEach(function (c) { chips.push(["prac", c, D.PRACTICES.find(function (x) { return x.id === c; }).name]); });
      S.size.forEach(function (c) { chips.push(["size", c, "Talla " + c]); });
      S.color.forEach(function (c) { chips.push(["color", c, D.COLORS[c].name]); });
      if (S.isNew) chips.push(["isNew", "", "Novedades"]);
      if (S.best) chips.push(["best", "", "Más vendidos"]);
      if (S.min > PMIN || S.max < PMAX) chips.push(["price", "", r.money(S.min) + " a " + r.money(S.max)]);
      if (S.q) chips.push(["q", "", "«" + S.q + "»"]);
      $("#active-filters").innerHTML = chips.map(function (c) {
        return '<button type="button" class="chip-x" data-rm="' + c[0] + '" data-v="' + c[1] + '">' + r.esc(c[2]) + " " + r.I.close + "</button>";
      }).join("") + (chips.length > 1 ? '<button type="button" class="chip-x chip-x--clear" data-clear-all>Borrar todo</button>' : "");
      var fc = $("#filter-count"); if (fc) fc.textContent = chips.length ? "(" + chips.length + ")" : "";

      // categoría en pastillas
      $$("[data-cat-pill]").forEach(function (b) {
        var id = b.getAttribute("data-cat-pill");
        b.setAttribute("aria-pressed", String(id ? (S.cat.length === 1 && S.cat[0] === id) : !S.cat.length));
      });

      // URL
      var u = new URLSearchParams();
      if (S.cat.length) u.set("categoria", S.cat.join(","));
      if (S.prac.length) u.set("practica", S.prac.join(","));
      if (S.size.length) u.set("talla", S.size.join(","));
      if (S.color.length) u.set("color", S.color.join(","));
      if (S.min > PMIN) u.set("min", S.min);
      if (S.max < PMAX) u.set("max", S.max);
      if (S.isNew) u.set("novedades", "1");
      if (S.best) u.set("masvendidos", "1");
      if (S.q) u.set("q", S.q);
      if (S.sort !== "destacados") u.set("orden", S.sort);
      var qs = u.toString();
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
    }

    function toggleIn(arr, v) { var i = arr.indexOf(v); if (i > -1) arr.splice(i, 1); else arr.push(v); }

    function renderFeatured(res) {
      var rail = $("#feat-rail"); if (!rail) return;
      var src = res.length ? res : D.PRODUCTS;
      rail.innerHTML = featCards(src.slice().sort(function (a, b) { return (b.bestseller - a.bestseller) || (b.isNew - a.isNew); }).slice(0, 8));
      rail.scrollLeft = 0;
    }
    var nextBtn = $("[data-feat-next]");
    if (nextBtn) nextBtn.addEventListener("click", function () {
      var rail = $("#feat-rail"), step = rail.clientWidth * 0.8;
      if (rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4) rail.scrollTo({ left: 0, behavior: "smooth" });
      else rail.scrollBy({ left: step, behavior: r.reduceMotion ? "auto" : "smooth" });
    });
    var top = $("[data-to-top]");
    if (top) top.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: r.reduceMotion ? "auto" : "smooth" }); var h = $("#shop-title"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } });

    // pastillas de categoría (si existen en la página)
    var pills = $("#cat-pills");
    if (pills) {
      pills.innerHTML = '<button class="cat-pill" type="button" data-cat-pill="" aria-pressed="false"><span class="cat-pill__thumb">' + r.I.leaf.replace("<svg", '<svg style="width:18px;height:18px;color:var(--forest)"') + "</span>Todo</button>" +
        D.CATEGORIES.map(function (c) {
          return '<button class="cat-pill" type="button" data-cat-pill="' + c.id + '" aria-pressed="false"><span class="cat-pill__thumb">' + window.RAIZ_GARMENTS.render(c.garment, r.color(c.color), { view: "front", label: "" }) + "</span>" + r.esc(c.name) + "</button>";
        }).join("");
      pills.addEventListener("click", function (e) {
        var b = e.target.closest("[data-cat-pill]"); if (!b) return;
        var id = b.getAttribute("data-cat-pill");
        S.cat = id ? [id] : [];
        renderFilters(); apply();
      });
    }

    renderFilters();
    apply();

    filtersEl.addEventListener("change", function (e) {
      var t = e.target, f = t.getAttribute("data-f"); if (!f) return;
      if (f === "cat" || f === "prac") toggleIn(S[f], t.value);
      if (f === "isNew") S.isNew = t.checked;
      if (f === "best") S.best = t.checked;
      apply();
    });
    filtersEl.addEventListener("input", function (e) {
      var t = e.target, f = t.getAttribute("data-f");
      if (f === "min") { S.min = Math.min(+t.value, S.max - 5); t.value = S.min; updRange(); apply(); }
      if (f === "max") { S.max = Math.max(+t.value, S.min + 5); t.value = S.max; updRange(); apply(); }
    });
    filtersEl.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-f]");
      if (b) {
        var f = b.getAttribute("data-f");
        toggleIn(S[f], b.value);
        b.setAttribute("aria-pressed", String(S[f].indexOf(b.value) > -1));
        apply();
      }
    });

    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-clear-all]")) {
        S.cat = []; S.prac = []; S.size = []; S.color = []; S.min = PMIN; S.max = PMAX; S.isNew = false; S.best = false; S.q = "";
        renderFilters(); apply(); return;
      }
      var rm = e.target.closest("[data-rm]");
      if (rm) {
        var k = rm.getAttribute("data-rm"), v = rm.getAttribute("data-v");
        if (k === "price") { S.min = PMIN; S.max = PMAX; }
        else if (k === "isNew") S.isNew = false;
        else if (k === "best") S.best = false;
        else if (k === "q") S.q = "";
        else toggleIn(S[k], v);
        renderFilters(); apply(); return;
      }
      if (e.target.closest("[data-toggle-filters]")) {
        if (window.matchMedia("(max-width: 1024px)").matches) openSheet();
        else {
          var hidden = layout.classList.toggle("filters-hidden");
          $("[data-toggle-filters] .lbl").textContent = hidden ? "Mostrar filtros" : "Ocultar filtros";
          $("[data-toggle-filters]").setAttribute("aria-expanded", String(!hidden));
        }
      }
      if (e.target.closest("[data-close-filters]")) closeSheet();
    });

    var sc = document.querySelector("[data-scrim]");
    function openSheet() { filtersEl.classList.add("is-open"); sc.classList.add("is-visible"); document.body.classList.add("is-locked"); var b = filtersEl.querySelector("button"); if (b) b.focus(); }
    function closeSheet() { filtersEl.classList.remove("is-open"); sc.classList.remove("is-visible"); document.body.classList.remove("is-locked"); }
    sc.addEventListener("click", closeSheet);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && filtersEl.classList.contains("is-open")) closeSheet(); });

    var sel = $("#sort");
    sel.value = S.sort;
    sel.addEventListener("change", function () { S.sort = sel.value; apply(); });
  };

  /* ============================================================ PRODUCTO */
  PAGES.producto = function () {
    var r = R(), $ = r.$, $$ = r.$$;
    var q = params(), p = r.product(q.get("id"));
    var root = $("#pdp");
    if (!p) {
      root.innerHTML = '<div class="empty-state" style="grid-column:1/-1;padding:6rem 1rem">' + r.I.leaf + "<h1 class=\"h-section\">Producto no encontrado</h1><p>Puede que el enlace haya cambiado.</p><a class=\"btn\" href=\"tienda.html\">Volver a la tienda " + r.I.arrow + "</a></div>";
      setMeta("Producto no encontrado | Raíz");
      return;
    }
    var colorId = p.colors.indexOf(q.get("color")) > -1 ? q.get("color") : p.colors[0];
    var size = null;
    var cat = r.category(p.category);
    var PHOTO = {
      calm: "Practicante meditando en esterilla", warrior: "Postura de guerrero en estudio luminoso", studio: "Postura de yoga con top deportivo",
      arches: "Equilibrio invertido bajo arcos blancos", olive: "Postura de yoga con leggings salvia", move: "Leggings en movimiento",
      horizon: "Momento de calma frente al horizonte", hero: "Práctica sentada sobre esterilla", summit: "Postura del árbol en la montaña"
    };

    var T = window.RAIZ_I18N ? window.RAIZ_I18N.t : function (x) { return x; };
    setMeta(p.name + " · " + r.money(p.price) + " | Raíz", (T(p.tagline) + " " + T(p.description)).slice(0, 160), "/producto?id=" + encodeURIComponent(p.id));
    $("#bc-cat").innerHTML = '<a href="tienda.html?categoria=' + cat.id + '">' + r.esc(cat.name) + "</a>";
    $("#bc-current").textContent = p.name;

    function slides() {
      return [
        { html: r.garment(p, colorId, "front"), label: "Vista delantera" },
        { html: r.garment(p, colorId, "back"), label: "Vista trasera" },
        { html: r.garment(p, colorId, "detail"), label: "Detalle del tejido" },
        { html: '<img src="assets/img/' + p.lifestyle + '-1600.webp" srcset="assets/img/' + p.lifestyle + "-800.webp 800w, assets/img/" + p.lifestyle + '-1600.webp 1600w" sizes="(max-width:1024px) 100vw, 55vw" alt="' + r.esc(PHOTO[p.lifestyle] || "Fotografía de ambiente") + '" loading="lazy" class="img-fade" onload="this.classList.add(\'is-loaded\')">', label: "Ambiente", note: "Foto de ambiente provisional" }
      ];
    }

    function renderGallery() {
      var s = slides(), th = slides(); // cada copia con sus propios ids internos
      $("#gallery").innerHTML =
        '<div class="gallery__thumbs" role="tablist" aria-label="Imágenes del producto">' + th.map(function (x, i) {
          return '<button type="button" role="tab" aria-label="' + x.label + '" aria-current="' + (i === 0) + '" data-thumb="' + i + '">' + x.html + "</button>";
        }).join("") + "</div>" +
        '<div class="gallery__main"><div class="gallery__slides" id="slides" tabindex="0" aria-label="Galería, desliza para ver más">' + s.map(function (x, i) {
          return '<figure class="gallery__slide" style="margin:0" data-slide="' + i + '" aria-label="' + x.label + '">' + x.html + (x.note ? '<figcaption class="photo-note">' + x.note + "</figcaption>" : "") + "</figure>";
        }).join("") + "</div>" +
        '<div class="gallery__arrows"><button type="button" data-gal="-1" aria-label="Imagen anterior">' + r.I.chevL + '</button><button type="button" data-gal="1" aria-label="Imagen siguiente">' + r.I.chevR + "</button></div>" +
        '<div class="gallery__dots" aria-hidden="true">' + s.map(function (x, i) { return "<span" + (i === 0 ? ' class="is-active"' : "") + "></span>"; }).join("") + "</div>" +
        "</div>";
      var sl = $("#slides"), cur = 0;
      function go(i) { i = Math.max(0, Math.min(s.length - 1, i)); sl.scrollTo({ left: i * sl.clientWidth, behavior: r.reduceMotion ? "auto" : "smooth" }); }
      sl.addEventListener("scroll", function () {
        var i = Math.round(sl.scrollLeft / sl.clientWidth);
        if (i === cur) return; cur = i;
        $$("[data-thumb]").forEach(function (b, j) { b.setAttribute("aria-current", String(j === i)); });
        $$(".gallery__dots span").forEach(function (d, j) { d.classList.toggle("is-active", j === i); });
      }, { passive: true });
      $("#gallery").addEventListener("click", function (e) {
        var t = e.target.closest("[data-thumb]"); if (t) go(+t.getAttribute("data-thumb"));
        var g = e.target.closest("[data-gal]"); if (g) go(cur + +g.getAttribute("data-gal"));
        var f = e.target.closest(".gallery__slide"); if (f && !g) openLightbox(+f.getAttribute("data-slide"));
      });
      sl.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") go(cur + 1); if (e.key === "ArrowLeft") go(cur - 1); });
    }

    function openLightbox(i) {
      var lb = $("#lightbox"), s = slides();
      lb.innerHTML = '<div class="lightbox__img">' + s[i].html + '</div><button class="icon-btn lightbox__close" type="button" aria-label="Cerrar imagen ampliada">' + r.I.close + "</button>";
      lb.classList.add("is-open"); document.body.classList.add("is-locked");
      var close = function () { lb.classList.remove("is-open"); document.body.classList.remove("is-locked"); document.removeEventListener("keydown", esc); };
      var esc = function (e) { if (e.key === "Escape") close(); };
      lb.querySelector("button").addEventListener("click", close); lb.querySelector("button").focus();
      lb.addEventListener("click", function (e) { if (e.target === lb || e.target.classList.contains("lightbox__img")) close(); }, { once: true });
      document.addEventListener("keydown", esc);
    }

    function availability() {
      if (!size) {
        var total = p.sizes.reduce(function (a, s) { return a + r.stockOf(p, s); }, 0);
        return '<p class="availability"><i></i>' + (total > 0 ? "Disponible en varias tallas" : "Agotado") + ' <span class="tbd">Stock provisional</span></p>';
      }
      var n = r.stockOf(p, size);
      if (n <= 0) return '<p class="availability out"><i></i>Talla ' + size + " agotada</p>";
      if (n <= 3) return '<p class="availability low"><i></i>Últimas unidades en talla ' + size + ' <span class="tbd">Stock provisional</span></p>';
      return '<p class="availability"><i></i>En stock en talla ' + size + ' <span class="tbd">Stock provisional</span></p>';
    }

    var sh = CFG.shipping;
    function certList() { return (p.certs || []).map(function (id) { return D.CERTS.find(function (c) { return c.id === id; }); }).filter(Boolean); }
    function certBlock() {
      var cs = certList(); if (!cs.length) return "";
      return '<div class="certs"><strong class="certs__title">Certificaciones de calidad</strong>' + cs.map(function (c) {
        return '<div class="cert"><span class="cert__seal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 2.8l2.2 1.6 2.7-.2.9 2.6 2.2 1.6-.9 2.6.9 2.6-2.2 1.6-.9 2.6-2.7-.2L12 21.2l-2.2-1.6-2.7.2-.9-2.6-2.2-1.6.9-2.6-.9-2.6 2.2-1.6.9-2.6 2.7.2z" stroke-linejoin="round"/><path d="m8.8 12.2 2.2 2.2 4.2-4.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="cert__body"><b>' + r.esc(c.name) + '</b><small>' + r.esc(c.desc) + '</small>' +
          (c.license ? '<small>Licencia ' + r.esc(c.license) + "</small>" : '<span class="tbd">Nº de licencia pendiente</span>') + "</span></div>";
      }).join("") + "</div>";
    }
    function compBlock() {
      var rows = (p.composition || []).map(function (c) {
        var known = typeof c.pct === "number";
        return '<div class="comp__row"><div class="comp__label"><span>' + r.esc(c.fiber) + "</span><span>" + (known ? c.pct + " %" : '<span class="tbd">% pendiente</span>') + "</span></div>" +
          '<div class="comp__bar' + (known ? "" : " is-pending") + '"><i data-w="' + (known ? c.pct : 0) + '"></i></div>' +
          (c.note ? '<p class="comp__note">' + r.esc(c.note) + "</p>" : "") + "</div>";
      }).join("");
      return '<section class="comp" aria-label="Composición del material">' +
        '<div class="comp__head"><strong>Composición</strong><button type="button" class="link-u" data-open-comp style="font-size:var(--fs-xs)">Ver detalle</button></div>' +
        rows +
        '<p class="comp__note"><strong>Material previsto:</strong> ' + r.esc(p.material) + "</p>" +
        certBlock() +
        '<div class="comp__facts">' + p.features.map(function (f) { return '<span class="pill pill--leaf">' + r.esc(f) + "</span>"; }).join("") + "</div>" +
        "</section>";
    }
    function animateComp() {
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        $$(".comp__bar i").forEach(function (i) { i.style.width = i.getAttribute("data-w") + "%"; });
      }); });
    }
    function renderInfo() {
      var fav = r.Favs.has(p.id), col = r.color(colorId);
      $("#pdp-info").innerHTML =
        '<div class="pdp-info__head">' +
          '<div style="display:flex;gap:.4rem;flex-wrap:wrap">' + (p.isNew ? '<span class="pill pill--leaf">Novedad</span>' : "") + (p.bestseller ? '<span class="pill pill--outline">Más vendido</span>' : "") + (p.source === "provisional" ? '<span class="tbd">Propuesta provisional · no incluida en el documento</span>' : '<span class="pill pill--outline">Colección 01</span>') + "</div>" +
          "<h1>" + r.esc(p.name) + "</h1>" +
          '<p class="muted">' + r.esc(cat.name) + " · " + r.esc(p.group) + "</p>" +
        "</div>" +
        '<p class="pdp-price">' + r.money(p.price) + ' <small>IVA incluido <span class="tbd">Precio provisional</span></small></p>' +
        '<p class="pdp-desc"><em class="serif-em" style="font-size:1.15em;color:var(--ink)">' + r.esc(p.tagline) + "</em> " + r.esc(p.description) + " " + (certList().length ? "Certificada " + certList().map(function (c) { return c.name; }).join(" y ") + "." : "") + "</p>" +
        compBlock() +
        '<div><div class="opt-label">Color <span data-color-name>' + col.name + "</span></div>" +
          '<div class="color-opts" role="radiogroup" aria-label="Color">' + p.colors.map(function (c) {
            return '<button type="button" class="color-opt" role="radio" data-color-opt="' + c + '" aria-checked="' + (c === colorId) + '" aria-pressed="' + (c === colorId) + '" aria-label="' + r.color(c).name + '">' + r.garment(p, c, "front") + "</button>";
          }).join("") + "</div></div>" +
        '<div><div class="opt-label">Selecciona tu talla <button type="button" data-open-sizeguide>' + "Guía de tallas</button></div>" +
          '<div class="size-grid" role="radiogroup" aria-label="Talla">' + p.sizes.map(function (s) {
            var n = r.stockOf(p, s);
            return '<button type="button" class="size-btn" role="radio" data-size="' + s + '" aria-checked="' + (s === size) + '" aria-pressed="' + (s === size) + '"' + (n <= 0 ? ' disabled aria-label="Talla ' + s + ' agotada"' : ' aria-label="Talla ' + s + (n <= 3 ? ', últimas unidades' : '') + '"') + ">" + s + (n > 0 && n <= 3 ? '<i class="low" aria-hidden="true"></i>' : "") + "</button>";
          }).join("") + "</div>" +
          '<p class="size-error" id="size-error" role="alert">Selecciona una talla para continuar.</p>' +
        "</div>" +
        '<div id="avail">' + availability() + "</div>" +
        '<div class="pdp-actions">' +
          '<button class="btn btn--block" type="button" id="add-to-cart">Añadir al carrito ' + r.I.arrow + "</button>" +
          '<button class="btn btn--outline btn--block fav-btn" type="button" data-fav="' + p.id + '" aria-pressed="' + fav + '"><span data-fav-label>' + (fav ? "Guardado en favoritos" : "Añadir a favoritos") + "</span> " + r.I.heart.replace("<svg", '<svg width="18" height="18"') + "</button>" +
        "</div>" +
        '<div class="pdp-perks">' +
          "<div>" + r.I.truck + "<span><strong>Envío gratis desde " + r.money(sh.freeFrom) + "</strong> · Estándar " + r.money(sh.standard) + ' <span class="tbd">Provisional</span></span></div>' +
          "<div>" + r.I.return + '<span><strong>Devoluciones</strong> · Condiciones <a href="envios.html" style="text-decoration:underline">pendientes de definir</a></span></div>' +
          "<div>" + r.I.box + "<span><strong>Packaging sostenible</strong> · " + r.esc(p.packaging) + "</span></div>" +
        "</div>" +
        '<div class="accordion">' +
          '<details open><summary>Descripción y uso <span class="plus"></span></summary><div class="accordion__body"><p>' + r.esc(p.description) + "</p>" +
            '<dl class="spec"><dt>Pensado para</dt><dd>' + r.esc(p.audience) + "</dd><dt>Características</dt><dd>" + p.features.join(" · ") + "</dd></dl></div></details>" +
          '<details><summary>Materiales y composición <span class="plus"></span></summary><div class="accordion__body"><dl class="spec"><dt>Material previsto</dt><dd>' + r.esc(p.material) + "</dd><dt>Composición</dt><dd>" + (p.composition || []).map(function (c) { return r.esc(c.fiber) + ": " + (typeof c.pct === "number" ? c.pct + " %" : '<mark class="pending">% pendiente</mark>'); }).join("<br>") + "</dd><dt>Certificaciones</dt><dd>" + certList().map(function (c) { return r.esc(c.name) + " (" + (c.license ? "licencia " + r.esc(c.license) : '<mark class=\"pending\">nº de licencia pendiente</mark>') + ")"; }).join("<br>") + "</dd><dt>Fabricación</dt><dd><mark class=\"pending\">Pendiente: origen y taller</mark></dd></dl>" +
            (p.skinNote ? "<p>" + r.esc(p.skinNote) + "</p>" : "") +
            "<p>En Raíz seleccionamos los materiales teniendo en cuenta criterios de calidad, comodidad y sostenibilidad, y nos comprometemos a informar con transparencia de la composición de cada prenda.</p></div></details>" +
          '<details><summary>Diseño y ajuste <span class="plus"></span></summary><div class="accordion__body"><p>' + r.esc(p.design) + '</p><p>¿Dudas con la talla? Consulta la <button type="button" data-open-sizeguide style="text-decoration:underline">guía de tallas</button>.</p></div></details>' +
          '<details><summary>Packaging <span class="plus"></span></summary><div class="accordion__body"><p>' + r.esc(p.packaging) + "</p><p>" + r.esc(D.PACKAGING_NOTE) + "</p></div></details>" +
          '<details><summary>Envíos y devoluciones <span class="plus"></span></summary><div class="accordion__body"><p>Envío estándar ' + r.money(sh.standard) + " · gratis a partir de " + r.money(sh.freeFrom) + " · exprés " + r.money(sh.express) + '. <span class="tbd">Tarifas provisionales</span></p><p>Plazos de entrega y política de devoluciones <mark class="pending">pendientes de definir</mark>. Consulta <a class="link-u" href="envios.html">Envíos y devoluciones</a>.</p></div></details>' +
          '<details><summary>Cuidados <span class="plus"></span></summary><div class="accordion__body"><p><mark class="pending">Pendiente: instrucciones de lavado y cuidado de cada tejido.</mark></p></div></details>' +
        "</div>";

      $("#sticky-atc").innerHTML = '<div class="sticky-atc__info"><strong>' + r.esc(p.name) + "</strong><span>" + r.money(p.price) + " · " + r.esc(col.name) + (size ? " · " + size : "") + '</span></div><button class="btn btn--sm" type="button" data-sticky-add>Añadir</button>';
    }

    function setColor(c) {
      colorId = c;
      var u = new URL(location.href); u.searchParams.set("color", c); history.replaceState(null, "", u);
      renderGallery(); renderInfo(); animateComp();
    }

    function addToCart() {
      if (!size) {
        var er = $("#size-error"); er.classList.remove("is-visible"); void er.offsetWidth; er.classList.add("is-visible");
        $(".size-grid").scrollIntoView({ behavior: r.reduceMotion ? "auto" : "smooth", block: "center" });
        var first = $(".size-btn:not([disabled])"); if (first) first.focus({ preventScroll: true });
        return;
      }
      if (r.Cart.add(p.id, colorId, size, 1)) {
        r.bump("[data-cart-count]");
        r.openCart();
      }
    }

    renderGallery();
    renderInfo();
    animateComp();

    root.addEventListener("click", function (e) {
      var c = e.target.closest("[data-color-opt]"); if (c) { setColor(c.getAttribute("data-color-opt")); return; }
      var s = e.target.closest("[data-size]");
      if (s && !s.disabled) {
        size = s.getAttribute("data-size");
        $$("[data-size]").forEach(function (b) { var on = b === s; b.setAttribute("aria-pressed", String(on)); b.setAttribute("aria-checked", String(on)); });
        $("#size-error").classList.remove("is-visible");
        $("#avail").innerHTML = availability();
        var info = $(".sticky-atc__info span"); if (info) info.textContent = r.money(p.price) + " · " + r.color(colorId).name + " · " + size;
        return;
      }
      if (e.target.closest("#add-to-cart")) { addToCart(); return; }
      if (e.target.closest("[data-open-comp]")) {
        var det = $$(".accordion details")[1]; det.open = true;
        det.scrollIntoView({ behavior: r.reduceMotion ? "auto" : "smooth", block: "center" }); return;
      }
      var f = e.target.closest("[data-fav]");
      if (f && !f.classList.contains("card__fav")) {
        r.toggleFav(p, f);
        var on = r.Favs.has(p.id); var l = $("[data-fav-label]"); if (l) l.textContent = on ? "Guardado en favoritos" : "Añadir a favoritos";
      }
    });
    $("#sticky-atc").addEventListener("click", function (e) { if (e.target.closest("[data-sticky-add]")) addToCart(); });

    // barra fija en móvil
    var sticky = $("#sticky-atc");
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) {
        var btn = $("#add-to-cart");
        var past = !en[0].isIntersecting && en[0].boundingClientRect.top < 0;
        sticky.classList.toggle("is-visible", past);
      }).observe($(".pdp-actions"));
    }

    // relacionados
    var rel = D.PRODUCTS.filter(function (x) { return x.id !== p.id; }).map(function (x) {
      var score = (x.category === p.category ? 3 : 0) + x.practices.filter(function (y) { return p.practices.indexOf(y) > -1; }).length;
      return { x: x, s: score };
    }).sort(function (a, b) { return b.s - a.s; }).slice(0, 6).map(function (o) { return o.x; });
    $("#related").innerHTML = rel.map(function (x) { return r.card(x); }).join("");

    // datos estructurados
    var ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.textContent = JSON.stringify({
      "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.description, brand: { "@type": "Brand", name: "Raíz" },
      category: cat.name, material: p.material, color: p.colors.map(function (c) { return r.color(c).name; }).join(", "), sku: p.id,
      url: location.origin + "/producto?id=" + p.id,
      offers: { "@type": "Offer", priceCurrency: "EUR", price: p.price.toFixed(2), availability: "https://schema.org/PreOrder", url: location.origin + "/producto?id=" + p.id }
    });
    document.head.appendChild(ld);
    var bl = document.createElement("script");
    bl.type = "application/ld+json";
    bl.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Inicio", item: location.origin + "/" },
      { "@type": "ListItem", position: 2, name: "Tienda", item: location.origin + "/tienda" },
      { "@type": "ListItem", position: 3, name: cat.name, item: location.origin + "/tienda?categoria=" + cat.id },
      { "@type": "ListItem", position: 4, name: p.name }
    ] });
    document.head.appendChild(bl);
    r.Track.event("view_item", { currency: "EUR", value: p.price, items: [r.Track.item(p)] });
  };

  /* ============================================================= CARRITO */
  PAGES.carrito = function () {
    var r = R(), $ = r.$;
    var wrap = $("#cart-page");
    function render() {
      var items = r.Cart.items(), t = r.Cart.totals(), sh = CFG.shipping;
      $("#cart-title").innerHTML = "Carrito <small>(" + t.count + ")</small>";
      if (!items.length) {
        wrap.innerHTML = '<div class="empty-state" style="grid-column:1/-1">' + r.I.bag + "<h2>Tu carrito está vacío</h2><p>Cuando añadas prendas aparecerán aquí.</p>" +
          '<a class="btn" href="tienda.html">Descubrir la colección ' + r.I.arrow + "</a></div>";
        var s = $("#cart-suggest"); if (s) { s.hidden = false; }
        return;
      }
      wrap.innerHTML =
        '<div><div style="margin-bottom:1.5rem">' + r.shipProgress(t) + '</div><div id="cart-lines">' + items.map(function (it) { return r.lineItem(it); }).join("") + "</div>" +
          '<a class="link-u" href="tienda.html" style="margin-top:1.75rem">' + r.I.chevL.replace("<svg", '<svg width="16" height="16"') + " Seguir comprando</a></div>" +
        '<aside class="summary" aria-labelledby="sum-title"><h2 id="sum-title">Resumen</h2>' +
          '<div class="summary__row"><span>Subtotal</span><span>' + r.money(t.subtotal) + "</span></div>" +
          '<div class="summary__row"><span>Gastos de envío estimados <span class="tbd">Provisional</span></span><span>' + (t.shipping ? r.money(t.shipping) : "Gratis") + "</span></div>" +
          '<p class="muted small">Envío estándar a ' + r.esc(sh.zone) + ": " + r.money(sh.standard) + ", gratis desde " + r.money(sh.freeFrom) + ". Puedes elegir envío exprés en el siguiente paso.</p>" +
          '<div class="summary__row summary__row--total"><span>Total</span><span>' + r.money(t.total) + "</span></div>" +
          '<p class="muted small" style="margin-top:-.5rem">IVA incluido</p>' +
          '<a class="btn btn--block" href="checkout.html">Tramitar pedido ' + r.I.arrow + "</a>" +
          '<div class="summary__pay" aria-label="Métodos de pago previstos"><span class="pay-chip pay-chip--light">VISA</span><span class="pay-chip pay-chip--light">Mastercard</span><span class="pay-chip pay-chip--light">PayPal</span><span class="pay-chip pay-chip--light"> Pay</span></div>' +
          '<p class="muted small" style="text-align:center">' + r.I.lock.replace("<svg", '<svg width="14" height="14" style="display:inline;vertical-align:-2px"') + " Pago seguro disponible al conectar la pasarela</p>" +
        "</aside>";
      var s2 = $("#cart-suggest"); if (s2) s2.hidden = false;
    }
    render();
    r.bindLines(wrap, render);
    document.addEventListener("raiz:cart", render);
    var sg = $("#suggest-rail");
    if (sg) { sg.innerHTML = D.PRODUCTS.filter(function (p) { return p.bestseller || p.isNew; }).map(function (p) { return r.card(p); }).join(""); }
  };

  /* ============================================================ CHECKOUT */
  PAGES.checkout = function () {
    var r = R(), $ = r.$, $$ = r.$$;
    var form = $("#checkout-form"), sumEl = $("#co-summary");
    var sh = CFG.shipping;

    function method() { var m = form.querySelector('input[name="envio"]:checked'); return m ? m.value : "standard"; }
    (function () {
      var items = r.Cart.items(); if (!items.length) return;
      r.Track.event("begin_checkout", { currency: "EUR", value: r.Cart.totals().subtotal, items: items.map(function (it) { return r.Track.item(r.product(it.id), { item_variant: it.color + " / " + it.size, quantity: it.qty }); }) });
    })();

    function renderSummary() {
      var items = r.Cart.items(), t = r.Cart.totals(method());
      if (!items.length) {
        $("#checkout-wrap").innerHTML = '<div class="empty-state">' + r.I.bag + '<h2>No hay productos en tu carrito</h2><p>Añade alguna prenda para continuar con el pedido.</p><a class="btn" href="tienda.html">Ir a la tienda ' + r.I.arrow + "</a></div>";
        return;
      }
      sumEl.innerHTML = '<h2>Tu pedido</h2><div class="summary-items">' + items.map(function (it) {
        var p = r.product(it.id);
        return '<div class="summary-item"><div class="summary-item__img">' + r.garment(p, it.color, "front") + '<span class="badge-count is-visible summary-item__qty">' + it.qty + "</span></div><div><strong>" + r.esc(p.name) + '</strong><div class="muted">' + r.color(it.color).name + " · " + it.size + "</div></div><strong>" + r.money(p.price * it.qty) + "</strong></div>";
      }).join("") + "</div>" +
        '<div class="summary__row" style="border-top:1px solid var(--line-strong);padding-top:1rem"><span>Subtotal</span><span>' + r.money(t.subtotal) + "</span></div>" +
        '<div class="summary__row"><span>Envío ' + (method() === "express" ? "exprés" : "estándar") + ' <span class="tbd">Provisional</span></span><span>' + (t.shipping ? r.money(t.shipping) : "Gratis") + "</span></div>" +
        '<div class="summary__row summary__row--total"><span>Total</span><span>' + r.money(t.total) + '</span></div><p class="muted small" style="margin-top:-.5rem">IVA incluido</p>' +
        '<a class="link-u" href="carrito.html">Editar carrito</a>';
      $("#std-price").textContent = t.subtotal >= sh.freeFrom ? "Gratis" : r.money(sh.standard);
      $("#exp-price").textContent = r.money(sh.express);
      var pb = $("#pay-btn-total"); if (pb) pb.textContent = r.money(t.total);
    }

    if (!r.Cart.items().length) { renderSummary(); return; }
    renderSummary();
    document.addEventListener("raiz:cart", renderSummary);
    form.addEventListener("change", function (e) {
      if (e.target.name === "envio") renderSummary();
      if (e.target.name === "pago") {
        $$("[data-pay-panel]").forEach(function (pnl) { pnl.hidden = pnl.getAttribute("data-pay-panel") !== e.target.value; });
      }
    });

    var rules = {
      email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || "Introduce un email válido"; },
      nombre: function (v) { return v.trim().length > 1 || "Introduce tu nombre"; },
      apellidos: function (v) { return v.trim().length > 1 || "Introduce tus apellidos"; },
      direccion: function (v) { return v.trim().length > 4 || "Introduce la dirección"; },
      cp: function (v) { return /^(0[1-9]|[1-4]\d|5[0-2])\d{3}$/.test(v.trim()) || "Código postal español de 5 cifras"; },
      ciudad: function (v) { return v.trim().length > 1 || "Introduce la ciudad"; },
      provincia: function (v) { return v.trim().length > 1 || "Introduce la provincia"; },
      telefono: function (v) { return /^(\+34\s?)?[6789]\d{2}\s?\d{3}\s?\d{3}$/.test(v.trim()) || "Teléfono español de 9 cifras"; }
    };
    function validate(field) {
      var fn = rules[field.name]; if (!fn) return true;
      var res = fn(field.value), wrap = field.closest(".field");
      var ok = res === true;
      wrap.classList.toggle("has-error", !ok);
      field.setAttribute("aria-invalid", String(!ok));
      var er = wrap.querySelector(".field__error"); if (er) er.textContent = ok ? "" : res;
      return ok;
    }
    form.addEventListener("blur", function (e) { if (e.target.name && rules[e.target.name] && e.target.value) validate(e.target); }, true);
    form.addEventListener("input", function (e) { if (e.target.closest(".field.has-error")) validate(e.target); });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = Object.keys(rules).map(function (n) { return form.elements[n]; }).filter(function (f) { return !validate(f); });
      var terms = form.elements.acepto, tl = terms.closest(".checkbox-line");
      tl.classList.toggle("has-error", !terms.checked);
      if (bad.length) { bad[0].focus(); bad[0].scrollIntoView({ block: "center", behavior: r.reduceMotion ? "auto" : "smooth" }); return; }
      if (!terms.checked) { terms.focus(); return; }
      // Paso de revisión: NO se procesa ningún pago ni se crea ningún pedido.
      var f = form.elements;
      var t = r.Cart.totals(method());
      var pay = { card: "Tarjeta de crédito o débito", paypal: "PayPal", applepay: "Apple Pay" }[form.querySelector('input[name="pago"]:checked').value];
      $$(".checkout-steps li").forEach(function (li, i) { li.classList.toggle("is-done", i < 2); li.classList.toggle("is-active", i === 2); });
      $("#review").hidden = false;
      $("#review").innerHTML =
        '<h2>Revisión del pedido</h2>' +
        '<dl class="spec"><dt>Contacto</dt><dd>' + r.esc(f.email.value) + " · " + r.esc(f.telefono.value) + "</dd>" +
        "<dt>Envío a</dt><dd>" + r.esc(f.nombre.value + " " + f.apellidos.value) + "<br>" + r.esc(f.direccion.value) + (f.direccion2.value ? ", " + r.esc(f.direccion2.value) : "") + "<br>" + r.esc(f.cp.value + " " + f.ciudad.value + " (" + f.provincia.value + ")") + ", España</dd>" +
        "<dt>Método de envío</dt><dd>" + (method() === "express" ? "Exprés" : "Estándar") + " · " + (t.shipping ? r.money(t.shipping) : "Gratis") + "</dd>" +
        "<dt>Pago</dt><dd>" + pay + "</dd><dt>Total</dt><dd><strong>" + r.money(t.total) + "</strong></dd></dl>" +
        '<div class="tbd-block"><strong>Pasarela de pago no conectada.</strong> La tienda aún no tiene un proveedor de pago configurado, así que <strong>no se puede completar la compra</strong>: no se ha realizado ningún cargo ni se ha creado ningún pedido. Tus datos no se han enviado a ningún servidor.</div>' +
        '<button class="btn btn--block" type="button" disabled aria-disabled="true">' + r.I.lock.replace("<svg", '<svg width="18" height="18"') + " Pagar " + r.money(t.total) + " (pendiente de pasarela)</button>";
      $("#review").scrollIntoView({ behavior: r.reduceMotion ? "auto" : "smooth", block: "start" });
    });
  };

  /* =========================================================== FAVORITOS */
  PAGES.favoritos = function () {
    var r = R(), $ = r.$;
    function render() {
      var l = r.Favs.list().map(r.product);
      $("#fav-title").innerHTML = "Favoritos <small>(" + l.length + ")</small>";
      var g = $("#fav-grid");
      g.innerHTML = l.length ? l.map(function (p) { return r.card(p); }).join("") :
        '<div class="empty-state" style="grid-column:1/-1">' + r.I.heart + "<h2>Aún no tienes favoritos</h2><p>Pulsa el corazón en cualquier prenda para guardarla aquí.</p><a class=\"btn\" href=\"tienda.html\">Explorar la tienda " + r.I.arrow + "</a></div>";
      r.bindCards(g);
    }
    render();
    document.addEventListener("raiz:favs", function () { setTimeout(render, 250); });
  };

  /* ================================================================= FAQ */
  PAGES.faq = function () {
    var r = R(), $ = r.$, $$ = r.$$;
    var inp = $("#faq-q"); if (!inp) return;
    inp.addEventListener("input", function () {
      var q = r.norm(inp.value).trim(), any = false;
      $$(".faq-group").forEach(function (g) {
        var vis = 0;
        $$("details", g).forEach(function (d) {
          var ok = !q || r.norm(d.textContent).indexOf(q) > -1;
          d.hidden = !ok; if (ok) vis++;
          if (q && ok) d.open = true;
        });
        g.hidden = !vis; if (vis) any = true;
      });
      $("#faq-empty").hidden = any;
    });
  };

  /* ============================================================ CONTACTO */
  PAGES.contacto = function () {
    var r = R(), $ = r.$;
    var f = $("#contact-form"); if (!f) return;
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var ok = true;
      [["nombre", function (v) { return v.trim().length > 1; }], ["email", function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }], ["mensaje", function (v) { return v.trim().length > 9; }]].forEach(function (x) {
        var el = f.elements[x[0]], good = x[1](el.value);
        el.closest(".field").classList.toggle("has-error", !good); el.setAttribute("aria-invalid", String(!good));
        if (!good && ok) { el.focus(); ok = false; }
      });
      var c = f.elements.privacidad; c.closest(".checkbox-line").classList.toggle("has-error", !c.checked);
      if (!ok || !c.checked) return;
      var st = $("#contact-status");
      st.className = "form-status form-status--info is-visible";
      st.innerHTML = "<strong>Mensaje no enviado: servicio pendiente de conectar.</strong> El formulario funciona, pero todavía no hay un email ni un servicio de envío configurado. Tu mensaje no ha salido de tu navegador.";
    });
  };

  /* ========================================================= GUÍA TALLAS */
  PAGES["guia-tallas"] = function () {
    var r = R(), el = r.$("#size-table"); if (el) el.innerHTML = r.sizeTable();
  };

  window.RAIZ_PAGES = PAGES;
})();
