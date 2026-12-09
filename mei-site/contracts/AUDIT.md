# Revisión de seguridad de los contratos SHAO

**Fecha:** 4 de diciembre de 2026
**Alcance:** `src/ShaoLaunchpad.sol`, `src/ShaoToken.sol`, `src/ShaoBasketRouter.sol` (Solidity 0.8.24, OpenZeppelin 5)
**Tipo:** revisión interna (lectura manual línea a línea, análisis estático con Slither 81 detectores, pruebas de invariantes con operaciones aleatorias, pruebas de ataque).

> **Esto no es una auditoría profesional.** Una empresa de auditoría (por ejemplo CertiK, Hacken, PeckShield, OpenZeppelin o Code4rena / Sherlock en concurso) revisa con más gente, más tiempo y responde con su reputación. Antes de que los contratos manejen dinero de otros en mainnet, encarga una.

## Resumen

| Severidad | Encontrados | Corregidos |
| --- | --- | --- |
| Crítica | 0 | — |
| Alta | 0 | — |
| Media | 0 | — |
| Baja | 2 | 2 |
| Informativa | 6 | 3 (resto aceptado, ver abajo) |

Tests: **22 pasan** (11 funcionales + 11 de auditoría en `test/audit.test.js`).

## Lo que se comprobó

**Solvencia.** Tras cada operación, el BNB del launchpad es exactamente la suma de lo que deben las curvas más las comisiones acumuladas, al wei. Se probó con 300 compras y ventas aleatorias de 6 cuentas en 3 tokens (incluidas graduaciones) y, al final, todo el mundo vende todo: ninguna curva se queda sin BNB.

**Invariantes de la curva.** `vBNB = reserva inicial + BNB real`; `vTok − tokens a la venta` es constante; el launchpad tiene exactamente los tokens que quedan en la curva más los 200 M del pool hasta la graduación.

**Reentrada.** Un contrato atacante que intenta volver a entrar (`sell`, `buy`, `withdrawFees`) al recibir BNB falla en los tres casos (`nonReentrant` en todas las funciones que mueven valor; estado actualizado antes de enviar BNB).

**Manipulación del pool antes de la graduación.** Nadie salvo el launchpad puede enviar tokens al par (tampoco con `transferFrom`). Donar WBNB al par vacío y hacer `sync` no bloquea la graduación (el pool se rellena a mano con `mint`); el donante solo pierde su BNB. Crear el par antes que el token tampoco afecta (se reutiliza).

**Precio de apertura.** Con los parámetros por defecto el pool abre al precio final de la curva (≈2 % más barato por la comisión de graduación). Los LP se envían a `0x…dEaD`: la liquidez no se puede retirar.

**Poderes del owner.** Solo puede cambiar comisiones dentro de límites fijos en el código (trading ≤ 2 %, graduación ≤ 5 %, creación ≤ 0,1 BNB, cestas ≤ 1 %) y la dirección de tesorería. No existe ninguna función para tocar el BNB de las curvas ni los tokens de nadie, pausar, ni actualizar el código. Cambio de owner en dos pasos (`Ownable2Step`).

**Entradas del creador.** El servidor solo acepta enlaces `https://`, imágenes JPEG/PNG/WebP (nunca SVG) de hasta 200 KB y escapa todo el texto al mostrarlo.

## Hallazgos

### B-1 · Baja · La compra que agota la curva podía revertir por 1 wei — corregido
En `quoteBuy`, cuando una compra agota la curva, la comisión se recalcula sobre el coste exacto; el redondeo podía hacer `coste + comisión` 1 wei mayor que lo enviado y la resta del reembolso revertía. Solo afectaba a importes concretos y no ponía fondos en riesgo. Corrección: la comisión se limita a `value − cost`. Test: «never reverts on the buy that sells the curve out».

### B-2 · Baja · El router de cestas aceptaba BNB de cualquiera — corregido
`receive()` estaba abierto: BNB enviado por error al router se quedaba atrapado. Ahora solo acepta BNB del router de PancakeSwap.

