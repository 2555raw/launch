# Backend — BTC Command Center

Fase 4 terminada: datos de mercado reales y motor de análisis multitemporal.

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

## Fuentes

- OKX `BTC-USDT-SWAP` (velas, ticker, funding, open interest, long/short, libro completo, liquidaciones).
- Coinbase spot: segunda fuente para validar el precio (si difieren más de un 1 %, no hay señal).
- alternative.me: Fear & Greed.
- **No conectado:** mapa de calor de liquidaciones (requiere API de pago, por ejemplo CoinGlass).
- Binance y Bybit: fase 6, desde un servidor en una región donde respondan.

Las reglas de señales están documentadas al principio de `app/signals/engine.py` (versión `v1`).
