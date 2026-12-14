import math

import pytest

from app.analysis.snapshot import MarketSnapshot, TFAnalysis
from app.signals.engine import RiskSettings, evaluate

P = 50_000.0


def tf(name, bias, **kw):
    base = dict(tf=name, ok=True, source="test", age_s=1.0, bars=300, close=P, rsi=55, macd_hist=2.0,
                macd_hist_prev=1.0, ema9=P, ema21=P, ema50=P - 100, ema200=P - 2000, atr=100.0, volume_z=0.5,
                trend=bias, bias=bias, structure={"swings": [], "events": [], "fvgs": [], "order_blocks": [],
                                                  "sweeps": [], "levels": []})
    base.update(kw)
    return TFAnalysis(**base)


def long_setup():
    """Todo alineado alcista; entrada en EMA21 de 15m, BOS reciente en 5m, objetivos reales arriba."""
    m15 = tf("15m", "bull", ema21=P - 20, atr=100.0, structure={
        "swings": [{"i": 290, "ts": 0, "price": P - 150, "kind": "low"}, {"i": 280, "ts": 0, "price": P + 160, "kind": "high"}],
        "events": [], "fvgs": [], "order_blocks": [], "sweeps": [], "levels": []})
    h1 = tf("1h", "bull", structure={"swings": [{"i": 280, "ts": 0, "price": P + 420, "kind": "high"}],
                                     "events": [], "fvgs": [], "order_blocks": [], "sweeps": [],
                                     "levels": [{"price": P + 700, "touches": 3, "kind": "resistance"}]})
    m5 = tf("5m", "bull", rsi=58, structure={"swings": [], "events": [{"i": 295, "ts": 0, "kind": "BOS",
                                                                       "direction": "bull", "level": P - 30}],
                                             "fvgs": [], "order_blocks": [], "sweeps": [], "levels": []})
    tfs = {"1M": tf("1M", "bull"), "1w": tf("1w", "bull"), "1d": tf("1d", "bull"), "4h": tf("4h", "bull"),
           "1h": h1, "15m": m15, "5m": m5, "1m": tf("1m", "neutral")}
    return MarketSnapshot(created_at=0, price={"last": P}, price_check={"ok": True, "deviation_pct": 0.01},
                          timeframes=tfs, funding={"rate": 0.0001}, open_interest=None, long_short=None,
                          order_book={"imbalance_0.5": 0.0}, liquidations=None, fear_greed=None)


def test_full_long_setup():
    s = evaluate(long_setup())
    assert s.action == "LONG", [(c.name, c.ok, c.detail) for c in s.checks]
    assert s.stop_loss < P < s.take_profits[0] < s.take_profits[1]
    risk = P - s.stop_loss
    assert s.rr[1] >= 2 and s.rr[0] >= 1
    assert s.rr[0] == pytest.approx((s.take_profits[0] - P) / risk, abs=0.01)
    assert s.max_leverage == min(10, math.floor(1 / (2 * risk / P)))
    assert s.invalidation and s.review_at and s.confidence >= 60


def test_missing_timeframe_waits():
    snap = long_setup()
    snap.timeframes["4h"] = TFAnalysis("4h", False, "fuente caída")
    s = evaluate(snap)
    assert s.action == "ESPERAR" and "faltan 4h" in s.checks[0].detail


def test_stale_data_waits():
    snap = long_setup()
    snap.timeframes["5m"].age_s = 3600
    assert evaluate(snap).action == "ESPERAR"


def test_price_mismatch_waits():
    snap = long_setup()
    snap.price_check = {"ok": False, "reason": "OKX y Coinbase difieren más de un 1 %"}
    assert evaluate(snap).action == "ESPERAR"


def test_htf_conflict_waits():
    snap = long_setup()
    snap.timeframes["1d"].bias = "bear"
    s = evaluate(snap)
    assert s.action == "ESPERAR" and any(c.name.startswith("Semanal") and not c.ok for c in s.checks)


def test_no_5m_entry_without_htf_context():
    snap = long_setup()
    snap.timeframes["4h"].bias = "bear"
    snap.timeframes["1h"].bias = "bear"
    assert evaluate(snap).action == "ESPERAR"


def test_no_room_to_targets_waits():
    snap = long_setup()
    snap.timeframes["1h"].structure["swings"] = []
    snap.timeframes["1h"].structure["levels"] = []
    assert evaluate(snap).action == "ESPERAR"


def test_crowded_funding_lowers_confidence():
    a = evaluate(long_setup())
    snap = long_setup()
    snap.funding = {"rate": 0.001}
    b = evaluate(snap)
    assert b.action == "ESPERAR" or b.confidence < a.confidence


def test_custom_risk_caps_leverage():
    s = evaluate(long_setup(), RiskSettings(max_leverage=3))
    assert s.max_leverage <= 3
