# Auditoría interna de SHAO 芍 (shaobnb.xyz)

**Fecha:** 10 de diciembre de 2026
**Alcance:** contratos desplegados en BNB Chain, servidor (`server.js`, `chain.js`, `og.js`), web (`app.js`, `index.html`, `/deploy`) y textos públicos.
**Tipo:** revisión interna hecha con Claude Code. **No es una auditoría profesional de terceros.** No se puede presentar como «auditado». Para eso hace falta una empresa externa: CertiK, Hacken, PeckShield, Zellic, Cantina u otra parecida.

| Contrato | Dirección | Bloque |
|---|---|---|
| ShaoStockLaunchpad | `0x51b0e11BE529383D714ebC567BBF50c9FbF1B712` | 138558365 |
| ShaoBasketRouter | `0x55c67c9797e5268fBE98E511Ff1d94fDC87660C6` | — |

Compilador: Solidity 0.8.24, optimizer 200, OpenZeppelin 5.

---

## Resumen

| Gravedad | Nº | Estado |
|---|---|---|
| Crítica | 0 | — |
| Alta | 1 | Abierta: requiere una acción tuya (multisig) |
| Media | 5 | 2 corregidas en la web, 3 abiertas |
| Baja | 7 | Abiertas, sin urgencia |
| Informativa | 6 | — |

No hay ninguna forma de que alguien, incluido el admin, saque la liquidez de un token lanzado. Tampoco puede crear tokens nuevos de un lanzamiento ni robar BNB de los usuarios. Lo comprobé leyendo el código y en los tests:
- 32 tests locales;
- 3 tests contra una copia (fork) de BNB Chain con BABAB, PDDB y BILIon reales.

---

## Contratos

### A-1 · ALTA · El admin es una wallet normal (hot wallet)
`owner` y `treasury` de los dos contratos son `0x2385…05AD`, una cuenta de MetaMask. Si alguien roba esa clave:
- puede subir la comisión de lanzamiento hasta 0,05 BNB;
- puede cambiar la tesorería a una dirección suya y llevarse las comisiones futuras;
- puede abrir un «stock» falso para nuevos lanzamientos;
- en el router de cestas, puede registrar una cesta con tokens basura. Quien la compre recibe esos tokens.

**No puede** tocar la liquidez de tokens ya lanzados.
**Arreglo:**
1. Crea un Safe multisig (app.safe.global, red BNB Chain), por ejemplo con 2 de 3 firmantes.
2. Llama a `transferOwnership(safe)` en los dos contratos.
3. Acepta la propiedad desde el Safe con `acceptOwnership()`.
4. Pon la tesorería también en el Safe.

### A-2 · MEDIA · Los stock tokens son actualizables por su emisor
BABAB y PDDB (bStocks) y BILIon (Ondo) son *beacon proxies*. Lo comprobé en la cadena:
- BABAB: beacon `0x156d…93a3`, owner `0x4333…8d0C`.
- BILIon: beacon `0xc046…3315`, owner `0x8860…3b26`. Su implementación tiene `mint` y `burn` con roles.

El emisor puede cambiar el código del token cuando quiera: pausarlo, congelar direcciones o hacer cambios por *splits*. Si congela el pool o el launchpad:
- las compras y ventas del token lanzado se paran;
- `collect()` falla para ese token. Las comisiones no se pierden, se quedan acumuladas en la posición hasta que se pueda volver a transferir.

**Arreglo:** no se puede eliminar, porque es el modelo de las acciones tokenizadas. Ya está explicado en la web. En una versión 2 del contrato conviene pagar las comisiones con un patrón *pull*, para que un token bloqueado no bloquee el otro lado.

### A-3 · MEDIA · Comisión real para el creador: 0,34 %, no 0,5 % · **CORREGIDO en la web**
PancakeSwap V3 se queda ahora mismo el **32 %** de la comisión del pool (`feeProtocol` = 3200/3200, leído en pools reales de BNB Chain). De cada 1 % que paga quien opera:
- 0,32 % se lo queda PancakeSwap;
- 0,34 % va al creador;
- 0,34 % va a la tesorería.

Varios textos daban a entender un 0,5 % para el creador. Corregido en el commit `03e6447`; las estadísticas de ingresos usan ahora 0,68 %.

### A-4 · MEDIA · El «precio suelo» no es absoluto · **CORREGIDO en la web**
Por debajo del precio de lanzamiento no hay liquidez **del launchpad**. Pero cualquiera puede añadir su propia liquidez a ese pool por debajo del suelo, y entonces los vendedores pueden vender más barato. Además, el suelo está en stock token: si la acción baja, el suelo en dólares baja con ella. El texto de portada decía «el precio no puede bajar del precio de lanzamiento»; ahora dice «no hay liquidez de lanzamiento por debajo».

### A-5 · BAJA · Bloqueo de un lanzamiento creando el pool antes (*griefing*)
La dirección del token depende de `(sender, salt, block.number)`. Un bot que vea la transacción en el mempool podría crear el pool en el mismo bloque. El lanzamiento revierte con `PoolExists`: el usuario pierde el gas, no el dinero, y puede reintentar (la web usa un salt aleatorio).

### A-6 · BAJA · El admin puede cambiar la comisión justo antes de un lanzamiento
`launch()` cobra el `launchFee` del momento y el resto del BNB se usa en la compra inicial. Si el admin sube la comisión (máximo 0,05), la compra se reduce. `minTokensOut`, que la web pone al 95 %, hace que la transacción revierta en vez de perder dinero. En una v2 se arregla con un parámetro `maxFee`.

### A-7 · BAJA · Cambiar el creador se hace en un solo paso
`setCreator` no pide confirmación al receptor. Si el creador se equivoca de dirección, pierde las comisiones futuras.

