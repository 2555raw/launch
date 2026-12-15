"""API del BTC Command Center.

Fase 4: datos de mercado y motor de análisis.
Fase 5: paper trading con precios reales, supervisor y WebSocket.
"""
from __future__ import annotations

import asyncio
import logging
import time
from contextlib import asynccontextmanager

import anthropic
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from sqlalchemy import delete, select

from app.agents.chat import MAX_USER_CHARS, PERSONAS, AgentChat, build_context
from app.analysis.snapshot import build_snapshot
from app.config import settings
from app.db.models import ChatMessage, make_sessionmaker
import app.hq.models  # noqa: F401 — registra las tablas hq_* antes de crear la base de datos
from app.hq.api import router as hq_router
from app.hq.coordinator import Coordinator
from app.hq.llm import LLM
from app.hq.market import Market
from app.hq.runner import Runner
from app.hq.secrets import SettingsStore
from app.hq.seed import seed_agents
from app.hq.service import HQ
from app.news.feeds import NewsService
from app.market.data import TIMEFRAMES, MarketData, build_quote, markets, sparklines
from app.orders.paper import OrderRequest, PaperBroker, Rejected, liq_price, walk_book
from app.signals.engine import RULES_VERSION, RiskSettings, evaluate

log = logging.getLogger("command_center")


class Hub:
    """Clientes WebSocket conectados."""
    def __init__(self):
        self.clients: set[WebSocket] = set()

    async def send(self, msg: dict):
        dead = []
        for ws in self.clients:
            try:
                await ws.send_json(msg)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.clients.discard(ws)


async def monitor(app: FastAPI):
    """Cada 2 s: precio real → supervisión de posiciones → difusión por WebSocket."""
    n = 0
    while True:
        try:
            q, why = await build_quote(app.state.md)
            if q is None:
                await app.state.hub.send({"type": "status", "ok": False, "reason": why})
            else:
                alerts = await asyncio.to_thread(app.state.broker.tick, q)
                summary = await asyncio.to_thread(app.state.broker.summary, q)
                msg = {"type": "tick", "ts": time.time(), "price": {"last": q.last, "mark": q.mark,
                                                                    "price_ok": q.price_ok}, "account": summary,
                       "alerts": alerts}
                if n % 5 == 0:
                    mk = await markets(app.state.md)
                    msg["markets"] = mk.value
                await app.state.hub.send(msg)
        except Exception as e:  # el supervisor nunca debe morir
            log.exception("monitor: %s", e)
        n += 1
        await asyncio.sleep(2)


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.md = MarketData()
    app.state.news = NewsService()
    app.state.hub = Hub()
    app.state.broker = PaperBroker(make_sessionmaker(settings.database_url), start_balance=settings.paper_start_balance)
    sm = app.state.broker.sm
    # AI Headquarters: una sola IA privada (clave cifrada en el backend) para el chat y los agentes
    store = SettingsStore(sm)
    app.state.llm = LLM(store)
    app.state.hq = HQ(sm, store, app.state.llm, Market(app.state.md, app.state.broker, app.state.news), notify=app.state.hub.send)
    seed_agents(sm)
    app.state.hq.recover()
    app.state.runner = Runner(app.state.hq)
    app.state.coordinator = Coordinator(app.state.hq)
    app.state.chat_conv_locks = {}
    app.state.chat = AgentChat(None, app.state.llm.model)
    app.state.chat_locks = {a: asyncio.Lock() for a in PERSONAS}
    tasks = [asyncio.create_task(monitor(app))] if settings.run_monitor else []
    if settings.run_monitor:
        tasks.append(asyncio.create_task(app.state.runner.loop()))
    yield
    for t in tasks:
        t.cancel()
    await app.state.md.close()
    await app.state.news.close()


