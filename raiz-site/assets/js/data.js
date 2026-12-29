/* ==========================================================================
   RAÍZ — Datos de la tienda
   --------------------------------------------------------------------------
   Fuente: documento «RAUL_CLAUDE_PROYECTO.docx» (Apéndice B: Catálogo inicial).
   Todo lo que NO viene del documento lleva `provisional: true` o un texto
   «[Pendiente: …]» para que se vea en la web y se pueda completar.
   ========================================================================== */
(function () {
  "use strict";

  /* ---- Configuración comercial -------------------------------------------
     Los gastos de envío NO aparecen en el documento. Estos valores son
     provisionales y se muestran marcados como tales en carrito y checkout.
     Cambia aquí las cifras cuando estén decididas. */
  var CONFIG = {
    currency: "EUR",
    locale: "es-ES",
    shipping: {
      provisional: true,
      standard: 4.95,       // [Provisional] tarifa estándar
      freeFrom: 60,         // [Provisional] envío gratis a partir de…
      express: 8.95,        // [Provisional] tarifa exprés
      zone: "España peninsular" // [Provisional]
    },
    paymentGatewayConnected: false, // Cambiar a true SOLO cuando exista pasarela real
    /* SEM y analítica: pega aquí tus IDs para activarlos. Solo se cargan si la
       persona acepta las cookies correspondientes (Google Consent Mode v2). */
    tracking: {
      ga4: null,            // [Pendiente] Google Analytics 4, p. ej. "G-XXXXXXXXXX" (cookies analíticas)
      googleAds: null,      // [Pendiente] Google Ads, p. ej. "AW-123456789" (cookies de marketing)
      adsPurchaseLabel: null, // [Pendiente] etiqueta de conversión de compra de Google Ads
      metaPixel: null       // [Pendiente] Meta (Facebook/Instagram) Pixel, p. ej. "1234567890" (cookies de marketing)
    },
    consentVersion: "2026-12-01",
    company: {
      name: "Raíz",
      legalForm: "Sociedad Limitada (S.L.)",            // documento
      founders: "Dos socias fundadoras",                // documento
      city: "Valencia",                                 // documento (sede inicial)
      legalName: null,     // [Pendiente] razón social completa
      nif: null,           // [Pendiente] NIF/CIF
      address: null,       // [Pendiente] domicilio social
      registry: null,      // [Pendiente] datos del Registro Mercantil
      email: null,         // [Pendiente] email de contacto
      phone: null,         // [Pendiente] teléfono
      instagram: null,     // [Pendiente] URL de Instagram (el documento menciona Instagram)
      tiktok: null         // [Pendiente] URL de TikTok (el documento menciona TikTok)
    }
  };

  /* ---- Colores ------------------------------------------------------------
     El documento no define colores de producto: paleta pastel provisional,
     pensada para yoga y pilates. */
  var COLORS = {
    "rosa":       { name: "Rosa empolvado", hex: "#efc9cf", shade: "#d9a9b1" },
    "lavanda":    { name: "Lavanda",        hex: "#d6cbe8", shade: "#b8a9d4" },
    "menta":      { name: "Menta",          hex: "#c4e3d3", shade: "#9fcab4" },
    "celeste":    { name: "Celeste",        hex: "#c7dcef", shade: "#a3c2df" },
    "melocoton":  { name: "Melocotón",      hex: "#f5d2bd", shade: "#e4b398" },
    "vainilla":   { name: "Vainilla",       hex: "#f3e6c4", shade: "#dfcd9e" },
    "verde-hoja": { name: "Verde hoja",     hex: "#c2d8b4", shade: "#a3c193" },
    "crudo":      { name: "Crudo",          hex: "#f3eee4", shade: "#ddd5c5" }
  };

  var SIZES = ["XS", "S", "M", "L", "XL"];

  var CATEGORIES = [
    { id: "camisetas", name: "Camisetas", group: "Parte superior deportiva", garment: "tee", color: "rosa" },
    { id: "tops", name: "Tops", group: "Parte superior deportiva", garment: "bra", color: "lavanda" },
    { id: "pantalones-leggings", name: "Pantalones y leggings", group: "Parte inferior deportiva", garment: "leggings", color: "menta" },
    { id: "monos", name: "Monos", group: "Conjunto deportivo de una sola pieza", garment: "jumpsuit", color: "melocoton" }
  ];

  var PRACTICES = [
    { id: "pilates", name: "Pilates", img: "studio" },
    { id: "yoga", name: "Yoga", img: "olive" },
    { id: "barre", name: "Barre", img: "arches" },
    { id: "fuerza", name: "Fuerza", img: "down" }
  ];

  /* Certificaciones de calidad de la Colección 01 (aplican a todas las prendas).
     license: número de licencia/certificado; null = pendiente de facilitar por la marca. */
  var CERTS = [
    { id: "gots", name: "GOTS", full: "Global Organic Textile Standard",
      desc: "Garantiza el origen orgánico de las fibras y criterios ambientales y sociales en toda la cadena de producción.", license: null },
    { id: "oekotex", name: "OEKO-TEX® STANDARD 100", full: "OEKO-TEX® STANDARD 100",
      desc: "Cada componente de la prenda, hilos y etiquetas incluidos, se ha analizado frente a sustancias nocivas para la piel.", license: null }
  ];

  /* Texto común de envíos (los plazos y condiciones están pendientes). */
  var PACKAGING_NOTE = "Cada pedido incluye una tarjeta de agradecimiento con la identidad visual de Raíz.";

  /* ---- Productos ----------------------------------------------------------
     source: "doc"  → producto definido en el documento (Apéndice B)
     source: "provisional" → variante propuesta para completar el catálogo,
     pendiente de validar por la marca.
     price: precio de venta elegido dentro del rango estimado del documento.
     stock: provisional (no hay datos de inventario). 0 = agotado, ≤3 = pocas. */
  var PRODUCTS = [
    {
      id: "camiseta-deportiva-raiz",
      composition: [{ fiber: "Fibra orgánica", pct: 100, note: "Tipo de fibra pendiente (p. ej. algodón orgánico)" }], // pct: null = porcentaje pendiente
      compShort: "100 % orgánico",
      source: "doc",
      name: "Camiseta deportiva RAÍZ",
      category: "camisetas",
      group: "Parte superior deportiva",
      garment: "tee",
      price: 42,
      priceRange: [38, 48],
      colors: ["crudo", "rosa", "lavanda"],
      sizes: SIZES,
      stock: { XS: 8, S: 12, M: 14, L: 9, XL: 3 },
      practices: ["pilates", "yoga", "barre", "fuerza"],
      certs: ["gots", "oekotex"],
      isNew: true,
      bestseller: true,
      added: "2026-12-01",
      tagline: "La base de todo.",
      description: "Una camiseta pensada para moverse contigo y olvidarte de que la llevas. Tejido 100 % orgánico y transpirable, costuras planas que reducen las rozaduras y una caída limpia que mantiene su forma lavado tras lavado.",
      material: "Tejido 100 % orgánico transpirable.",
      design: "Costuras planas para reducir las rozaduras.",
      features: ["Transpirabilidad", "Comodidad", "Durabilidad tras los lavados"],
      audience: "Cualquier entrenamiento y tu día a día: es una sola colección y cada prenda sirve para lo que quieras.",
      packaging: "Bolsa de bioplástico vegetal y faja de papel reciclado con tintas al agua.",
      lifestyle: "calm"
    },
    {
      id: "camiseta-manga-larga-raiz",
      composition: [{ fiber: "Fibra orgánica", pct: 100, note: "Pendiente de confirmar para este modelo" }], // pct: null = porcentaje pendiente
      compShort: "100 % orgánico",
      source: "provisional",
      name: "Camiseta manga larga RAÍZ",
      category: "camisetas",
      group: "Parte superior deportiva",
      garment: "longsleeve",
      price: 48,
      priceRange: [38, 48],
      colors: ["lavanda", "celeste", "crudo"],
      sizes: SIZES,
      stock: { XS: 5, S: 9, M: 0, L: 7, XL: 4 },
      practices: ["pilates", "yoga", "barre", "fuerza"],
      certs: ["gots", "oekotex"],
      isNew: true,
      bestseller: false,
      added: "2026-12-10",
      tagline: "Capa ligera para empezar en calma.",
      description: "La versión de manga larga de la camiseta RAÍZ, para las primeras horas de la mañana y las sesiones de estiramiento. Mantiene la misma filosofía: tejido orgánico transpirable y costuras planas.",
      material: "Tejido 100 % orgánico transpirable. [Pendiente de confirmar para este modelo]",
      design: "Costuras planas para reducir las rozaduras.",
      features: ["Transpirabilidad", "Comodidad", "Durabilidad tras los lavados"],
      audience: "Cualquier entrenamiento y tu día a día: es una sola colección y cada prenda sirve para lo que quieras.",
      packaging: "Bolsa de bioplástico vegetal y faja de papel reciclado con tintas al agua.",
      lifestyle: "warrior"
    },
    {
      id: "top-deportivo-raiz",
      composition: [{ fiber: "Fibras naturales", pct: null }, { fiber: "Elastano reciclado", pct: null }], // pct: null = porcentaje pendiente
      compShort: "Fibras naturales + elastano reciclado",
      source: "doc",
      name: "Top deportivo RAÍZ",
      category: "tops",
      group: "Parte superior deportiva",
      garment: "bra",
      price: 38,
      priceRange: [34, 42],
      colors: ["rosa", "menta", "lavanda", "melocoton"],
      sizes: SIZES,
      stock: { XS: 6, S: 11, M: 13, L: 8, XL: 2 },
      practices: ["pilates", "yoga", "barre", "fuerza"],
      certs: ["gots", "oekotex"],
      isNew: false,
      bestseller: true,
      added: "2026-11-20",
      tagline: "Sujeción que acompaña, no que aprieta.",
      description: "Sujeción media/alta con tirantes ajustables para encontrar tu punto exacto. Fibras naturales combinadas con elastano reciclado que se adaptan al movimiento, con especial cuidado en las bandas elásticas y en todo lo que toca tu piel.",
      material: "Fibras naturales combinadas con elastano reciclado.",
      design: "Sujeción media/alta y tirantes ajustables.",
      features: ["Elasticidad", "Comodidad", "Sujeción"],
      audience: "Cualquier entrenamiento y tu día a día: es una sola colección y cada prenda sirve para lo que quieras.",
      packaging: "Bolsa compostable individual de origen vegetal.",
      skinNote: "Se tiene en cuenta especialmente la composición de las bandas elásticas y de los elementos que están en contacto directo con la piel.",
      lifestyle: "studio"
    },
    {
      id: "top-espalda-cruzada-raiz",
      composition: [{ fiber: "Fibras naturales", pct: null }, { fiber: "Elastano reciclado", pct: null }], // pct: null = porcentaje pendiente
      compShort: "Fibras naturales + elastano reciclado",
      source: "provisional",
      name: "Top espalda cruzada RAÍZ",
      category: "tops",
      group: "Parte superior deportiva",
      garment: "crossbra",
      price: 42,
      priceRange: [34, 42],
      colors: ["lavanda", "rosa", "vainilla"],
      sizes: SIZES,
      stock: { XS: 4, S: 7, M: 9, L: 3, XL: 0 },
      practices: ["pilates", "yoga", "barre", "fuerza"],
      certs: ["gots", "oekotex"],
      isNew: true,
      bestseller: false,
      added: "2026-12-12",
      tagline: "Libertad en cada extensión.",
      description: "Propuesta de top con tirantes cruzados en la espalda para una amplitud de movimiento total, entrenes como entrenes. Comparte tejido y criterios de sujeción con el Top deportivo RAÍZ.",
      material: "Fibras naturales combinadas con elastano reciclado. [Pendiente de confirmar para este modelo]",
      design: "Sujeción media y tirantes cruzados en la espalda. [Propuesta]",
      features: ["Elasticidad", "Comodidad", "Sujeción"],
      audience: "Cualquier entrenamiento y tu día a día: es una sola colección y cada prenda sirve para lo que quieras.",
      packaging: "Bolsa compostable individual de origen vegetal.",
      skinNote: "Se tiene en cuenta especialmente la composición de las bandas elásticas y de los elementos que están en contacto directo con la piel.",
      lifestyle: "arches"
    },
    {
      id: "leggings-deportivos-raiz",
      composition: [{ fiber: "Tejido orgánico", pct: null, note: "Fibras y porcentajes pendientes" }], // pct: null = porcentaje pendiente
      compShort: "Tejido orgánico",
      source: "doc",
      name: "Leggings deportivos RAÍZ",
      category: "pantalones-leggings",
      group: "Parte inferior deportiva",
      garment: "leggings",
      price: 54,
      priceRange: [48, 62],
      colors: ["lavanda", "rosa", "menta", "celeste"],
      sizes: SIZES,
      stock: { XS: 7, S: 15, M: 16, L: 10, XL: 5 },
      practices: ["pilates", "yoga", "barre", "fuerza"],
      certs: ["gots", "oekotex"],
      isNew: false,
      bestseller: true,
      added: "2026-11-15",
      tagline: "Cintura alta. Cero distracciones.",
      description: "Cintura alta, compresión suave y un bolsillo oculto para lo imprescindible. Tejido orgánico transpirable con la densidad adecuada para ser opaco en cada postura y resistir la abrasión del suelo, la esterilla y la barra.",
      material: "Tejido orgánico transpirable y de densidad adecuada.",
      design: "Cintura alta, compresión suave, costuras planas y bolsillo oculto.",
      features: ["Comodidad", "Opacidad", "Movilidad", "Resistencia a la abrasión"],
      audience: "Cualquier entrenamiento y tu día a día: es una sola colección y cada prenda sirve para lo que quieras.",
      packaging: "Sobre de cartón reciclado compostable e hilos de amarre natural.",
      lifestyle: "olive"
    },
    {
      id: "leggings-7-8-raiz",
      composition: [{ fiber: "Tejido orgánico", pct: null, note: "Fibras y porcentajes pendientes" }], // pct: null = porcentaje pendiente
      compShort: "Tejido orgánico",
      source: "provisional",
      name: "Leggings 7/8 RAÍZ",
      category: "pantalones-leggings",
      group: "Parte inferior deportiva",
      garment: "leggings78",
      price: 52,
      priceRange: [48, 62],
      colors: ["melocoton", "verde-hoja", "celeste"],
      sizes: SIZES,
      stock: { XS: 3, S: 8, M: 10, L: 6, XL: 2 },
      practices: ["pilates", "yoga", "barre", "fuerza"],
      certs: ["gots", "oekotex"],
      isNew: true,
      bestseller: false,
      added: "2026-12-14",
      tagline: "Tobillo libre para el trabajo en barra.",
      description: "Propuesta de largo 7/8 que deja el tobillo libre: cómodo en el estudio, en el gimnasio o en la calle. Misma cintura alta, compresión suave y costuras planas que los Leggings deportivos RAÍZ.",
      material: "Tejido orgánico transpirable y de densidad adecuada. [Pendiente de confirmar para este modelo]",
      design: "Largo 7/8, cintura alta, compresión suave y costuras planas. [Propuesta]",
      features: ["Comodidad", "Opacidad", "Movilidad", "Resistencia a la abrasión"],
      audience: "Cualquier entrenamiento y tu día a día: es una sola colección y cada prenda sirve para lo que quieras.",
      packaging: "Sobre de cartón reciclado compostable e hilos de amarre natural.",
      lifestyle: "move"
    },
    {
      id: "pantalon-amplio-raiz",
      composition: [{ fiber: "Tejido orgánico", pct: null, note: "Fibras y porcentajes pendientes" }], // pct: null = porcentaje pendiente
      compShort: "Tejido orgánico",
      source: "provisional",
      name: "Pantalón deportivo amplio RAÍZ",
      category: "pantalones-leggings",
      group: "Parte inferior deportiva",
      garment: "widepant",
      price: 58,
      priceRange: [48, 62],
      colors: ["vainilla", "crudo", "lavanda"],
      sizes: SIZES,
      stock: { XS: 4, S: 6, M: 8, L: 7, XL: 5 },
      practices: ["pilates", "yoga", "barre", "fuerza"],
      certs: ["gots", "oekotex"],
      isNew: false,
      bestseller: false,
      added: "2026-11-28",
      tagline: "Para llegar, practicar y quedarte.",
      description: "Propuesta de pantalón de pierna amplia con cintura ajustable, para entrenar, para el camino y para los momentos de después.",
      material: "Tejido orgánico transpirable. [Pendiente de confirmar para este modelo]",
      design: "Pierna amplia, cintura elástica con cordón y costuras planas. [Propuesta]",
      features: ["Comodidad", "Movilidad", "Transpirabilidad"],
      audience: "Cualquier entrenamiento y tu día a día: es una sola colección y cada prenda sirve para lo que quieras.",
      packaging: "Sobre de cartón reciclado compostable e hilos de amarre natural.",
      lifestyle: "horizon"
    },
    {
      id: "mono-deportivo-raiz",
      composition: [{ fiber: "Tejido orgánico de alta densidad", pct: null, note: "Fibras y porcentajes pendientes" }], // pct: null = porcentaje pendiente
      compShort: "Tejido orgánico",
      source: "doc",
      name: "Mono deportivo RAÍZ",
      category: "monos",
      group: "Conjunto deportivo de una sola pieza",
      garment: "jumpsuit",
      price: 78,
      priceRange: [68, 85],
      colors: ["menta", "rosa", "lavanda"],
      sizes: SIZES,
      stock: { XS: 3, S: 6, M: 7, L: 4, XL: 1 },
      practices: ["pilates", "yoga", "barre", "fuerza"],
      certs: ["gots", "oekotex"],
      isNew: true,
      bestseller: true,
      added: "2026-12-05",
      tagline: "Una sola pieza. Todo el movimiento.",
      description: "Una pieza que se adapta a la anatomía del cuerpo y te acompaña de principio a fin de la sesión. Tejido orgánico transpirable de alta densidad y costuras planas para una comodidad que no se nota.",
      material: "Tejido orgánico transpirable de alta densidad.",
      design: "Costuras planas y adaptación a la anatomía del cuerpo.",
      features: ["Comodidad", "Movilidad", "Durabilidad"],
      audience: "Cualquier entrenamiento y tu día a día: es una sola colección y cada prenda sirve para lo que quieras.",
      packaging: "Caja de cartón reciclado.",
      lifestyle: "hero"
    },
    {
      id: "mono-corto-raiz",
      composition: [{ fiber: "Tejido orgánico de alta densidad", pct: null, note: "Fibras y porcentajes pendientes" }], // pct: null = porcentaje pendiente
      compShort: "Tejido orgánico",
      source: "provisional",
      name: "Mono corto RAÍZ",
      category: "monos",
      group: "Conjunto deportivo de una sola pieza",
      garment: "shortsuit",
      price: 68,
      priceRange: [68, 85],
      colors: ["melocoton", "verde-hoja", "celeste"],
      sizes: SIZES,
      stock: { XS: 2, S: 5, M: 6, L: 0, XL: 2 },
      practices: ["pilates", "yoga", "barre", "fuerza"],
      certs: ["gots", "oekotex"],
      isNew: false,
      bestseller: false,
      added: "2026-11-25",
      tagline: "Ligereza para los días intensos.",
      description: "Propuesta de mono con pierna corta para los entrenamientos más dinámicos, con el mismo tejido de alta densidad y patronaje anatómico del Mono deportivo RAÍZ.",
      material: "Tejido orgánico transpirable de alta densidad. [Pendiente de confirmar para este modelo]",
      design: "Pierna corta, costuras planas y adaptación a la anatomía del cuerpo. [Propuesta]",
      features: ["Comodidad", "Movilidad", "Durabilidad"],
      audience: "Cualquier entrenamiento y tu día a día: es una sola colección y cada prenda sirve para lo que quieras.",
      packaging: "Caja de cartón reciclado.",
      lifestyle: "summit"
    }
  ];

  /* Guía de tallas: el documento no incluye medidas. Tabla provisional de
     referencia, marcada como tal en la web. Medidas en cm. */
  var SIZE_CHART = {
    provisional: true,
    headers: ["Talla", "Pecho", "Cintura", "Cadera", "Equivalencia EU"],
    rows: [
      ["XS", "78–82", "60–64", "86–90", "34"],
      ["S", "82–86", "64–68", "90–94", "36"],
      ["M", "86–92", "68–74", "94–100", "38–40"],
      ["L", "92–98", "74–80", "100–106", "42"],
      ["XL", "98–104", "80–86", "106–112", "44"]
    ]
  };

  window.RAIZ_DATA = {
    CONFIG: CONFIG,
    COLORS: COLORS,
    SIZES: SIZES,
    CATEGORIES: CATEGORIES,
    PRACTICES: PRACTICES,
    CERTS: CERTS,
    PRODUCTS: PRODUCTS,
    SIZE_CHART: SIZE_CHART,
    PACKAGING_NOTE: PACKAGING_NOTE
  };
})();
