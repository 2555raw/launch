"""Indicadores técnicos. Funciones puras sobre un DataFrame de velas.

Columnas esperadas: ts (ms, inicio de vela, UTC), open, high, low, close, volume.
Todas las medias usan las convenciones habituales (EMA con alpha=2/(n+1),
RSI y ATR con suavizado de Wilder), para coincidir con TradingView.
"""
from __future__ import annotations

import numpy as np
import pandas as pd


def ema(s: pd.Series, n: int) -> pd.Series:
    out = s.ewm(span=n, adjust=False).mean()
    out.iloc[: n - 1] = np.nan  # no hay EMA fiable sin n velas
    return out


def wilder(s: pd.Series, n: int) -> pd.Series:
    """Media de Wilder sembrada con la media simple de las n primeras."""
    vals = s.to_numpy(dtype=float)
    out = np.full(len(vals), np.nan)
    start = np.argmax(~np.isnan(vals))
    if len(vals) - start < n:
        return pd.Series(out, index=s.index)
    out[start + n - 1] = np.nanmean(vals[start:start + n])
    for i in range(start + n, len(vals)):
        out[i] = (out[i - 1] * (n - 1) + vals[i]) / n
    return pd.Series(out, index=s.index)


def rsi(close: pd.Series, n: int = 14) -> pd.Series:
    d = close.diff()
    up = wilder(d.clip(lower=0), n)
    dn = wilder((-d).clip(lower=0), n)
    rs = up / dn
    out = 100 - 100 / (1 + rs)
    out[(dn == 0) & (up > 0)] = 100.0
    return out


def macd(close: pd.Series, fast=12, slow=26, signal=9) -> pd.DataFrame:
    line = close.ewm(span=fast, adjust=False).mean() - close.ewm(span=slow, adjust=False).mean()
    line.iloc[: slow - 1] = np.nan
    sig = line.ewm(span=signal, adjust=False).mean()
    sig[line.isna()] = np.nan
    return pd.DataFrame({"macd": line, "signal": sig, "hist": line - sig})


def true_range(df: pd.DataFrame) -> pd.Series:
    pc = df["close"].shift()
    return pd.concat([df["high"] - df["low"], (df["high"] - pc).abs(), (df["low"] - pc).abs()], axis=1).max(axis=1)


def atr(df: pd.DataFrame, n: int = 14) -> pd.Series:
    tr = true_range(df)
    tr.iloc[0] = df["high"].iloc[0] - df["low"].iloc[0]
    return wilder(tr, n)


def bollinger(close: pd.Series, n: int = 20, k: float = 2.0) -> pd.DataFrame:
    mid = close.rolling(n).mean()
    sd = close.rolling(n).std(ddof=0)
    return pd.DataFrame({"mid": mid, "upper": mid + k * sd, "lower": mid - k * sd,
                         "width": (2 * k * sd) / mid})


def vwap_session(df: pd.DataFrame) -> pd.Series:
    """VWAP anclado al inicio de cada día UTC (para temporalidades intradía)."""
    tp = (df["high"] + df["low"] + df["close"]) / 3
    day = pd.to_datetime(df["ts"], unit="ms", utc=True).dt.floor("D")
    pv = (tp * df["volume"]).groupby(day).cumsum()
    v = df["volume"].groupby(day).cumsum()
    return pv / v


def vwap_window(df: pd.DataFrame) -> pd.Series:
    """VWAP anclado a la primera vela cargada (para 4H en adelante)."""
    tp = (df["high"] + df["low"] + df["close"]) / 3
    return (tp * df["volume"]).cumsum() / df["volume"].cumsum()


def volume_zscore(vol: pd.Series, n: int = 20) -> pd.Series:
    m = vol.rolling(n).mean().shift()
    s = vol.rolling(n).std(ddof=0).shift()
    return (vol - m) / s