app = FastAPI(title="BTC Command Center", version="0.5.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins,
                   allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"], allow_headers=["*"])
app.include_router(hq_router)


def _sync_chat() -> AgentChat:
    """El chat por agente usa la misma IA privada que el HQ (clave de Settings o del .env)."""
    c, llm = app.state.chat, app.state.llm
    c.client = llm.client() if llm.configured else None
    c.model = llm.model
    return c


# ------------------------------------------------------------------ mercado
@app.get("/api/health")
async def health():
    return {"ok": True, "time": time.time(), "mode": "PAPER", "live_trading_enabled": False,
            "rules_version": RULES_VERSION}


@app.get("/api/markets")
async def get_markets():
    r = await markets(app.state.md)
    if r.value is None:
        raise HTTPException(503, {"source": r.source, "reason": getattr(r, "reason", "no disponible")})
    return {"source": r.source, "age_s": round(r.age, 1), "coins": r.value}


@app.get("/api/markets/sparklines")
async def get_sparklines():
    """Cierres horarios de las últimas 24 h por moneda (null si OKX no las da)."""
    r = await sparklines(app.state.md)
    return {"source": r.source, "series": r.value}


@app.get("/api/news")
async def get_news(lang: str | None = None, coin: str | None = None, source: str | None = None,
                   q: str | None = None, limit: int = 80):
    """Titulares reales de los feeds RSS de los medios (sin resumir ni reescribir)."""
    return await app.state.news.latest(lang=lang, coin=coin, source=source, q=(q or "")[:100] or None, limit=limit)


@app.get("/api/market/snapshot")
async def snapshot():
    return (await build_snapshot(app.state.md)).to_dict()


@app.get("/api/market/candles/{tf}")
async def candles(tf: str, limit: int = 300):
    if tf not in TIMEFRAMES:
        raise HTTPException(404, f"temporalidad desconocida; usa una de {list(TIMEFRAMES)}")
    r = await app.state.md.candles(tf, min(max(limit, 10), 1000))
    if r.value is None:
        raise HTTPException(503, {"source": r.source, "reason": getattr(r, "reason", "no disponible")})
    return {"source": r.source, "age_s": round(r.age, 1), "candles": r.value.to_dict(orient="records")}


@app.get("/api/services")
async def services():
    snap = await build_snapshot(app.state.md)
    out = snap.services
    out["trading paper"] = {"status": "ok", "reason": "precios reales de OKX, ejecución simulada"}
    out["exchange binance"] = {"status": "no configurado", "reason": "fase 6"}
    out["exchange bybit"] = {"status": "no configurado", "reason": "fase 6"}
    llm = app.state.llm
    out["llm (agentes)"] = {"status": "configurado" if llm.configured else "no configurado",
                            "reason": llm.model if llm.configured else "falta la API Key: añádela en Settings"}
    out["telegram"] = {"status": "no configurado", "reason": "fase 7"}
    return out


@app.get("/api/bark/signal")
async def bark_signal():
    return evaluate(await build_snapshot(app.state.md), RiskSettings()).to_dict()


# ------------------------------------------------------------------ paper trading
class OrderIn(BaseModel):
    side: str = Field(pattern="^(long|short)$")
    qty: float = Field(gt=0)
    leverage: int = Field(ge=1, le=125)
    type: str = Field("market", pattern="^(market|limit)$")
    limit_price: float | None = None
    stop_loss: float | None = None
    take_profits: list[float] = []
    tp_portions: list[float] | None = None
    client_order_id: str | None = Field(None, max_length=64)
    allow_duplicate: bool = False
    signal_id: int | None = None


class CloseIn(BaseModel):
    portion: float = Field(1.0, gt=0, le=1)


class ModifyIn(BaseModel):
    stop_loss: float | None = None
    take_profits: list[float] | None = None


class ResetIn(BaseModel):
    balance: float = Field(gt=0, le=10_000_000)
    confirm: str


async def _quote():
    q, why = await build_quote(app.state.md)
    if q is None:
        raise HTTPException(503, {"errors": [f"Sin datos de mercado: {why}"]})
    return q


def _req(o: OrderIn) -> OrderRequest:
    return OrderRequest(**o.model_dump(), source="user")


@app.get("/api/paper/account")
async def account():
    return await asyncio.to_thread(app.state.broker.summary, await _quote())


@app.post("/api/paper/orders/preview")
async def preview(o: OrderIn):
    """Resumen previo a confirmar: lo que pasaría, sin ejecutar nada."""
    q = await _quote()
    br: PaperBroker = app.state.broker
    req = _req(o)
    errors = await asyncio.to_thread(br.validate, req, q)
    if o.type == "market":
        entry = walk_book(q.asks if o.side == "long" else q.bids, o.qty)
    else:
        entry = o.limit_price
    out = {"ok": not errors, "errors": errors, "price_last": q.last, "price_age_s": round(q.age(time.time()), 2)}
    if entry:
        fee = o.qty * entry * (br.risk.taker_fee if o.type == "market" else br.risk.maker_fee)
        out |= {"estimated_entry": entry, "notional": o.qty * entry, "margin": o.qty * entry / o.leverage,
                "fee_open": fee, "liq_price": liq_price(o.side, entry, o.leverage, br.risk.maint_margin_rate),
                "slippage_vs_last_pct": (entry / q.last - 1) * 100}
        if o.stop_loss:
            out["loss_at_sl"] = abs(entry - o.stop_loss) * o.qty + o.qty * (entry + o.stop_loss) * br.risk.taker_fee
        out["profit_at_tps"] = [abs(t - entry) * o.qty - o.qty * (entry + t) * br.risk.taker_fee
                                for t in o.take_profits]
    return out


@app.post("/api/paper/orders")
async def place(o: OrderIn):
    try:
        return await asyncio.to_thread(app.state.broker.place, _req(o), await _quote())
    except Rejected as e:
        raise HTTPException(422, {"errors": e.errors})


@app.delete("/api/paper/orders/{order_id}")
async def cancel(order_id: int):
    try:
        return await asyncio.to_thread(app.state.broker.cancel_order, order_id)
    except Rejected as e:
        raise HTTPException(422, {"errors": e.errors})


@app.post("/api/paper/positions/{pid}/close")
async def close(pid: int, body: CloseIn):
    try:
        return await asyncio.to_thread(app.state.broker.close_position, pid, await _quote(), body.portion)
    except Rejected as e:
        raise HTTPException(422, {"errors": e.errors})


@app.patch("/api/paper/positions/{pid}")
async def modify(pid: int, body: ModifyIn):
    try:
        return await asyncio.to_thread(app.state.broker.modify, pid, await _quote(), body.stop_loss,
                                       body.take_profits)
    except Rejected as e:
        raise HTTPException(422, {"errors": e.errors})


@app.post("/api/paper/emergency")
async def emergency():
    return await asyncio.to_thread(app.state.broker.emergency, await _quote())


@app.post("/api/paper/resume")
async def resume():
    await asyncio.to_thread(app.state.broker.resume)
    return {"halted": False}


@app.post("/api/paper/reset")
async def reset(body: ResetIn):
    if body.confirm != "REINICIAR":
        raise HTTPException(422, {"errors": ["Escribe REINICIAR para confirmar."]})
    await asyncio.to_thread(app.state.broker.reset, body.balance)
    return {"ok": True, "balance": body.balance}


@app.get("/api/paper/history")
async def history(limit: int = 100):
    return await asyncio.to_thread(app.state.broker.history, min(max(limit, 1), 1000))


class RiskIn(BaseModel):
    max_leverage: int | None = Field(None, ge=1, le=50)
    max_risk_per_trade_pct: float | None = Field(None, gt=0, le=5)
    daily_loss_limit_pct: float | None = Field(None, gt=0, le=20)
    max_exposure_x: float | None = Field(None, gt=0, le=10)
    require_stop_loss: bool | None = None


@app.put("/api/paper/risk")
async def update_risk(body: RiskIn):
    """Ajusta los límites de riesgo dentro de rangos seguros (los techos no se pueden superar)."""
    r = app.state.broker.risk
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(r, k, v)
    return {k: getattr(r, k) for k in RiskIn.model_fields}


@app.get("/api/paper/size")
async def size(entry: float, stop: float, risk_pct: float = 1.0):
    if not 0 < risk_pct <= 100 or entry <= 0 or stop <= 0 or entry == stop:
        raise HTTPException(422, {"errors": ["Parámetros inválidos."]})
    return await asyncio.to_thread(app.state.broker.size_for_risk, entry, stop, risk_pct, await _quote())


# ------------------------------------------------------------------ chat de agentes (fase 3)
class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=MAX_USER_CHARS)


