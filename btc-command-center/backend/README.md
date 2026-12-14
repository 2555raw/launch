# Backend — BTC Command Center

Fases 4 y 5 terminadas: datos de mercado reales, motor de análisis multitemporal y paper trading con precios reales.

## Arrancar

```bash
cd btc-command-center/backend
```

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
```

```bash
.venv/bin/uvicorn app.main:app --port 8000
```

```bash
.venv/bin/python -m pytest -q
```

## Endpoints

| Ruta | Qué devuelve |
|---|---|
| `GET /api/health` | Estado y modo (siempre PAPER por ahora) |
| `GET /api/market/snapshot` | Las 8 temporalidades con indicadores y estructura, funding, OI, long/short, order book, liquidaciones, Fear & Greed, y el estado de cada fuente |
| `GET /api/market/candles/{tf}` | Velas (`1m 5m 15m 1h 4h 1d 1w 1M`) |
| `GET /api/bark/signal` | LONG / SHORT / ESPERAR con niveles y todas las comprobaciones |
| `GET /api/services` | Qué está conectado y qué no |
| `GET /api/markets` | Precios spot reales de BTC, ETH, SOL, BNB, HYPE, XRP, DOGE, ADA, TRX, AVAX, SUI, LINK, LTC, DOT y NEAR |
| `GET /api/paper/account` | Balance, equity, margen, PnL flotante, PnL del día/semana/mes, posiciones y órdenes abiertas |
| `POST /api/paper/orders/preview` | Resumen antes de confirmar: entrada estimada recorriendo el libro real, margen, liquidación, pérdida en SL, beneficio en cada TP |
| `POST /api/paper/orders` | Abre LONG/SHORT market o limit, con SL y hasta 3 TP |
| `DELETE /api/paper/orders/{id}` | Cancela una orden limit |
| `POST /api/paper/positions/{id}/close` | Cierre total o parcial (`portion`) |
| `PATCH /api/paper/positions/{id}` | Mueve SL o cambia TP |
| `POST /api/paper/emergency` | Cancela todo, cierra todo y detiene la cuenta |
| `POST /api/paper/resume` | Reactiva la cuenta |
| `POST /api/paper/reset` | Reinicia la cuenta de práctica (pide escribir `REINICIAR`) |
| `GET /api/paper/history` | Operaciones cerradas, ejecuciones, eventos y estadísticas |
| `GET /api/paper/size` | Tamaño en BTC para arriesgar un % de la cuenta hasta el SL |
| `WS /ws` | Cada 2 s: precio, cuenta y alertas; cada 10 s, precios de las criptos |

## Paper trading: cómo simula

- **Ejecución:** las órdenes market recorren el libro de órdenes real de OKX (5000 niveles), así que el deslizamiento es el real del momento. Comisión taker 0,05 %, maker 0,02 % (limit).
- **Funding:** cada 8 h (00, 08, 16 UTC) con la tasa real de OKX.
- **Margen aislado y liquidación** con margen de mantenimiento del 0,5 %.
- **Supervisor (cada 2 s):** ejecuta órdenes limit, Stop Loss, TP1/TP2/TP3 parciales (50/30/20 % por defecto), liquidaciones y funding; avisa cuando el precio se acerca al SL. Nunca dispara nada con un precio de más de 5 s.

## Reglas del Order Gateway (deterministas, también para LIVE)

Rechaza la orden si: la cuenta está detenida; el precio tiene más de 5 s o no coincide con Coinbase; no hay Stop Loss; el SL o los TP están del lado equivocado; el SL queda más allá de la liquidación; la pérdida en el SL supera el 2 % del equity; no hay margen; la exposición total supera 5× el equity; se ha alcanzado la pérdida diaria del 5 %; o es idéntica a otra de hace menos de 10 s (salvo confirmación). El mismo `client_order_id` nunca abre dos posiciones. Todo se puede ajustar en `RiskConfig` (`app/orders/paper.py`).

## Fuentes

- OKX `BTC-USDT-SWAP` (velas, ticker, funding, open interest, long/short, libro completo, liquidaciones).
- Coinbase spot: segunda fuente para validar el precio (si difieren más de un 1 %, no hay señal).
- alternative.me: Fear & Greed.
- **No conectado:** mapa de calor de liquidaciones (requiere API de pago, por ejemplo CoinGlass).
- Binance y Bybit: fase 6, desde un servidor en una región donde respondan.

Las reglas de señales están documentadas al principio de `app/signals/engine.py` (versión `v1`).
