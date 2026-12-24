# Pearity — launchpad de tokens emparejados con acciones chinas (BNB Chain)

抗量子签名发射平台 — quantum-resistant signature launch platform.

Cada lanzamiento crea un token con un supply fijo de 1B y mete todo el supply en un pool de PancakeSwap V3 (fee del 1%) contra el token on-chain de una acción china (BABAB, JDon, TCENTx…). La liquidez es de un solo lado, desde el precio de lanzamiento hacia arriba, y queda bloqueada para siempre. Cada lanzamiento va firmado con una clave **ML-DSA-44** (FIPS 204), y la clave pública y la firma quedan registradas on-chain para que cualquiera las verifique.

Sitio estático, sin build. Colores: amarillo, blanco pastel y lima, con fondo de anillos y trama de puntos.

```
index.html / index-page.mjs    portada; lista los lanzamientos reales y verifica sus firmas en el navegador
launch.html / launch-page.mjs  "Launch a token": wallet, firma ML-DSA-44, approve y lanzamiento
chain.mjs                      wallet, ABI y dirección del launchpad (LAUNCHPAD)
launch-math.mjs                precio de lanzamiento → tick → sqrtPriceX96 (lo usan la web y los tests)
app.js, styles.css, assets/    interfaz, lista de acciones (direcciones verificadas) y precios en vivo
vendor/chain-libs.js           viem + @noble/post-quantum empaquetados (sin CDN)
contracts/                     PearityLaunchpad.sol, tests contra fork de BNB Chain y script de despliegue
tools/verify-launch.mjs        verifica la firma ML-DSA-44 de un lanzamiento desde sus eventos
AUDIT.md                       auditoría interna
```

## Probar en local

```bash
python3 -m http.server 8000
```

## Tests del contrato (fork de BNB Chain mainnet)

```bash
cd contracts && forge install foundry-rs/forge-std --no-git && forge test
```

## Desplegar en BNB Chain

Necesitas una wallet con algo de BNB para el gas (≈0,01 BNB) y la dirección que recibirá las fees (mejor una multisig).

```bash
cd contracts && TREASURY=0xTuTreasury forge script script/Deploy.s.sol --rpc-url bsc --broadcast --ledger
```

Después:
1. Pega la dirección que imprime el script en `LAUNCHPAD` dentro de `chain.mjs` y súbelo.
2. Verifica el código en BscScan o Sourcify (`forge verify-contract`).
3. Añade el contrato a la sección "Verified contracts" (`CONTRACTS` en `app.js`).

## Verificar un lanzamiento

```bash
cd tools && npm install && node verify-launch.mjs <launchpad> <id>
```

Para regenerar `vendor/chain-libs.js`: `cd tools && npm run vendor`.
