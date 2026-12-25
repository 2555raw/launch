# Assetria: análisis de Verdex y plan de replicación

Documento de la fase de investigación y planificación. Resume qué es useverdex.xyz, cómo está hecho
por dentro y qué se conservó, cambió o quitó al construir Assetria.

## 1. Origen

Verdex publica su código completo en github.com/useverdex/verdex con licencia MIT. En lugar de
reescribir a ciegas una imitación, Assetria parte de ese código (permitido por la licencia, con el
aviso de copyright original conservado en `LICENSE`). Así la funcionalidad es la real y no una
simulación.

## 2. Tecnología de Verdex

| Capa | Tecnología |
| --- | --- |
| Frontend | React 19, TypeScript 5.9, Vite 7, MUI 7 (Emotion), Motion |
| Datos | TanStack Query; snapshots en `public/api` y `public/data` como respaldo |
| Wallets | viem + descubrimiento EIP-6963 (MetaMask, Rabby, Coinbase…), @solana/web3.js para Solana |
| Rutas de swap/bridge | API de LI.FI (cotizaciones, listas de tokens, cadenas) |
| Agente | API de Anthropic u OpenAI con la clave del propio usuario (se guarda en el navegador) |
| App instalable | PWA: `manifest.webmanifest` + `sw.js`, notificaciones push (web-push, VAPID) |
| Servidor | `server.mjs` en Node 22: sirve `dist` con fallback SPA, `/api/*` en caché de 60 s, relay de gas para regalos, push y ejecutores |
| Despliegue | Railway (`railway.json`, Railpack, `node server.mjs`, puerto 8080) |

## 3. Funcionalidades (más de 60 rutas)

- **Mercados**: activos tokenizados agrupados por subyacente, emisores, mercados privados, watchlist.
- **Swap y Bridge**: cotización real de LI.FI y ejecución desde la wallet del usuario.
- **Auto-Invest, Órdenes, Vaults, Estrategias**: compras recurrentes, órdenes límite/stop,
  carteras con rebalanceo, estrategias compartibles. Versiones "without you" en contratos onchain.
- **Índices**: crear, comprar y vender cestas onchain (Robinhood Chain y Base), liga de índices.
- **Earn y Lend**: pools Uniswap v3 de acciones, rendimiento de activos ociosos, préstamos, préstamos
  a plazo, apalancamiento, opciones.
- **Regalos, compartir, notificaciones, Solana, lanzador de tokens, documentación, legal**.
- **Deploy**: páginas para desplegar tus propios contratos desde el navegador.

## 4. Contratos

Verdex tiene desplegados en Robinhood Chain y Base: Index/IndexRouter, AutoInvest, Orders, Vaults,
Agent, Lend, Leverage, Gift, IndexPlans, Term/Options, más Treasury y Vote del token VERDEX. Las
direcciones están en `scripts/*-address.mjs` y se pueden cambiar con variables `VITE_*`.

Los ejecutores de esos contratos son una lista con permisos que controla Verdex. Por eso, con las
direcciones por defecto, las funciones "without you" las ejecuta el ejecutor de Verdex, y la interfaz
lo dice así. Con `EXECUTOR_KEY` y contratos propios (páginas `/deploy/*`) Assetria puede ejecutar los
suyos.

## 5. Qué cambió en Assetria

- **Marca**: nombre Assetria, logo nuevo (un prisma facetado), favicon, iconos de app, imagen OG.
- **Diseño**: el azul del proyecto como color principal (`#1346E7` en botones, `#5A8AF5` de acento),
  la misma tipografía que Verdex (LT Remark en títulos, Geist en interfaz), imágenes de fondo recoloreadas en azul, chips seleccionados en azul.
  Verde solo para subidas y rojo para bajadas.
- **Token VERDEX**: se quitaron sus páginas (token, tesorería, holders, votación, números), las
  ventajas para holders y el bucle de tesorería del servidor. Ya no hay colateral VERDEX en préstamos
  a plazo.
- **Comisiones**: Assetria no cobra nada por defecto (`VITE_PLATFORM_FEE=0`). Las comisiones que
  vienen escritas en los contratos de Verdex (router de índices, Leverage, reserva de Lend) se
  muestran como "comisión del contrato de Verdex".
- **Honestidad**: el "swap privado" pasó a llamarse "Send to" porque solo cambia el destinatario, no
  oculta nada. Las estrategias de ejemplo indican que las publicó Verdex. El pie de página y los
  textos legales reconocen el código y los contratos de Verdex.
- **Dominio**: los enlaces usan el dominio donde esté desplegado (`location.host`), sin URLs fijas.

## 6. Pruebas realizadas

- `npm run lint` y `tsc` sin errores; `npm run build` correcto.
- Recorrido automático de las 51 rutas en escritorio (1440 px) y móvil (390 px): sin errores de
  consola ni de JavaScript y sin desbordamiento horizontal. Solo las imágenes de algunos tokens
  lanzados por terceros (alojadas en ipfs.io) no cargan desde el entorno de pruebas, sin afectar al
  resto de la página.
- Wallet simulada (EIP-6963): conexión, cotización real de LI.FI ETH → USDG en Robinhood Chain y
  envío de la transacción a la wallet.

## 7. Variables de entorno útiles en Railway

| Variable | Uso |
| --- | --- |
| `VITE_LIFI_API_KEY` | Sube el límite de peticiones a LI.FI (en build) |
| `VITE_PLATFORM_FEE` | Comisión propia de Assetria, por ejemplo `0.0025` (por defecto 0) |
| `VITE_LIFI_INTEGRATOR` | Nombre de integrador en LI.FI (por defecto `prisma`) |
| `VAPID_PUBLIC` / `VAPID_PRIVATE` | Notificaciones push |
| `EXECUTOR_KEY` | Activa ejecutores y relay de gas; guárdala como secreto, nunca en el código |
| `SITE_URL` | URL pública, para el remitente de push |