### I-1 · Info · Faltaban eventos en `setFee` / `setTreasury` del router de cestas — corregido.
### I-2 · Info · `ShaoToken.initPair` no comprobaba la dirección cero — corregido.
### I-3 · Info · Ruido de Slither revisado y descartado
«Envía ETH a dirección arbitraria» (es el propio usuario o la tesorería), «reentrada benigna» (llamadas a contratos de confianza dentro de funciones `nonReentrant`), «divide antes de multiplicar» (redondea a favor del protocolo, por wei), «llamadas en bucle» (máximo 20 tokens por cesta).

### I-4 · Info · Cestas: confianza en el owner (aceptado)
El owner decide qué tokens forman cada cesta. Un owner malicioso podría registrar un token falso. Mitigación: usa una multisig (Safe) como owner y publica las direcciones. Vender sigue funcionando aunque una cesta se desactive.

### I-5 · Info · Front-running / bots (aceptado, inherente)
Como en cualquier launchpad, un bot puede comprar justo después de que se cree un token. El creador puede comprar en la misma transacción de creación. Todas las compras y ventas llevan protección de deslizamiento (la web usa 2 %).

### I-6 · Info · Parámetros del constructor (aceptado)
Si se despliega con parámetros distintos de los por defecto, el precio de apertura del pool puede no coincidir con el de la curva. La página `/deploy` y `scripts/deploy.js` usan los valores probados.

## Recomendaciones antes de mainnet
1. Desplegar en **BSC testnet**, crear tokens, comprar, vender y graduar al menos uno de punta a punta con la web.
2. **Auditoría profesional** de los tres contratos (≈470 líneas; suele costar entre 5 000 y 20 000 USD y una o dos semanas).
3. Owner y tesorería en una **multisig** (Safe), no en una cuenta normal.
4. **Verificar el código** en BscScan (comandos en la página `/deploy`).
5. Para las cestas, comprobar cada dirección de acción tokenizada con su emisor oficial.

## Cómo repetir esta revisión
```bash
cd contracts && npm install
npx hardhat test                       # 22 tests
pip install slither-analyzer && slither . --filter-paths "node_modules|src/test" --exclude-informational
```

## Servidor y web (revisión del 4 dic 2026)

Qué se probó, en local con nodo Hardhat, contratos SHAO recién desplegados y el servidor real:

- **Flujo completo en el navegador** con cartera de prueba: crear token, comprar 2 BNB, vender 50 %, graduar a PancakeSwap, comprar una cesta, imagen para compartir. Sin errores de consola.
- **Barrido visual**: 23 rutas × zh/en × oscuro/claro × escritorio/móvil (184 vistas), más `docs.html` y `/deploy`. Sin errores de JavaScript, sin bloqueos de la CSP, sin claves sin traducir.
- **XSS**: token con nombre `<img src=x onerror=…>`, símbolo `<b>X` y descripción con `<script>`. Se muestran como texto en el listado, la ficha, las posiciones y la página para compartir; no se ejecuta nada.
- **Rutas**: `../`, `%2e%2e`, `.env`, `/data`, `/contracts`, `/node_modules` → 404.
- **Metadatos**: solo enlaces `https:`, imágenes jpeg/png/webp de ≤200 KB (SVG rechazado), JSON inválido → 400.

Hallazgos y arreglos:

| # | Nivel | Hallazgo | Estado |
|---|---|---|---|
| W-1 | Media | El límite de 40 escrituras/hora por IP se saltaba cambiando `X-Forwarded-For` o `X-Real-IP` en cada petición | Corregido: esas cabeceras solo se usan detrás del proxy de Railway (o con `TRUST_PROXY=1`), y se toma la última entrada que añade el proxy |
| W-2 | Baja | `ws` (dependencia de ethers) con vulnerabilidad conocida | Corregido: ethers 6.17.0 + `overrides` de `ws` ^8.22.3 → `npm audit` 0 vulnerabilidades |
| W-3 | Baja | Un cuerpo demasiado grande cortaba la conexión en vez de responder | Corregido: responde 413 |
| W-4 | Baja | Faltaban cabeceras de seguridad | Añadidas: CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS bajo https |
| W-5 | Info | El mapa del limitador crecía sin límite | Se purga cada 10 min |
| W-6 | Info | En móvil, algunas pestañas, tablas y nombres largos desbordaban la pantalla | Corregido en CSS |
| W-7 | Info | Los enlaces para compartir usan el host de la petición | Poner `PUBLIC_URL=https://shaobnb.xyz` en Railway |

