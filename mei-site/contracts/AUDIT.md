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