### A-8 · BAJA · Tokens enviados por error al launchpad se quedan atrapados
No hay función de rescate. Es a propósito: así el admin no puede tocar nada.

### A-9 · INFO · Lo que el contrato garantiza
Comprobado en el código y en los tests:
- Suministro fijo de 1.000 millones. Sin owner, sin mint, sin impuestos y sin lista negra en el token lanzado.
- Todo el suministro va a la posición; el polvo de redondeo se quema en `0x…dEaD`.
- No hay ninguna función que transfiera, reduzca o queme la NFT de liquidez. No hay `delegatecall` ni proxy: el contrato no se puede actualizar.
- `onERC721Received` solo acepta NFTs del gestor de posiciones de PancakeSwap.
- `launch()` y `collect()` tienen protección contra reentrada.
- `getSqrtRatioAtTick` es la misma matemática que TickMath de Uniswap/PancakeSwap y está comprobada en los tests.
- La comisión de lanzamiento tiene un máximo fijo en el código de 0,05 BNB. La de cestas, del 1 %.

### Router de cestas
- **B-1 · MEDIA · Liquidez de los tokens de la cesta.** Usa PancakeSwap **V2**. Leído en la cadena:
  - JDon, BIDUon y LIon casi no tienen liquidez. Con 0,01 BNB de JDon recibirías unos $0,01 en tokens.
  - Una cesta «ADR 6» haría perder la mitad del dinero a quien la comprara.
  - **No registres cestas con tokens sin liquidez.** BABAB, PDDB y BILIon sí tienen liquidez en V2.
- **B-2 · BAJA.** En `sell()` solo hay una protección de deslizamiento total (`minBNBOut`), no una por token. Es suficiente, porque el total es lo que importa al usuario.
- **B-3 · INFO.** `buy()` envía los tokens directamente al comprador; el router nunca custodia nada. `withdrawFees()` solo puede pagar a la tesorería. `receive()` solo acepta BNB del router de PancakeSwap.

---

## Servidor y web

### S-1 · MEDIA · Comprobar que Railway tiene un volumen en `/data` · **CORREGIDO**: volumen en `/data` y `DATA_DIR=/data`; un archivo de prueba sobrevivió a dos redespliegues
Las imágenes y descripciones de los tokens, los índices publicados y los «喊单» se guardan en `DATA_DIR`. En tus variables de Railway no aparece `DATA_DIR`. Si el servicio **no tiene un volumen**, todo eso se borra en cada despliegue, y los tokens lanzados se quedan sin imagen.
**Arreglo:**
1. En Railway → servicio → **Settings → Volumes**, añade un volumen montado en `/data`.
2. Añade la variable `DATA_DIR=/data`.

### S-2 · BAJA · CSP con `'unsafe-inline'` en scripts
Hay dos scripts dentro de `index.html`. La CSP lo permite, y eso reduce la protección contra XSS. No encontré ningún XSS: todo texto de usuario pasa por `esc()` y los enlaces solo aceptan `https://`. Aun así, mover esos scripts a archivos aparte permitiría quitar `'unsafe-inline'`.

### S-3 · BAJA · `/api/meta` sin firma
Cualquiera puede subir imágenes de hasta unos 270 KB, con un límite de 40 al día por IP. Con muchas IPs se podría llenar el disco poco a poco.

### S-4 · BAJA · Contadores manipulables
«Seguir» un índice no pide firma: se puede inflar dentro del límite por IP. Los «喊单» requieren firma, pero las wallets son gratis, así que la clasificación se puede llenar de cuentas falsas.

### S-5 · BAJA · Enlaces para compartir sin `PUBLIC_URL` · **CORREGIDO**: `PUBLIC_URL=https://shaobnb.xyz` puesto en Railway
Las tarjetas `/s/...` construyen su URL a partir de la cabecera `X-Forwarded-Host`. Railway la pone bien, pero lo más seguro es fijar `PUBLIC_URL=https://shaobnb.xyz` en Railway.

### S-6 · INFO · Lo que está bien
- Las firmas tienen caducidad de 10 minutos y no se pueden reutilizar.
- La IP del cliente se toma del último `X-Forwarded-For`, así que no se puede falsear.
- La web solo sirve archivos de una lista cerrada; no hay *path traversal*.
- Imágenes: solo jpeg, png o webp en base64 (nada de SVG), servidas con `nosniff`.
- Cabeceras activas: HSTS, `X-Frame-Options`, `frame-ancestors` y `object-src 'none'`.
- En la web: MetaMask tiene prioridad sobre Phantom, compras y ventas tienen deslizamiento del 3 % y la compra inicial del 5 %.
- La página `/#verify` lee los contratos desde el navegador del visitante, no desde nuestro servidor.
- `/deploy` es pública, pero solo sirve para que alguien despliegue **su propia** copia con su wallet. No da ningún permiso sobre tus contratos.

### S-7 · INFO · Falta el código verificado en BscScan · **CORREGIDO**: los dos contratos están verificados en BscScan
Sin código verificado, nadie puede leer el contrato en BscScan. Es lo siguiente que más confianza daría. Necesitas una API key de Etherscan (gratis) y yo lo verifico.

---

## Qué hacer, por orden
1. **Safe multisig** como owner y tesorería de los dos contratos (A-1).
2. **Volumen de Railway** en `/data` y `DATA_DIR=/data` (S-1); de paso, `PUBLIC_URL=https://shaobnb.xyz` (S-5).
3. **Verificar el código en BscScan** (S-7).
4. **No registrar la cesta `adr6`** (B-1).
5. Antes de mover cantidades grandes: **auditoría externa**.
