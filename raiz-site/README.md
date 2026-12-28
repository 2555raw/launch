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
