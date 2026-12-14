"""MarketSnapshot: todo lo que BARK necesita, en números, con fuente y antigüedad."""
from __future__ import annotations

import asyncio
import math
import time
from dataclasses import dataclass, field, asdict
from typing import Any

import numpy as np
import pandas as pd

from app.analysis import indicators as ind
from app.analysis import structure as st
from app.market.data import TIMEFRAMES, MarketData, Unavailable

INTRADAY = {"1m", "5m", "15m", "1h"}
# antigüedad máxima aceptable de cada temporalidad para dar señales
MAX_AGE = {"1m": 30, "5m": 60, "15m": 90, "1h": 180, "4h": 600, "1d": 1800, "1w": 3600, "1M": 7200}


def _f(x) -> float | None:
    if x is None:
        return None
    x = float(x)
    return None if math.isnan(x) else round(x, 6)


@dataclass
class TFAnalysis:
    tf: str
    ok: bool
    reason: str | None = None
    source: str | None = None
    age_s: float | None = None
    bars: int = 0
    last_close_ts: int | None = None
    close: float | None = None
    rsi: float | None = None
    macd: float | None = None
    macd_signal: float | None = None
    macd_hist: float | None = None
    macd_hist_prev: float | None = None
    ema9: float | None = None
    ema21: float | None = None
    ema50: float | None = None
    ema200: float | None = None
    vwap: float | None = None
    vwap_kind: str | None = None
    bb_upper: float | None = None
    bb_mid: float | None = None
    bb_lower: float | None = None
    bb_width: float | None = None
    atr: float | None = None
    atr_pct: float | None = None
    volume: float | None = None
    volume_z: float | None = None
    ema_stack: str | None = None  # "bull" | "bear" | "mixed"
    trend: str | None = None      # estructura
    bias: str | None = None       # estructura + medias
    structure: dict | None = None

    @property
    def fresh(self) -> bool:
        return self.ok and self.age_s is not None and self.age_s <= MAX_AGE[self.tf]


def analyze_tf(tf: str, df: pd.DataFrame, source: str, age: float) -> TFAnalysis:
    closed = df[df["confirm"]].reset_index(drop=True)
    if len(closed) < 30:
        return TFAnalysis(tf, False, f"solo {len(closed)} velas cerradas", source, age, len(closed))
    c = closed["close"]
    e9, e21, e50, e200 = (ind.ema(c, n) for n in (9, 21, 50, 200))
    m = ind.macd(c)
    bb = ind.bollinger(c)
    a = ind.atr(closed)
    vw = ind.vwap_session(closed) if tf in INTRADAY else ind.vwap_window(closed)
    vz = ind.volume_zscore(closed["volume"])
    r = ind.rsi(c)
    last = len(closed) - 1
    close = float(c.iloc[-1])
    atr_v = float(a.iloc[-1])
    s = st.analyze(closed, atr_v)

    vals = [e9.iloc[-1], e21.iloc[-1], e50.iloc[-1]]
    if any(np.isnan(v) for v in vals):
        stack = None
    elif vals[0] > vals[1] > vals[2]:
        stack = "bull"
    elif vals[0] < vals[1] < vals[2]:
        stack = "bear"
    else:
        stack = "mixed"

    # sesgo: estructura manda; las medias confirman o neutralizan
    e200v = e200.iloc[-1]
    above200 = None if np.isnan(e200v) else close > e200v
    bias = "neutral"
    if s.trend == "bull" and stack != "bear" and above200 is not False:
        bias = "bull"
    elif s.trend == "bear" and stack != "bull" and above200 is not True:
        bias = "bear"
    elif s.trend == "range" and stack in ("bull", "bear") and above200 is (stack == "bull"):
        bias = stack

    return TFAnalysis(
        tf=tf, ok=True, source=source, age_s=round(age, 1), bars=len(closed),
        last_close_ts=int(closed["ts"].iloc[-1]), close=close,
        rsi=_f(r.iloc[-1]), macd=_f(m["macd"].iloc[-1]), macd_signal=_f(m["signal"].iloc[-1]),
        macd_hist=_f(m["hist"].iloc[-1]), macd_hist_prev=_f(m["hist"].iloc[-2]),
        ema9=_f(e9.iloc[-1]), ema21=_f(e21.iloc[-1]), ema50=_f(e50.iloc[-1]), ema200=_f(e200v),
        vwap=_f(vw.iloc[-1]), vwap_kind="sesión UTC" if tf in INTRADAY else "ventana cargada",
        bb_upper=_f(bb["upper"].iloc[-1]), bb_mid=_f(bb["mid"].iloc[-1]), bb_lower=_f(bb["lower"].iloc[-1]),
        bb_width=_f(bb["width"].iloc[-1]), atr=_f(atr_v), atr_pct=_f(atr_v / close * 100),
        volume=_f(closed["volume"].iloc[last]), volume_z=_f(vz.iloc[-1]),
        ema_stack=stack, trend=s.trend, bias=bias, structure=s.to_dict())


