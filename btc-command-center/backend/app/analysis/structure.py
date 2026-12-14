"""Estructura de mercado, con reglas explícitas y deterministas.

Definiciones usadas (documentadas para que BARK pueda explicarlas):
- Swing alto/bajo: máximo (mínimo) mayor (menor) que las `k` velas anteriores y
  mayor o igual (menor o igual) que las `k` siguientes.
- BOS: cierre que rompe el último swing en la dirección de la tendencia vigente.
- CHoCH: primer cierre que rompe el último swing en contra de la tendencia vigente.
- FVG alcista: low[i] > high[i-2]; zona (high[i-2], low[i]). Bajista al revés.
  Se considera rellenado cuando el precio vuelve a cruzar la zona por completo.
- Order block alcista: última vela bajista antes del impulso que produjo un BOS/CHoCH
  alcista. Mitigado si después una vela cierra por debajo de su mínimo.
- Barrido de liquidez alcista: vela cuyo mínimo perfora un swing bajo previo pero
  cierra por encima de él. Bajista al revés.
- S/R: agrupación de swings cuyos precios distan menos de `tol` (en ATR).
Solo se usan velas cerradas.
"""
from __future__ import annotations

from dataclasses import dataclass, field, asdict

import numpy as np
import pandas as pd


@dataclass
class Swing:
    i: int
    ts: int
    price: float
    kind: str  # "high" | "low"


@dataclass
class Event:
    i: int
    ts: int
    kind: str  # "BOS" | "CHoCH"
    direction: str  # "bull" | "bear"
    level: float


@dataclass
class Zone:
    kind: str  # "FVG" | "OB"
    direction: str
    low: float
    high: float
    i: int
    ts: int


@dataclass
class Sweep:
    i: int
    ts: int
    direction: str  # "bull": barrió mínimos; "bear": barrió máximos
    level: float


@dataclass
class Level:
    price: float
    touches: int
    kind: str  # "support" | "resistance"


@dataclass
class Structure:
    trend: str  # "bull" | "bear" | "range"
    swings: list[Swing] = field(default_factory=list)
    events: list[Event] = field(default_factory=list)
    fvgs: list[Zone] = field(default_factory=list)
    order_blocks: list[Zone] = field(default_factory=list)
    sweeps: list[Sweep] = field(default_factory=list)
    levels: list[Level] = field(default_factory=list)

    def to_dict(self):
        return asdict(self)


def swings(df: pd.DataFrame, k: int = 2) -> list[Swing]:
    h, l, ts = df["high"].to_numpy(), df["low"].to_numpy(), df["ts"].to_numpy()
    out = []
    for i in range(k, len(df) - k):
        # estrictamente mayor que la izquierda y mayor o igual que la derecha (empates = un solo swing)
        if h[i] > h[i - k:i].max() and h[i] >= h[i + 1:i + k + 1].max():
            out.append(Swing(i, int(ts[i]), float(h[i]), "high"))
        if l[i] < l[i - k:i].min() and l[i] <= l[i + 1:i + k + 1].min():
            out.append(Swing(i, int(ts[i]), float(l[i]), "low"))
    return out


def breaks(df: pd.DataFrame, sw: list[Swing], k: int = 2) -> tuple[list[Event], str]:
    """Recorre las velas; un swing solo cuenta como confirmado k velas después."""
    c, ts = df["close"].to_numpy(), df["ts"].to_numpy()
    by_confirm: dict[int, list[Swing]] = {}
    for s in sw:
        by_confirm.setdefault(s.i + k, []).append(s)
    last_hi = last_lo = None
    used_hi = used_lo = False
    trend = "range"
    events: list[Event] = []
    for i in range(len(df)):
        for s in by_confirm.get(i, []):
            if s.kind == "high":
                last_hi, used_hi = s, False
            else:
                last_lo, used_lo = s, False
        if last_hi and not used_hi and c[i] > last_hi.price:
            events.append(Event(i, int(ts[i]), "CHoCH" if trend == "bear" else "BOS", "bull", last_hi.price))
            trend, used_hi = "bull", True
        elif last_lo and not used_lo and c[i] < last_lo.price:
            events.append(Event(i, int(ts[i]), "CHoCH" if trend == "bull" else "BOS", "bear", last_lo.price))
            trend, used_lo = "bear", True
    return events, trend


