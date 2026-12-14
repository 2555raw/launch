# AI Pixel Trading Office — BTC Command Center

Arquitectura y plan de trabajo. Estado: **fases 4, 5, 1 y 2 terminadas** (datos reales, motor de análisis, paper trading, oficina y dashboard; ver `backend/README.md` y `frontend/README.md`). Orden de fases aprobado: 4 → 5 → 1/2 → 3 → 7 → 9 → 8 → 6 → 10.

## Principios no negociables

1. **PAPER por defecto.** LIVE desactivado; se activa por variable de entorno en el servidor *y* con un interruptor en Settings, y cada orden real pide confirmación con resumen.
2. **La IA nunca ejecuta.** Los agentes (LLM) solo *proponen*. Toda orden pasa por el **Order Gateway**, que es código determinista: valida precio, cantidad, apalancamiento, límites de riesgo, frescura de datos y duplicados.
3. **Las señales salen de números, no del LLM.** El motor de análisis calcula indicadores y niveles con código; el LLM recibe esos números y los explica. Si un dato falta o está viejo, BARK lo dice y responde ESPERAR.
4. **Nada simulado que parezca real.** Cada servicio muestra `conectado / no configurado / caído`. Sin claves, no hay datos inventados.
5. **Claves solo en el backend**, en variables de entorno, con permisos de trading **sin retiradas**.

## Stack

| Capa | Elección | Por qué |
|---|---|---|
| Frontend | Next.js 15 + React + TypeScript + Tailwind | Lo pediste; rutas y SSR |
| Oficina pixel art | Canvas 2D propio (sprites generados por código) | Ligero, sin motor de juego |
| Gráficos | TradingView *lightweight-charts* | Velas profesionales, gratis |
| Backend | **Python 3.12 + FastAPI** | Mejor ecosistema para análisis (pandas, numpy) y `ccxt` para exchanges |
| Exchanges | `ccxt` (Binance USDⓈ-M Futures, Bybit linear) | Una sola interfaz para los dos |
| Tiempo real | WebSockets de los exchanges → backend → WebSocket al navegador | |
| Base de datos | PostgreSQL 16 (+ SQLAlchemy, Alembic) | Operaciones, señales, memoria, informes |
| Caché / tareas | Redis + workers (arq) | Velas en caché, análisis periódico, alertas |
| LLM | Claude API (Anthropic) con *tool use* | Los agentes llaman a herramientas del backend en vez de inventar |
| Auth | Usuario único, contraseña + sesión con cookie httpOnly; opcional TOTP | Es tu centro personal |
| Notificaciones | En la app (WebSocket) + adaptador Telegram listo | |
| Despliegue | Docker Compose (local) → un servidor en región permitida | Ver «Ubicación» |

## Módulos

```
btc-command-center/
  frontend/            Next.js: Office, Dashboard, BARK AI, Active Trades, Market Analysis,
                       Portfolio, Backtesting, Agent Management, Settings
  backend/
    app/api/           Rutas REST + WebSocket
    app/market/        Velas multitemporales, order book, funding, OI, liquidaciones, F&G
    app/analysis/      Indicadores (RSI, MACD, EMA 9/21/50/200, VWAP, BB, ATR),
                       estructura (swings, BOS, CHoCH, FVG, order blocks, barridos, S/R)
                       → produce un «MarketSnapshot» numérico por temporalidad
    app/signals/       Reglas deterministas: snapshot → LONG / SHORT / ESPERAR + niveles
    app/agents/        BARK, MAX, NOVA, QUANT, ATLAS: prompts, herramientas, memoria
    app/orders/        Order Gateway: validación, idempotencia, paper engine, adaptadores live
    app/risk/          Tamaño de posición, pérdida diaria, exposición, apalancamiento máx.
    app/monitor/       Supervisión de operaciones abiertas → alertas
    app/backtest/      Motor de backtesting con comisiones, slippage y funding
    app/notify/        In-app + Telegram
    app/db/            Modelos y migraciones
  docker-compose.yml   postgres, redis, backend, worker, frontend
```

## Cómo responde BARK a «¿LONG o SHORT?»

