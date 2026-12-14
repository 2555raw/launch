# Escritorio de 8 bots — modo práctica

Bot de **paper trading**: lee precios reales de Polymarket (mercados «Up or Down» de 5 y 15 minutos) y de Coinbase, y anota operaciones **ficticias**. No envía órdenes, no usa claves y no toca dinero.

## Cómo usarlo

Necesitas Python 3.9 o superior. No hay que instalar nada.

```bash
python3 desk.py
```

```bash
python3 desk.py --minutos 60 --activos btc,eth --detalle
```

```bash
python3 desk.py --resumen
```

```bash
python3 desk.py --reiniciar
```

`python3 desk.py --help` muestra todos los ajustes (ventaja mínima, fracción de Kelly, topes, comisión…).

## Los 8 bots (funciones de `desk.py`)

1. **Escáner**: busca los mercados abiertos ahora (`btc-updown-5m-<inicio>`…).
2. **Volatilidad**: desviación de los rendimientos de 1 minuto de la última hora (Coinbase).
3. **Pricer**: probabilidad de que el precio acabe por encima de la apertura, `Φ(ln(S/S0) / (σ·√t))`.
4. **Ranker**: compara esa probabilidad con el mejor precio de venta del libro real.
5. **Escéptico**: rechaza si la ventaja es pequeña, es muy pronto o muy tarde, el spread es ancho o ya hay posición.
6. **Riesgo**: fracción de Kelly con topes por operación y pérdida diaria máxima.
7. **Ejecutor**: simula la compra recorriendo el libro de órdenes real.
8. **Registro**: guarda todo en `registro.jsonl` y el saldo en `estado.json`; liquida con el resultado oficial de Polymarket.

## Límites conocidos

- Polymarket resuelve con el precio de Chainlink; el bot usa Coinbase como aproximación para decidir.
- La comisión está en 0 por defecto: ajústala con `--comision` a la real.
- Un resultado bueno en práctica no garantiza nada con dinero real.
