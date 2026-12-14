"""API del BTC Command Center (fase 4: datos de mercado y motor de análisis)."""
from __future__ import annotations

import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.analysis.snapshot import build_snapshot
from app.market.data import TIMEFRAMES, MarketData
from app.signals.engine import RULES_VERSION, RiskSettings, evaluate
from app.config import settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.md = MarketData()
    yield
    await app.state.md.close()


app = FastAPI(title="BTC Command Center", version="0.4.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_methods=["GET", "POST"],
                   allow_headers=["*"])


@app.get("/api/health")
async def health():
    return {"ok": True, "time": time.time(), "mode": "PAPER", "live_trading_enabled": False,
            "rules_version": RULES_VERSION}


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
    df = r.value
    return {"source": r.source, "age_s": round(r.age, 1), "candles": df.to_dict(orient="records")}


@app.get("/api/services")
async def services():
    snap = await build_snapshot(app.state.md)
    out = snap.services
    out["exchange binance"] = {"status": "no configurado", "reason": "fase 6"}
    out["exchange bybit"] = {"status": "no configurado", "reason": "fase 6"}
    out["llm (agentes)"] = {"status": "configurado" if settings.anthropic_api_key else "no configurado",
                            "reason": None if settings.anthropic_api_key else "falta ANTHROPIC_API_KEY (fase 3)"}
    return out


@app.get("/api/bark/signal")
async def bark_signal():
    snap = await build_snapshot(app.state.md)
    return evaluate(snap, RiskSettings()).to_dict()