1. Pide al backend un `MarketSnapshot` fresco (8 temporalidades, de mensual a 1 m). Si algún dato tiene más de N segundos → ESPERAR, «datos obsoletos».
2. El módulo `signals` aplica reglas fijas y versionadas: el sesgo lo marcan semanal y diario; 4H/1H dan el contexto; 15M/5M buscan la entrada; 1M afina. **Sin alineación de superiores no hay señal en 5M.**
3. Si hay setup: entrada, SL por estructura/ATR, TP1–TP3 por liquidez y niveles, R:R, apalancamiento máximo según el SL y tu riesgo por operación, confianza, invalidación, cuándo revisar.
4. El LLM recibe todo eso y lo explica en español. No puede cambiar números.
5. Se guarda la señal; al vencer, ATLAS compara con lo que pasó → **informe de precisión real**, no «aprendizaje» inventado.

## Agentes

| Agente | Función real | Herramientas |
|---|---|---|
| **BARK** 🐕 | Análisis BTC, señales, supervisión de operaciones, «¿cerramos?» | snapshot, señales, posiciones, proponer orden |
| **MAX** — CEO | Resumen diario, estado de servicios, coordina | estado del sistema, resúmenes de los demás |
| **NOVA** — Research | Calendario macro, noticias, FED | fuente de noticias y calendario (requiere API) |
| **QUANT** — Riesgo | Tamaño, drawdown, exposición, veto de órdenes | módulo risk |
| **ATLAS** — Datos | Win rate, precisión de señales, informes, backtests | db, backtest |

## Ubicación del servidor (importante)

Desde este entorno de desarrollo (EE. UU.), Binance responde **451** y Bybit **403**: bloquean por región. El backend debe ejecutarse en un servidor de un país donde tu cuenta de Binance/Bybit Futures esté permitida (por ejemplo, un VPS en Europa o Asia), y nunca para saltarse una restricción que te aplique a ti. Mientras tanto, para desarrollar, el motor usa datos públicos de **OKX** y **Coinbase**, que sí responden aquí, marcando siempre la fuente en pantalla.

## Lo que tendrás que configurar (cuando llegue cada fase)

| Variable | Para qué | Fase |
|---|---|---|
| `ANTHROPIC_API_KEY` | Que los agentes conversen | 3 |
| `BINANCE_API_KEY` / `BINANCE_API_SECRET` | Live en Binance Futures (sin permiso de retiro, con lista de IPs) | 6 |
| `BYBIT_API_KEY` / `BYBIT_API_SECRET` | Live en Bybit | 6 |
| `LIVE_TRADING_ENABLED=false` | Interruptor maestro | 6 |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | Avisos al móvil | 7 |
| API de noticias / calendario macro | NOVA | 8 |
| `DATABASE_URL`, `REDIS_URL`, `APP_PASSWORD` | Infraestructura | 1–2 |

## Fases

| Fase | Entregable comprobable |
|---|---|
| 1 | Oficina pixel art oscura con BARK y el resto del equipo, clic → panel y chat (sin LLM aún, con estado «no conectado») |
| 2 | Dashboard y ticket de órdenes conectados a la API (paper) |
| 3 | BARK con LLM y herramientas |
| 4 | Datos reales multitemporales + motor de análisis con tests |
| 5 | Paper trading completo: posiciones, SL/TP, comisiones, funding, slippage |
| 6 | Live en Binance y Bybit detrás del Order Gateway, botón de emergencia |
| 7 | Supervisión de operaciones, alertas, Telegram |
| 8 | MAX, NOVA, QUANT, ATLAS y su comunicación |
| 9 | Backtesting e informes de precisión |
| 10 | Tests de extremo a extremo, endurecimiento, despliegue |

Orden real de construcción: 4 → 5 → 1/2 → 3 → 7 → 9 → 8 → 6 → 10. Primero los datos y el paper trading, porque todo lo demás depende de ellos; el modo LIVE va casi al final, cuando todo lo anterior esté probado.

## Advertencia honesta

Ningún sistema, incluido este, garantiza beneficios. El apalancamiento puede liquidar la cuenta en minutos. BARK dirá ESPERAR muchas veces, por diseño.
