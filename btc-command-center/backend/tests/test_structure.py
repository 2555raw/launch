import numpy as np
import pandas as pd

from app.analysis import structure as st


def candles(path):
    """Velas a partir de una secuencia de cierres; mecha de 0,2 a cada lado."""
    c = np.array(path, dtype=float)
    o = np.r_[c[0], c[:-1]]
    return pd.DataFrame({"ts": np.arange(len(c)) * 60_000, "open": o, "high": np.maximum(o, c) + 0.2,
                         "low": np.minimum(o, c) - 0.2, "close": c, "volume": 1.0})


def zigzag(points, steps=4):
    out = []
    for a, b in zip(points, points[1:]):
        out += list(np.linspace(a, b, steps, endpoint=False))
    return out + [points[-1]]


def test_uptrend_produces_bull_bos():
    df = candles(zigzag([100, 110, 105, 115, 110, 120, 114, 125]))
    sw = st.swings(df)
    ev, trend = st.breaks(df, sw)
    assert trend == "bull"
    assert any(e.kind == "BOS" and e.direction == "bull" for e in ev)


def test_reversal_produces_choch():
    df = candles(zigzag([100, 110, 105, 115, 110, 120, 112, 117, 100, 106, 95]))
    ev, trend = st.breaks(df, st.swings(df))
    assert trend == "bear"
    assert any(e.kind == "CHoCH" and e.direction == "bear" for e in ev)


def test_bull_fvg_detected_and_filled():
    df = pd.DataFrame({"ts": range(5), "open": [100, 101, 103, 106, 106], "high": [101, 103, 108, 107, 107],
                       "low": [99, 100, 105, 102.5, 106], "close": [101, 103, 107, 106, 106.5], "volume": 1.0})
    z = st.fvgs(df)
    assert len(z) == 1 and z[0].direction == "bull" and (z[0].low, z[0].high) == (101, 105)
    filled = pd.concat([df, pd.DataFrame({"ts": [5], "open": [106], "high": [106], "low": [100.5],
                                          "close": [102], "volume": [1.0]})], ignore_index=True)
    assert st.fvgs(filled) == []


def test_liquidity_sweep_bull():
    path = zigzag([100, 95, 102, 97, 103], steps=4)
    df = candles(path)
    # vela final perfora el swing bajo (~97) y cierra por encima
    df.loc[len(df)] = [len(df) * 60_000, 103, 103.2, 96.0, 102.5, 1.0]
    sw = st.swings(df)
    lows = [s.price for s in sw if s.kind == "low"]
    out = st.sweeps(df, sw)
    assert out and out[-1].direction == "bull" and out[-1].level == lows[-1]


def test_sr_levels_do_not_chain():
    sw = [st.Swing(i, i, p, "low") for i, p in enumerate([100, 100.4, 100.8, 101.2, 101.6, 102.0])]
    lv = st.sr_levels(sw, atr_value=1.0, price=110, tol=0.5)
    assert all(l.touches <= 2 for l in lv)
