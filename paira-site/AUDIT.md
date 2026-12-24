# Auditoría interna — Pearity launchpad

Fecha: 23-12-2026 · Alcance: `contracts/src/PearityLaunchpad.sol` (incluye `PearityToken`), la web (`index.html`, `launch.html`, `chain.mjs`, `launch-math.mjs`, `index-page.mjs`, `launch-page.mjs`, `app.js`) y `tools/verify-launch.mjs`.

> **Es una auditoría propia, no una auditoría externa.** La hizo el mismo equipo que escribió el código. Antes de mover dinero de terceros conviene encargar una revisión independiente.

## Cómo se ha revisado

| Qué | Resultado |
| --- | --- |
| Revisión manual del contrato y de la web, línea a línea | 7 hallazgos corregidos, 9 notas (abajo) |
| 19 tests de Foundry contra un **fork de BNB Chain mainnet**: PancakeSwap V3 real y los 12 tokens de acciones reales | 19/19 pasan |
| Prueba E2E en navegador (Playwright) sobre un fork local (Anvil) con el contrato desplegado: conectar wallet → firma ML-DSA-44 → approve → lanzamiento con compra inicial → el token aparece en la portada → firma verificada en el navegador | Pasa, sin errores de consola ni de CSP |
| Verificación independiente de la firma desde los eventos on-chain (`tools/verify-launch.mjs`) | `signatureValid: true`, `keyHashMatches: true` |
| Slither 0.11 (76 detectores, sin informativos ni de optimización) | 21 avisos, todos triados como falsos positivos o aceptados (ver N-9) |

## Hallazgos corregidos

| # | Gravedad | Hallazgo | Arreglo |
| --- | --- | --- | --- |
| F-1 | Media | **Un emisor que congela una dirección bloqueaba las fees de todos.** Ondo, bStocks y xStocks pueden congelar direcciones. Si congelaban el treasury, `collectFees` revertía y el creador tampoco cobraba. | Cada pago va por separado. Si uno falla, esa parte queda en `owed[token][receptor]` y se reclama después con `claim(token)`. Test: `test_frozenTreasuryDoesNotBlockCreatorFees`. |
| F-2 | Media | **Un treasury que rechaza BNB bloqueaba todos los lanzamientos.** | La fee de lanzamiento que no se puede enviar se guarda en `unsentFees` y se reenvía con `sweepFees()`. Test: `test_treasuryRejectingBnbDoesNotBlockLaunches`. |
| F-3 | Media | **El código de wallet y de firma se cargaba desde un CDN externo (esm.sh).** Si ese CDN se viera comprometido, podría cambiar las transacciones antes de que las firmes. | viem y `@noble/post-quantum` van empaquetados en `vendor/chain-libs.js` (sha256 `bff89456…25e0ad`, se regenera con `npm run vendor` en `tools/`). Además hay CSP: solo scripts del propio sitio y conexiones solo al RPC de BNB Chain y a DexScreener. |
| F-4 | Media | **Datos inventados.** La cinta de "40 empresas" mostraba variaciones aleatorias (`Math.random`) bajo la etiqueta "LIVE NEWS", y el hero tenía precios de ejemplo que se movían solos. | Las 12 acciones con token on-chain muestran precio y variación reales de DexScreener. El resto no muestra cifra. Las tarjetas ilustrativas llevan la etiqueta "example". |
| F-5 | Baja | **"ML-DSA-44 ✓ recorded" no comprobaba nada, y la clave secreta se perdía al lanzar.** Sin la clave, la firma no sirve para demostrar autoría más adelante. | Las tarjetas verifican la firma en el navegador ("✓ verified in your browser" o "✕ invalid"). Tras lanzar, se ofrece descargar la clave. |
| F-6 | Baja | **El texto decía "el precio nunca baja del lanzamiento".** Solo es cierto para la liquidez del launchpad: el pool es público y cualquiera puede añadir órdenes de compra más abajo. | Ahora dice "la liquidez de lanzamiento nunca vende por debajo del precio de lanzamiento". |
| F-7 | Baja | **Tokens imitadores.** En DEX hay un "TENCENTB" falso (pool creado hoy, FDV de ~$2.500). | Solo se aceptan direcciones verificadas, en una allowlist on-chain. `test_stockTokensAreReal` comprueba código, símbolo y decimales de las 12. Zhipu, y Tencent/MiniMax en su versión bStocks, quedan fuera hasta tener una dirección verificada. |