def _agent(agent: str) -> str:
    if agent not in PERSONAS:
        raise HTTPException(404, {"errors": ["Agente desconocido."]})
    return agent


def _chat_history(agent: str, limit: int = 200) -> list[dict]:
    with app.state.broker.sm() as s:
        rows = s.scalars(select(ChatMessage).where(ChatMessage.agent == agent)
                         .order_by(ChatMessage.id.desc()).limit(limit)).all()
    return [{"id": m.id, "role": m.role, "content": m.content, "model": m.model, "ts": m.ts} for m in reversed(rows)]


def _chat_save(agent: str, role: str, content: str, model: str | None = None) -> dict:
    with app.state.broker.sm() as s:
        m = ChatMessage(agent=agent, role=role, content=content, model=model)
        s.add(m)
        s.commit()
        return {"id": m.id, "role": m.role, "content": m.content, "model": m.model, "ts": m.ts}


async def _gather_context(agent: str) -> str:
    """Datos reales del momento. Si una fuente falla se marca como no disponible; nunca se rellena."""
    async def safe(coro):
        try:
            return await coro
        except Exception as e:  # noqa: BLE001
            log.warning("contexto %s: %s", agent, e)
            return None
    snap_obj = await safe(build_snapshot(app.state.md))
    snap = snap_obj.to_dict() if snap_obj else None
    sig = evaluate(snap_obj, RiskSettings()).to_dict() if snap_obj else None
    q, _why = await build_quote(app.state.md)
    acc = await asyncio.to_thread(app.state.broker.summary, q) if q else None
    hist = await asyncio.to_thread(app.state.broker.history, 50)
    services_ = await safe(services()) if agent in ("max", "nova") else None
    if snap is not None and agent == "nova":
        mk = await safe(markets(app.state.md))
        snap["_markets"] = [{k: c.get(k) for k in ("symbol", "last", "change_24h_pct")} for c in mk.value
                            if c.get("available")] if mk is not None and mk.value else "no disponible"
    hist_c = {"stats": hist.get("stats"), "ultimas_cerradas": [
        {k: p.get(k) for k in ("id", "side", "entry_price", "net_pnl", "r_multiple", "close_reason")}
        for p in hist.get("closed_positions", [])[:10]]} if hist else None
    return build_context(agent, snap, sig, acc, hist_c, services_)


