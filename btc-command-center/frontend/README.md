# Frontend — BTC Command Center

Next.js 15 + React 19 + TypeScript + Tailwind 4 + TradingView lightweight-charts.

## Arrancar (con el backend ya corriendo en el puerto 8000)

```bash
cd btc-command-center/frontend
```

```bash
npm install
```

```bash
npm run dev
```

Abre http://localhost:3000. Si el backend está en otra dirección: `BACKEND_URL` (REST, lo reenvía Next) y `NEXT_PUBLIC_WS_URL` (WebSocket).

## Secciones

| Sección | Qué funciona ya |
|---|---|
| Office | Oficina pixel art con BARK, MAX, NOVA, QUANT y ATLAS. Pantallas con datos reales (precio, Fear & Greed, equity, servicios, win rate). Estados reales. Clic → panel del agente; BARK da su señal |
| Trading Dashboard | Precio, 24 h, funding, open interest, Fear & Greed, long/short, estado y sesgo del mercado, balance y PnL día/semana/mes, velas en 8 temporalidades con volumen y EMA 21/50/200, última señal de BARK dibujada en el gráfico, orden con resumen y confirmación |
| BARK AI | «¿Se shortea o se longea?», «¿Qué niveles vigilo?», «¿Qué está pasando con BTC?» con datos reales. Chat libre: fase 3 |
| Active Trades | Posiciones con PnL flotante, ROE, R, riesgo inicial, liquidación; cerrar, cerrar 50 %, SL a break even, mover SL; cancelar limit; botón de emergencia con doble confirmación |
| Market Analysis | Tabla de las 8 temporalidades y estructura (BOS/CHoCH, FVG, order blocks, barridos, S/R), order book y liquidaciones |
| Portfolio | Estadísticas, historial, registro de eventos y reinicio de la cuenta de práctica |
| Backtesting | Aviso: fase 9 |
| Agent Management | Qué hace cada agente (conectado o no) y estado de cada servicio |
| Settings | Límites de riesgo editables, modo y credenciales necesarias |

La barra superior muestra en vivo BTC, ETH, SOL, BNB, HYPE, XRP, DOGE, ADA, TRX, AVAX, SUI, LINK, LTC, DOT y NEAR (spot OKX).