def fvgs(df: pd.DataFrame, keep: int = 3) -> list[Zone]:
    h, l, ts = df["high"].to_numpy(), df["low"].to_numpy(), df["ts"].to_numpy()
    out: list[Zone] = []
    for i in range(2, len(df)):
        if l[i] > h[i - 2]:
            z = Zone("FVG", "bull", float(h[i - 2]), float(l[i]), i, int(ts[i]))
            if not (l[i + 1:] <= z.low).any():
                out.append(z)
        elif h[i] < l[i - 2]:
            z = Zone("FVG", "bear", float(h[i]), float(l[i - 2]), i, int(ts[i]))
            if not (h[i + 1:] >= z.high).any():
                out.append(z)
    bull = [z for z in out if z.direction == "bull"][-keep:]
    bear = [z for z in out if z.direction == "bear"][-keep:]
    return bull + bear


def order_blocks(df: pd.DataFrame, events: list[Event], sw: list[Swing], keep: int = 2) -> list[Zone]:
    o, c, h, l, ts = (df[x].to_numpy() for x in ("open", "close", "high", "low", "ts"))
    out: list[Zone] = []
    for e in events:
        # origen del impulso: último swing opuesto antes de la ruptura
        kind = "low" if e.direction == "bull" else "high"
        prev = [s for s in sw if s.kind == kind and s.i < e.i]
        start = prev[-1].i if prev else max(0, e.i - 10)
        ob = None
        for j in range(e.i, start - 1, -1):
            if (e.direction == "bull" and c[j] < o[j]) or (e.direction == "bear" and c[j] > o[j]):
                ob = j
                break
        if ob is None:
            continue
        z = Zone("OB", e.direction, float(l[ob]), float(h[ob]), ob, int(ts[ob]))
        after = c[e.i + 1:]
        mitigated = (after < z.low).any() if e.direction == "bull" else (after > z.high).any()
        if not mitigated and all(abs(x.low - z.low) > 1e-9 for x in out):
            out.append(z)
    bull = [z for z in out if z.direction == "bull"][-keep:]
    bear = [z for z in out if z.direction == "bear"][-keep:]
    return bull + bear


def sweeps(df: pd.DataFrame, sw: list[Swing], lookback: int = 20, k: int = 2) -> list[Sweep]:
    h, l, c, ts = (df[x].to_numpy() for x in ("high", "low", "close", "ts"))
    out = []
    n = len(df)
    for i in range(max(0, n - lookback), n):
        prior = [s for s in sw if s.i + k < i]
        lows = [s for s in prior if s.kind == "low"]
        highs = [s for s in prior if s.kind == "high"]
        if lows and l[i] < lows[-1].price < c[i]:
            out.append(Sweep(i, int(ts[i]), "bull", lows[-1].price))
        if highs and h[i] > highs[-1].price > c[i]:
            out.append(Sweep(i, int(ts[i]), "bear", highs[-1].price))
    return out


def sr_levels(sw: list[Swing], atr_value: float, price: float, tol: float = 0.5) -> list[Level]:
    if not sw or not atr_value or np.isnan(atr_value):
        return []
    pts = sorted(s.price for s in sw)
    clusters: list[list[float]] = [[pts[0]]]
    for p in pts[1:]:
        if p - clusters[-1][0] <= tol * atr_value:  # ancho máximo del grupo: tol·ATR
            clusters[-1].append(p)
        else:
            clusters.append([p])
    out = [Level(float(np.mean(cl)), len(cl), "support" if np.mean(cl) < price else "resistance")
           for cl in clusters]
    return out


def analyze(df: pd.DataFrame, atr_value: float, k: int = 2) -> Structure:
    """`df` debe contener solo velas cerradas."""
    sw = swings(df, k)
    ev, trend = breaks(df, sw, k)
    price = float(df["close"].iloc[-1])
    return Structure(trend=trend, swings=sw[-12:], events=ev[-6:], fvgs=fvgs(df), order_blocks=order_blocks(df, ev, sw),
                     sweeps=sweeps(df, sw, k=k)[-3:], levels=sr_levels(sw, atr_value, price))
