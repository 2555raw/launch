import numpy as np
import pandas as pd
import pytest

from app.analysis import indicators as ind


def frame(closes, spread=1.0, vol=10.0):
    c = pd.Series(closes, dtype=float)
    return pd.DataFrame({"ts": np.arange(len(c)) * 60_000, "open": c.shift().fillna(c[0]), "high": c + spread,
                         "low": c - spread, "close": c, "volume": vol})


def test_ema_matches_recurrence():
    s = pd.Series(np.linspace(1, 50, 50))
    e = ind.ema(s, 10)
    assert e[:9].isna().all()
    ref = s.iloc[0]
    a = 2 / 11
    for x in s.iloc[1:]:
        ref = a * x + (1 - a) * ref
    assert e.iloc[-1] == pytest.approx(ref)


def test_rsi_extremes_and_wilder_example():
    up = pd.Series(np.arange(1, 40, dtype=float))
    assert ind.rsi(up).iloc[-1] == pytest.approx(100)
    down = pd.Series(np.arange(40, 1, -1, dtype=float))
    assert ind.rsi(down).iloc[-1] == pytest.approx(0)
    # cálculo de Wilder independiente: media simple de 14 y luego suavizado
    x = pd.Series([44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.10, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61,
                   46.28, 46.28, 46.00, 46.03, 46.41, 46.22, 45.64])
    d = x.diff().to_numpy()[1:]
    g, l = np.clip(d, 0, None), np.clip(-d, 0, None)
    ag, al = g[:14].mean(), l[:14].mean()
    for gi, li in zip(g[14:], l[14:]):
        ag, al = (ag * 13 + gi) / 14, (al * 13 + li) / 14
    assert ind.rsi(x).iloc[-1] == pytest.approx(100 - 100 / (1 + ag / al))


def test_atr_constant_range():
    df = frame([100.0] * 40, spread=2.0)
    assert ind.atr(df).iloc[-1] == pytest.approx(4.0)


def test_bollinger_flat_has_zero_width():
    bb = ind.bollinger(pd.Series([10.0] * 30))
    assert bb["width"].iloc[-1] == 0 and bb["mid"].iloc[-1] == 10


def test_vwap_session_resets_each_day():
    day = 86_400_000
    df = pd.DataFrame({"ts": [0, 60_000, day, day + 60_000], "high": [11, 21, 31, 41], "low": [9, 19, 29, 39],
                       "close": [10, 20, 30, 40], "volume": [1, 1, 1, 3]})
    v = ind.vwap_session(df)
    assert v.iloc[1] == pytest.approx(15)
    assert v.iloc[3] == pytest.approx((30 + 40 * 3) / 4)


def test_macd_hist_is_line_minus_signal():
    m = ind.macd(pd.Series(np.sin(np.arange(100) / 5) * 10 + 100))
    last = m.iloc[-1]
    assert last["hist"] == pytest.approx(last["macd"] - last["signal"])