@dataclass
class MarketSnapshot:
    created_at: float
    price: dict | None
    price_check: dict
    timeframes: dict[str, TFAnalysis]
    funding: dict | None
    open_interest: dict | None
    long_short: dict | None
    order_book: dict | None
    liquidations: dict | None
    fear_greed: dict | None
    services: dict[str, dict] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        d = asdict(self)
        d["timeframes"] = {k: asdict(v) | {"fresh": v.fresh} for k, v in self.timeframes.items()}
        return d


def book_summary(book: dict, price: float) -> dict:
    """Profundidad dentro de ±0,5 % y ±1 %, desequilibrio y muros más grandes."""
    out: dict[str, Any] = {}
    for pct in (0.5, 1.0):
        b = sum(s for p, s in book["bids"] if p >= price * (1 - pct / 100))
        a = sum(s for p, s in book["asks"] if p <= price * (1 + pct / 100))
        out[f"bid_btc_{pct}"] = round(b, 3)
        out[f"ask_btc_{pct}"] = round(a, 3)
        out[f"imbalance_{pct}"] = round((b - a) / (b + a), 3) if b + a else None
    out["bid_wall"] = max(book["bids"], key=lambda x: x[1], default=None)
    out["ask_wall"] = max(book["asks"], key=lambda x: x[1], default=None)
    out["spread"] = round(book["asks"][0][0] - book["bids"][0][0], 2) if book["asks"] and book["bids"] else None
    return out


def liq_summary(rows: list[dict], now_ms: int) -> dict:
    recent = [r for r in rows if now_ms - r["ts"] <= 3600_000]
    longs = sum(r["btc"] for r in recent if r["side"] == "long")
    shorts = sum(r["btc"] for r in recent if r["side"] == "short")
    return {"window": "última hora, solo OKX", "long_btc": round(longs, 3), "short_btc": round(shorts, 3),
            "count": len(recent)}


async def build_snapshot(md: MarketData) -> MarketSnapshot:
    tfs = list(TIMEFRAMES)
    results = await asyncio.gather(
        *(md.candles(tf) for tf in tfs), md.ticker(), md.coinbase_spot(), md.funding(), md.open_interest(),
        md.long_short_ratio(), md.order_book(), md.liquidations(), md.fear_greed(), md.liquidation_heatmap())
    cand = dict(zip(tfs, results[:len(tfs)]))
    ticker, cb, fund, oi, lsr, book, liq, fng, heat = results[len(tfs):]

    services = {}

    def svc(name, r):
        services[name] = {"status": "ok" if not isinstance(r, Unavailable) else "no disponible",
                          "source": r.source, "age_s": None if isinstance(r, Unavailable) else round(r.age, 1),
                          "reason": getattr(r, "reason", None)}
        return None if isinstance(r, Unavailable) else r.value

    tf_out = {}
    for tf, r in cand.items():
        services[f"velas {tf}"] = {"status": "ok" if not isinstance(r, Unavailable) else "no disponible",
                                   "source": r.source, "reason": getattr(r, "reason", None)}
        if isinstance(r, Unavailable):
            tf_out[tf] = TFAnalysis(tf, False, r.reason, r.source)
        else:
            tf_out[tf] = analyze_tf(tf, r.value, r.source, r.age)

    price = svc("ticker", ticker)
    spot = svc("precio de control", cb)
    check = {"ok": False, "reason": "sin precio"}
    if price and spot:
        dev = abs(price["last"] / spot["price"] - 1) * 100
        check = {"ok": dev < 1.0, "deviation_pct": round(dev, 3), "okx": price["last"], "coinbase": spot["price"],
                 "reason": None if dev < 1.0 else "OKX y Coinbase difieren más de un 1 %"}
    b = svc("order book", book)
    lq = svc("liquidaciones", liq)
    svc("mapa de calor de liquidaciones", heat)
    return MarketSnapshot(
        created_at=time.time(), price=price, price_check=check, timeframes=tf_out,
        funding=svc("funding", fund), open_interest=svc("open interest", oi), long_short=svc("long/short", lsr),
        order_book=book_summary(b, price["last"]) if b and price else None,
        liquidations=liq_summary(lq, int(time.time() * 1000)) if lq is not None else None,
        fear_greed=svc("fear & greed", fng), services=services)