Pendiente en producción: `PUBLIC_URL`, volumen persistente en `/data` con `DATA_DIR=/data`, y un RPC de BSC de pago en `BSC_RPC` para que el indexador no dependa del público.

---

# ShaoStockLaunchpad (PancakeSwap V3, emparejado con stock tokens)

**Fecha:** 9 de diciembre de 2026
**Alcance:** `src/ShaoStockLaunchpad.sol` (incluye `ShaoStockToken`). Sustituye a `ShaoLaunchpad` en la web.
**Tipo:** revisión interna + tests. **No es una auditoría profesional**: encárgala antes de mover dinero de otros.

## Cómo funciona
Cada lanzamiento despliega un ERC-20 de 1.000 M (sin owner, sin mint, sin tasa), crea un pool PancakeSwap V3 del 1 % TOKEN/STOCK, lo inicializa exactamente en el precio de lanzamiento y mete todo el supply en una posición de un solo lado desde ese precio hasta el tope del rango. El NFT de la posición se queda en el contrato: no existe ninguna función que lo transfiera, reduzca su liquidez o lo queme. `collect(token)` (cualquiera puede llamarla) reparte las comisiones del pool 50 % creador / 50 % tesorería.

## Lo que se comprobó (`test/stock-launchpad.test.js`, 10 tests, y `test/fork.bsc.js`)
- `getSqrtRatioAtTick` cae exactamente en el borde del tick (comprobado contra pools reales de Uniswap V3 en 8 ticks, incluidos los extremos, y que `sqrt − 1` da `tick − 1`).
- Todo el supply entra en la posición en los dos órdenes posibles (token0 y token1); 0 stock en el pool al lanzar; el polvo de redondeo (< 10⁶ wei) se quema.
- Suelo: varios compradores compran y luego venden todo; el precio vuelve al tick de lanzamiento (± 1 tick) y no baja de ahí, en los dos órdenes.
- Comisiones: reparto exacto 50/50 en token y en stock; un segundo `collect` paga 0; la liquidez no cambia.
- El ABI no tiene ninguna función para mover, quemar o reducir la posición (lista cerrada de funciones en el test).
- Compra inicial BNB → stock → token en la misma transacción; la comisión de lanzamiento llega a la tesorería; el contrato no se queda BNB.
- Rutas malas, comisión baja, stock no abierto y slippage revierten.
- Pool creado de antemano por un atacante en la dirección predicha → `PoolExists`; reintentar con otro salt funciona.
- Admin: solo el owner; tick múltiplo de 200 y dentro de rango; comisión con tope 0,05 BNB.
- **Fork de BNB Chain mainnet** con PancakeSwap V3 real y los stock tokens reales BABAB, PDDB y BILIon: lanzar con compra inicial, comprar con BNB por el router, vender todo de vuelta a BNB (multicall + unwrap) y cobrar comisiones funcionan en los tres.

## Riesgos conocidos y aceptados
1. **Liquidez de terceros.** Cualquiera puede añadir su propia liquidez al mismo pool por debajo del precio de lanzamiento; con ella, un holder podría vender por debajo del suelo. El suelo garantizado es el de la liquidez del launchpad.
2. **El suelo está en stock tokens.** Si el stock token baja, el suelo en dólares baja con él.
3. **Emisor del stock token.** bStocks y Ondo pueden pausar o bloquear direcciones. Si bloquean el pool, el trading se para; si bloquean al creador, `collect` revierte para todos hasta que el creador cambie su dirección con `setCreator`.
4. **Griefing del pool.** Un atacante que vea la transacción en el mempool puede crear el pool antes; el lanzamiento revierte (solo se pierde gas) y se reintenta con otra dirección.
5. **Poderes del owner.** Abrir/cerrar stocks y fijar su tick (solo afecta a lanzamientos futuros), cambiar la comisión de lanzamiento (tope 0,05 BNB) y la tesorería. No puede tocar posiciones ni comisiones ya generadas. Usa una multisig (Safe) como owner y tesorería.
6. **Liquidez de los stock tokens.** Hoy solo BABAB, PDDB y BILIon tienen pools con BNB/USDT en PancakeSwap; el resto no tiene ruta para comprar con BNB.
