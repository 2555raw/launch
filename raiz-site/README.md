# Raíz · tienda online

Web estática (HTML, CSS y JavaScript sin dependencias) de **Raíz**, marca de ropa deportiva sostenible de fibras naturales. Datos tomados del documento del proyecto (Apéndice B, catálogo inicial).

## Arrancar

```bash
node server.js   # http://localhost:8080
```

En Railway: Root Directory `raiz-site`, comando de inicio `npm start` (Railway define `PORT`).

## Estructura

- `index.html`, `tienda.html`, `producto.html?id=…`, `carrito.html`, `checkout.html`, `favoritos.html`, `cuenta.html`
- `nosotros.html`, `contacto.html`, `faq.html`, `guia-tallas.html`, `envios.html`, `terminos.html`, `privacidad.html`, `cookies.html`, `404.html`
- `assets/js/data.js`: **catálogo, precios, colores, stock, envíos y datos de empresa** (lo que más se edita)
- `assets/js/garments.js`: ilustraciones realistas de cada prenda (provisionales)
- `assets/js/app.js`: cabecera, carrito, favoritos, búsqueda, consentimiento
- `assets/js/pages.js`: lógica de cada página

## Poner fotos reales de producto

En `data.js`, añade a cada producto:

```js
photos: {
  "verde-hoja": { front: "assets/img/productos/top-verde-front.webp", back: "…", detail: "…" }
}
```

La web usará esas fotos en lugar de las ilustraciones para ese color.

## Variables de entorno (Railway → Variables)

Todas son opcionales: sin ellas la web funciona y avisa de lo que falta.

| Variable | Para qué |
|---|---|
| `ANTHROPIC_API_KEY` | Activa el asistente con IA (Claude). Sin ella, el asistente responde con los datos del catálogo. |
| `ANTHROPIC_MODEL` | Modelo del asistente. Por defecto `claude-opus-5-6` (requiere retención de datos de 30 días en la cuenta de Anthropic). |
| `BREVO_API_KEY` y `BREVO_LIST_ID` | Guardan las suscripciones a la newsletter en una lista de Brevo. Sin ellas, el formulario avisa de que no se ha guardado el email. |

## SEO y SEM

- Cada página lleva título, descripción, URL canónica, etiquetas Open Graph y Twitter. Las fichas de producto añaden datos estructurados de producto y migas de pan.
- `sitemap.xml` y `robots.txt` se generan con el dominio de Railway. Si cambias de dominio, actualízalos.
- Google Analytics 4, Google Ads y Meta Pixel se activan pegando los IDs en `assets/js/data.js` → `CONFIG.tracking`. Solo se cargan si la persona acepta las cookies (Google Consent Mode v2). Eventos enviados: `view_item`, `view_item_list`, `search`, `add_to_cart`, `add_to_wishlist`, `begin_checkout` y `generate_lead`.

## Versión en inglés

- El selector ES / EN del menú guarda el idioma en el navegador. `?lang=en` en cualquier URL abre la web en inglés. Cada página declara su alternativa con `hreflang`.
- Las traducciones están en `assets/js/i18n-en.js` (diccionario español → inglés). Si cambias un texto en español, añade su traducción ahí; lo que no esté en el diccionario se queda en español.
- Los textos legales (términos, privacidad, cookies) se muestran en español con un aviso: la traducción inglesa está pendiente de revisión legal.
- El asistente entiende preguntas en inglés y, con la IA activada, responde en inglés.

## Datos pendientes (marcados en la web en amarillo)

- Razón social, NIF, domicilio, Registro Mercantil, email, teléfono, horario
- Enlaces de Instagram y TikTok
- Composición exacta (% de cada fibra), certificaciones, origen de fabricación y cuidados de cada prenda
- Precios definitivos (ahora: valor dentro del rango estimado del documento)
- Colores, tallas, stock y medidas de la guía de tallas (provisionales)
- Tarifas, zonas y plazos de envío; política de devoluciones
- Pasarela de pago (tarjeta, PayPal, Apple Pay): el checkout no cobra ni crea pedidos
- Servicio de newsletter y de formulario de contacto
- Plataforma de cuentas de cliente y pedidos
- Fotografías de producto y de campaña (las de ambiente son provisionales, de Unsplash)
- Revisión legal de términos, privacidad y cookies
- Dominio definitivo (sitemap y URLs canónicas)

Los productos marcados como «Propuesta provisional» no aparecen en el documento y se añadieron para completar la tienda.

## Tipografías

- **Anton** (titulares) e **Inter** (texto), servidas localmente desde `assets/fonts/`. Ambas bajo SIL Open Font License 1.1 (https://openfontlicense.org), uso comercial permitido.
- El estilo visual v3 (blanco, negro y neutros, titulares condensados, botones en píldora) vive en `assets/css/v3.css`, que se carga después de `styles.css`.