## Notas (sin cambio de código, o aceptadas por diseño)

- **N-1: la firma ML-DSA-44 no se verifica on-chain.** Verificar una firma de retículos en la EVM costaría millones de gas. El contrato comprueba los tamaños (1.312 B y 2.420 B), y guarda la clave pública y la firma en el evento `PqSignature` y el `launchHash` en el estado. Cualquiera puede verificarla fuera de la cadena: lo hacen la web y `tools/verify-launch.mjs`. Por tanto el contrato acepta firmas basura, pero la web las marca "✕ invalid". El `launchHash` incluye la cadena, el contrato, el creador y todos los parámetros, así que una firma no sirve para otro lanzamiento (`test_launchHashBindsParameters`).
- **N-2: no usa Flap.** Los tokens se lanzan en un pool de PancakeSwap V3 (fee del 1%), no en la curva de Flap. Flap empareja contra BNB y no permite emparejar con tokens de acciones.
- **N-3: griefing con el pool.** Quien prediga la dirección del token puede crear antes el pool a otro precio. El lanzamiento revierte (`PoolPriceMismatch`) sin pérdida de fondos, salvo el gas, y la web reintenta con otro `salt`. Si el pool se creó al precio correcto, el lanzamiento funciona (tests `test_griefedPoolRevertsThenRetryWorks` y `test_poolPreCreatedAtLaunchPriceIsFine`).
- **N-4: lo que puede hacer el owner.** Puede cambiar la allowlist de acciones, el treasury y la fee de lanzamiento (máximo 0,05 BNB). **No existe ninguna función** que toque pools, posiciones o tokens ya lanzados, y el NFT de liquidez es del contrato (`test_positionIsHeldByLaunchpad`). Recomendación: que owner y treasury sean una multisig.
- **N-5: riesgo del emisor.** Si Ondo, bStocks o xStocks pausan su token o congelan el pool, ese par deja de operar. Eso no está en manos del launchpad. Estos tokens no se ofrecen a personas de EE. UU.
- **N-6: protocol fee de PancakeSwap.** Se queda con una parte de cada fee de swap. El 50/50 entre creador y treasury se aplica a lo que cobra el LP.
- **N-7: precio de partida.** El tick inicial se calcula con el precio en vivo de DexScreener para que el market cap de salida sea de ~$5.000. MINIMAXx no tiene pool con precio, así que usa una estimación y la web lo avisa.
- **N-8: gas.** Un lanzamiento consume unos 6M de gas (≈0,0006 BNB a 0,1 gwei), más la compra inicial si la hay.
- **N-9: Slither.** `unchecked-transfer` y `unused-return` se refieren a `PearityToken`, que es nuestro y devuelve `true` o revierte. `reentrancy-*`: `collectFees` y `claim` llevan `nonReentrant`, y `owed` solo se escribe al registrar un pago fallido. `uninitialized-local` es intencionado. `missing-zero-check` en `transferOwnership` no tiene efecto, porque `address(0)` no puede aceptar. `timestamp` es el `deadline` de PancakeSwap.

## Qué no está hecho

- **El despliegue en mainnet.** Necesita tu wallet y BNB para el gas (ver `README.md`). Hasta entonces `LAUNCHPAD` en `chain.mjs` está vacío y la web firma, pero no envía.
- **Partes que son solo diseño.** Las secciones Trade, Markets, Indexes, Calls, Revenue y Rewards, "Track. Invest. Call it." y los índices temáticos no tienen backend.
- **La imagen del token** se ve solo en la vista previa; no se guarda on-chain ni en IPFS.
- **Una auditoría externa** y una verificación formal.