@app.get("/api/agents/{agent}/chat")
async def chat_history(agent: str):
    c = _sync_chat()
    return {"configured": c.configured, "model": c.model if c.configured else None,
            "messages": await asyncio.to_thread(_chat_history, _agent(agent))}


@app.post("/api/agents/{agent}/chat")
async def chat(agent: str, body: ChatIn):
    agent = _agent(agent)
    if not _sync_chat().configured:
        raise HTTPException(503, {"errors": ["El chat no está conectado: añade tu API Key en Settings."]})
    lock = app.state.chat_locks[agent]
    if lock.locked():
        raise HTTPException(429, {"errors": ["Espera a que termine la respuesta anterior."]})
    async with lock:
        text = body.message.strip()
        history_ = await asyncio.to_thread(_chat_history, agent, 60)
        context = await _gather_context(agent)
        try:
            r = await app.state.chat.reply(agent, history_, text, context)
        except anthropic.AuthenticationError:
            raise HTTPException(502, {"errors": ["La clave de Anthropic no es válida."]})
        except anthropic.PermissionDeniedError:
            raise HTTPException(502, {"errors": ["La clave de Anthropic no tiene permiso para este modelo."]})
        except anthropic.RateLimitError:
            raise HTTPException(503, {"errors": ["Límite de uso de Anthropic alcanzado. Prueba en un rato."]})
        except anthropic.APIStatusError as e:
            log.warning("anthropic %s %s", e.status_code, e.message)
            raise HTTPException(502, {"errors": [f"Error del servicio de IA ({e.status_code})."]})
        except anthropic.APIConnectionError:
            raise HTTPException(503, {"errors": ["No se pudo conectar con el servicio de IA."]})
        # solo se guarda la pregunta si hubo respuesta, para que el historial no quede cojo
        user_msg = await asyncio.to_thread(_chat_save, agent, "user", text)
        bot_msg = await asyncio.to_thread(_chat_save, agent, "assistant", r.text, r.model)
        log.info("chat %s: %s in / %s out tokens", agent, r.input_tokens, r.output_tokens)
        return {"user": user_msg, "reply": bot_msg}


@app.delete("/api/agents/{agent}/chat")
async def chat_clear(agent: str):
    agent = _agent(agent)
    def clear():
        with app.state.broker.sm() as s:
            n = s.execute(delete(ChatMessage).where(ChatMessage.agent == agent)).rowcount
            s.commit()
            return n
    return {"deleted": await asyncio.to_thread(clear)}


# ------------------------------------------------------------------ tiempo real
@app.websocket("/ws")
async def ws(websocket: WebSocket):
    await websocket.accept()
    app.state.hub.clients.add(websocket)
    try:
        while True:
            await websocket.receive_text()  # mantener viva la conexión
    except WebSocketDisconnect:
        app.state.hub.clients.discard(websocket)


# ------------------------------------------------------------------ publicación (contraseña y web)
from app.gateway import install as _install_gateway  # noqa: E402

_install_gateway(app)  # al final: su ruta comodín no tapa ninguna ruta de la API
