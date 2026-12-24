# Auditoría interna — Pearity launchpad

Fecha: 23-12-2026, revisada el 24-12-2026 antes del despliegue · Alcance: `contracts/src/PearityLaunchpad.sol` (incluye `PearityToken`), la web (`index.html`, `launch.html`, `chain.mjs`, `launch-math.mjs`, `index-page.mjs`, `launch-page.mjs`, `app.js`) y `tools/verify-launch.mjs`.

> **Es una auditoría propia, no una auditoría externa.** La hizo el mismo equipo que escribió el código. Antes de mover dinero de terceros conviene encargar una revisión independiente.

## Cómo se ha revisado

| Qué | Resultado |
| --- | --- |
| Revisión manual del contrato y de la web, línea a línea | 7 hallazgos corregidos, 9 notas (abajo) |
| 20 tests de Foundry contra un **fork de BNB Chain mainnet**: PancakeSwap V3 real y los 12 tokens de acciones reales | 20/20 pasan (24-12-2026) |
| Prueba E2E en navegador (Playwright) sobre un fork local (Anvil) con el contrato desplegado: conectar wallet → firma ML-DSA-44 → approve → lanzamiento con compra inicial → el token aparece en la portada → firma verificada en el navegador | Pasa, sin errores de consola ni de CSP |
| Verificación independiente de la firma desde los eventos on-chain (`tools/verify-launch.mjs`) | `signatureValid: true`, `keyHashMatches: true` |
| Slither 0.11 (76 detectores, sin informativos ni de optimización) | Mismos avisos que el 23-12, todos triados como falsos positivos o aceptados (ver N-9) |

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
- **N-4: lo que puede hacer el owner.** Puede cambiar la allowlist de acciones, el treasury y la fee de lanzamiento (máximo 0,05 BNB). **No existe ninguna función** que toque pools, posiciones o tokens ya lanzados, y el NFT de liquidez es del contrato (`test_positionIsHeldByLaunchpad`). Matiz: el treasury es uno solo para todo el contrato, así que si el owner lo cambia, la mitad de las fees que va al treasury en los lanzamientos ya hechos también pasa a la nueva dirección. La mitad del creador no se puede tocar. Recomendación: que owner y treasury sean una multisig o, como mínimo, una wallet hardware.
- **N-5: riesgo del emisor.** Si Ondo, bStocks o xStocks pausan su token o congelan el pool, ese par deja de operar. Eso no está en manos del launchpad. Estos tokens no se ofrecen a personas de EE. UU.
- **N-6: protocol fee de PancakeSwap.** Se queda con una parte de cada fee de swap. El 50/50 entre creador y treasury se aplica a lo que cobra el LP.
- **N-7: precio de partida.** El tick inicial se calcula con el precio en vivo de DexScreener para que el market cap de salida sea de ~$5.000. MINIMAXx no tiene pool con precio, así que usa una estimación y la web lo avisa.
- **N-8: gas.** Un lanzamiento consume unos 6M de gas (≈0,0006 BNB a 0,1 gwei), más la compra inicial si la hay.
- **N-9: Slither.** `unchecked-transfer` y `unused-return` se refieren a `PearityToken`, que es nuestro y devuelve `true` o revierte. `reentrancy-*`: `collectFees` y `claim` llevan `nonReentrant`, y `owed` solo se escribe al registrar un pago fallido. `uninitialized-local` es intencionado. `missing-zero-check` en `transferOwnership` no tiene efecto, porque `address(0)` no puede aceptar. `timestamp` es el `deadline` de PancakeSwap.

## Revisión del 24-12-2026 (antes de desplegar)

Se ha releído el contrato entero, línea a línea, buscando sobre todo formas de robar fondos o de bloquear el contrato. **No hay hallazgos críticos, altos ni medios nuevos.** El bytecode no cambia respecto al que se probó el 23-12, así que `deploy-artifact.mjs` sigue siendo válido.

| # | Qué se comprobó | Resultado |
| --- | --- | --- |
| R-1 | **¿Se puede usar el approve de otra persona?** El callback del swap solo cobra a quien llamó a `launch`, solo durante su propio lanzamiento, solo desde ese pool y como mucho `initialBuy`. | No. Tests `test_revert_callbackFromStranger` y `test_initialBuyCannotTakeMoreThanApprovedAmount`. |
| R-2 | **¿Se puede sacar la liquidez o el NFT?** | No existe ninguna función que lo haga. `collect` solo cobra fees. |
| R-3 | **¿Se puede hacer sandwich a la compra inicial?** | No: pool, liquidez y compra van en la misma transacción. Un pool creado antes a otro precio hace revertir el lanzamiento (N-3). |
| R-4 | **¿Alguien puede desviar las fees del creador llamando a `collectFees` con el gas justo?** Si la transferencia fallara por falta de gas, el pago quedaría en `owed` y el creador tendría que reclamarlo. | No es posible: tras un fallo por gas queda menos de 1/64, y guardar el pago pendiente cuesta unos 22.000 de gas, así que todo revierte. Test nuevo `test_lowGasCannotDeferPayments` (prueba 227 límites de gas distintos). |
| R-5 | **Reentrada.** `launch`, `collectFees`, `claim` y `sweepFees` comparten el mismo cerrojo. El treasury recibe BNB al final de `launch`, cuando el cerrojo sigue puesto. | Correcto. |
| R-6 | **XSS en la web.** Nombre y símbolo los escribe cualquiera on-chain. | Se escapan antes de pintarlos (`index-page.mjs`). Los metadatos no se pintan. |

### Notas nuevas

- **N-10: acciones con poca liquidez.** Según DexScreener (24-12-2026), Tencent, MiniMax, NetEase, NIO y Trip.com no tienen un pool con liquidez útil, y JD y Li Auto tienen poca. Quien venda un token emparejado con ellas recibe un token de acción difícil de vender. La web lo avisa en la página de lanzamiento. El owner puede quitarlas de la allowlist en cualquier momento con `setQuoteToken(dirección, false)` sin afectar a lo ya lanzado.
- **N-11: lo enviado por error al contrato se queda ahí.** No hay función de rescate, a propósito: sería una puerta para sacar fondos.
- **N-12: suplantación.** Cualquiera puede lanzar un token llamado "Tencent" o "PEARITY". El contrato no lo impide. La web muestra el creador y el par de cada token.

### Antes de desplegar

1. La wallet que despliega se queda como **owner**. Mejor una wallet hardware o una multisig que una wallet caliente.
2. El **treasury** recibe la fee de lanzamiento y la mitad de las fees de los pools. Por defecto es la propia wallet; se puede cambiar después con `setTreasury`.
3. Hacen falta unos 0,001 BNB para el gas (el despliegue gasta ~3,1M de gas).
4. Después: verificar el código (`forge verify-contract <dirección> src/PearityLaunchpad.sol:PearityLaunchpad --chain 56 --verifier sourcify`) y poner la dirección en `LAUNCHPAD` de `chain.mjs`.

## Qué no está hecho

- **El despliegue en mainnet.** Necesita tu wallet y BNB para el gas (ver `README.md`). Hasta entonces `LAUNCHPAD` en `chain.mjs` está vacío y la web firma, pero no envía.
- **La imagen del token** se ve solo en la vista previa; no se guarda on-chain ni en IPFS.
- **Una auditoría externa** y una verificación formal.
