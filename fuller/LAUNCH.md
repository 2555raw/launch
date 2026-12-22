# Lanzar Xenetra 先拓

La web es estática: un servidor Node pequeño (`server.mjs`) sirve la carpeta `dist`. No hay base de datos, ni claves, ni variables de entorno obligatorias.

## 1. Publicar en Railway (unos 5 minutos)

1. En Railway, **New Project → Deploy from GitHub repo** y elige `2555raw/launch`.
2. En el servicio, **Settings → Source**:
   - Branch: `claude/fuller-1797893565`
   - Root directory: `fuller`
3. Railway lee `fuller/railway.json` solo: compila con `npm run build`, arranca con `node server.mjs` y comprueba `/`. El puerto lo pone Railway con `PORT`.
4. **Settings → Networking → Generate Domain** te da una dirección `*.up.railway.app`. Para tu dominio propio, **Custom Domain**, y añade en tu proveedor el registro CNAME que te muestre.
5. Abre la web y repasa esta lista:
   - Se ven los precios en Mercados y las compras en directo arriba.
   - En /shares sale ✓ junto a cada contrato.
   - Se cambia de 中 a EN.

Cada vez que se suba algo a la rama, Railway vuelve a publicar solo.

## 2. Antes de anunciarlo

- **Prueba con poco dinero real**, desde tu cartera:
  - Deposita 5–10 USDT, abre y cierra un long pequeño, y mira el recibo post-cuántico en Certificados.
  - Lanza un token de prueba en /launch (cuesta un poco de BNB de gas) y abre su página /token/….
  - Compra 1–2 USDT de una acción en /shares (PancakeSwap).
- **Imagen para compartir:** `public/brand/og.jpg` es la que se ve al pegar el enlace en X o Telegram. Cámbiala si quieres otra.
- **Redes sociales:** el footer no tiene X/Telegram porque no hay cuenta todavía. Pásame los enlaces y los añado.

## 3. Qué depende de terceros

| Parte | Quién la opera | Nota |
| --- | --- | --- |
| Long / short | Aster (perps en BNB Chain) | Xenetra no custodia nada; la clave de trading solo puede operar, no retirar. |
| Lanzamientos | Flap (contrato portal) | Un token por transacción. |
| Acciones tokenizadas | Ondo Global Markets + PancakeSwap | No disponibles para personas de EE. UU. y otros países; Xenetra no cobra comisión. |
| Gráfico de tokens | DEX Screener | Para tokens aún en la curva de Flap puede tardar en aparecer. |

Los 5 valores de Hong Kong (Tencent, Xiaomi, Pop Mart, MiniMax, Zhipu) solo están para long/short: Ondo no tiene token de ellos y no se publican direcciones oficiales de otros emisores.

## 4. Desarrollo

    npm ci
    npm run dev          # http://localhost:5173
    npm run build && npm start
