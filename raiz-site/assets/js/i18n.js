/* Raíz · idioma. Se carga en <head> (sin defer). Español por defecto; inglés
   solo si la persona lo elige (selector ES/EN) o la URL lleva ?lang=en. */
(function () {
  "use strict";
  var KEY = "raiz_lang_v1";
  var q = /[?&]lang=(es|en)\b/.exec(location.search);
  var lang = "es";
  try { lang = q ? q[1] : (localStorage.getItem(KEY) || "es"); if (q) localStorage.setItem(KEY, lang); } catch (e) { if (q) lang = q[1]; }
  if (lang !== "en") lang = "es";
  window.RAIZ_LANG = lang;
  window.RAIZ_I18N = {
    lang: lang,
    set: function (l) {
      try { localStorage.setItem(KEY, l); } catch (e) {}
      var u = new URL(location.href);
      if (l === "en") u.searchParams.set("lang", "en"); else u.searchParams.delete("lang");
      location.href = u.toString();
    },
    t: function (s) { return s; }
  };
  if (lang === "en") {
    document.documentElement.lang = "en";
    document.documentElement.classList.add("i18n-pending");
    document.write('<style id="i18n-hide">html.i18n-pending body{visibility:hidden}</style><script src="assets/js/i18n-en.js"><\/script>');
  }
})();
