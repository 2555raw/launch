import pytest

from app.db.models import make_sessionmaker
from app.orders.paper import OrderRequest, PaperBroker, Quote, Rejected, RiskConfig, walk_book

T0 = 1_800_000_000.0 + 3600  # 1 h después de un cambio de funding


def book(mid=50_000.0, step=1.0, size=0.5, n=50):  # noqa: D103
    bids = [(mid - 0.5 - i * step, size) for i in range(n)]
    asks = [(mid + 0.5 + i * step, size) for i in range(n)]
    return bids, asks


def quote(mid=50_000.0, ts=T0, **kw):
    b, a = book(mid)
    return Quote(last=mid, mark=mid, bids=b, asks=a, ts=ts, **kw)


@pytest.fixture
def br():
    b = PaperBroker(make_sessionmaker("sqlite://"), RiskConfig(), start_balance=10_000)
    with b.sm() as s:
        b._acc(s).last_funding_ts = int(T0) // 28800 * 28800
        s.commit()
    return b


def long_req(**kw):
    d = dict(side="long", qty=0.1, leverage=5, stop_loss=49_000.0, take_profits=[51_000.0, 52_000.0])
    d.update(kw)
    return OrderRequest(**d)


def test_walk_book_average():
    assert walk_book([(100, 1), (101, 1)], 1.5) == pytest.approx((100 + 50.5) / 1.5)
    assert walk_book([(100, 1)], 2) is None


def test_market_long_walks_real_book_and_pays_fee(br):
    b, a = book(size=0.05)
    q = Quote(last=50_000.0, mark=50_000.0, bids=b, asks=a, ts=T0)
    out = br.place(long_req(qty=0.12), q, now=T0)
    pos = br.summary(q, now=T0)["positions"][0]
    # 0.05 @ 50000.5, 0.05 @ 50001.5, 0.02 @ 50002.5
    exp = (0.05 * 50000.5 + 0.05 * 50001.5 + 0.02 * 50002.5) / 0.12
    assert pos["entry_price"] == pytest.approx(exp)
    assert pos["fees"] == pytest.approx(0.12 * exp * 0.0005)
    assert out["order"]["status"] == "filled"


def test_idempotent_client_order_id(br):
    a = br.place(long_req(client_order_id="abc"), quote(), now=T0)
    b = br.place(long_req(client_order_id="abc"), quote(), now=T0 + 1)
    assert b["duplicate"] and a["order"]["id"] == b["order"]["id"]
    assert len(br.summary(quote(), now=T0 + 1)["positions"]) == 1


def test_near_identical_order_is_blocked_unless_confirmed(br):
    br.place(long_req(), quote(), now=T0)
    with pytest.raises(Rejected, match="duplicado"):
        br.place(long_req(), quote(), now=T0 + 2)
    br.place(long_req(allow_duplicate=True), quote(), now=T0 + 2)


@pytest.mark.parametrize("req,msg", [
    (long_req(stop_loss=None), "Stop Loss"),
    (long_req(stop_loss=51_000.0), "lado equivocado"),
    (long_req(take_profits=[48_000.0]), "Take Profit"),
    (long_req(leverage=50), "Apalancamiento"),
    (long_req(qty=0.0005), "Cantidad"),
    (long_req(qty=1.0, stop_loss=48_000.0), "perderías"),
    (long_req(leverage=20, stop_loss=47_000.0, qty=0.05), "liquidación"),
    (long_req(type="limit", limit_price=40_000.0, stop_loss=39_000.0), "limit"),
])
def test_validation_rejects(br, req, msg):
    with pytest.raises(Rejected, match=msg):
        br.place(req, quote(), now=T0)


def test_stale_or_unvalidated_price_blocks(br):
    with pytest.raises(Rejected, match="obsoleto"):
        br.place(long_req(), quote(ts=T0 - 30), now=T0)
    with pytest.raises(Rejected, match="segunda fuente"):
        br.place(long_req(), quote(price_ok=False), now=T0)


def test_stop_loss_closes_with_loss(br):
    br.place(long_req(), quote(), now=T0)
    alerts = br.tick(quote(48_990.0, ts=T0 + 5), now=T0 + 5)
    assert any(a["kind"] == "sl_hit" for a in alerts)
    s = br.summary(quote(48_990.0, ts=T0 + 5), now=T0 + 5)
    assert s["positions"] == [] and s["balance"] < 10_000 - 100
    assert s["pnl_day"] == pytest.approx(s["balance"] - 10_000)


def test_take_profits_partial_then_rest(br):
    br.place(long_req(), quote(), now=T0)
    br.tick(quote(51_000.0, ts=T0 + 5), now=T0 + 5)
    p = br.summary(quote(51_000.0, ts=T0 + 5), now=T0 + 5)["positions"][0]
    assert p["qty"] == pytest.approx(0.05) and p["take_profits"][0]["hit"]
    br.tick(quote(52_000.0, ts=T0 + 10), now=T0 + 10)
    s = br.summary(quote(52_000.0, ts=T0 + 10), now=T0 + 10)
    assert s["positions"] == [] and s["balance"] > 10_000
    h = br.history()
    assert h["stats"]["trades"] == 1 and h["stats"]["wins"] == 1


def test_no_trigger_on_stale_tick(br):
    br.place(long_req(), quote(), now=T0)
    assert br.tick(quote(40_000.0, ts=T0 - 60), now=T0) == []
    assert len(br.summary(quote(), now=T0)["positions"]) == 1


def test_limit_order_fills_as_maker(br):
    br.place(long_req(type="limit", limit_price=49_800.0, stop_loss=49_000.0), quote(), now=T0)
    assert br.summary(quote(), now=T0)["open_orders"]
    br.tick(quote(49_790.0, ts=T0 + 5), now=T0 + 5)
    p = br.summary(quote(49_790.0, ts=T0 + 5), now=T0 + 5)["positions"][0]
    assert p["entry_price"] == 49_800.0 and p["fees"] == pytest.approx(0.1 * 49_800 * 0.0002)


def test_funding_applied_at_boundary(br):
    br.place(long_req(), quote(), now=T0)
    nxt = (int(T0) // 28800 + 1) * 28800 + 1
    alerts = br.tick(quote(ts=nxt, funding_rate=0.0001), now=nxt)
    assert any(a["kind"] == "funding" for a in alerts)
    p = br.summary(quote(ts=nxt), now=nxt)["positions"][0]
    assert p["funding"] == pytest.approx(-0.1 * 50_000 * 0.0001)


def test_liquidation(br):
    br.risk.require_stop_loss = False
    br.risk.max_risk_per_trade_pct = 100
    br.place(long_req(stop_loss=None, leverage=10, take_profits=[]), quote(), now=T0)
    liq = br.summary(quote(), now=T0)["positions"][0]["liq_price"]
    alerts = br.tick(quote(liq - 10, ts=T0 + 5), now=T0 + 5)
    assert any(a["kind"] == "liquidation" for a in alerts)


def test_modify_sl_to_break_even_and_close_partial(br):
    br.place(long_req(), quote(), now=T0)
    pid = br.summary(quote(), now=T0)["positions"][0]["id"]
    p = br.modify(pid, quote(50_600.0, ts=T0 + 5), stop_loss=50_001.0, now=T0 + 5)
    assert p["state"] == "riesgo cero o mejor"
    with pytest.raises(Rejected):
        br.modify(pid, quote(50_600.0, ts=T0 + 5), stop_loss=50_700.0)
    p = br.close_position(pid, quote(50_600.0, ts=T0 + 6), portion=0.5, now=T0 + 6)
    assert p["qty"] == pytest.approx(0.05)


def test_emergency_closes_everything_and_halts(br):
    br.place(long_req(), quote(), now=T0)
    br.place(long_req(type="limit", limit_price=49_500.0, qty=0.02, stop_loss=49_000.0), quote(), now=T0)
    out = br.emergency(quote(ts=T0 + 1), now=T0 + 1)
    assert out["cancelled_orders"] == 1 and len(out["closed_positions"]) == 1
    with pytest.raises(Rejected, match="emergencia"):
        br.place(long_req(qty=0.01), quote(ts=T0 + 30), now=T0 + 30)
    br.resume()
    br.place(long_req(qty=0.01), quote(ts=T0 + 31), now=T0 + 31)


def test_daily_loss_limit_blocks_new_orders(br):
    br.risk.daily_loss_limit_pct = 1.0
    br.place(long_req(), quote(), now=T0)
    br.tick(quote(48_900.0, ts=T0 + 5), now=T0 + 5)  # SL: ≈ -1 %
    with pytest.raises(Rejected, match="pérdida diaria"):
        br.place(long_req(qty=0.01), quote(48_900.0, ts=T0 + 20), now=T0 + 20)


def test_size_for_risk(br):
    out = br.size_for_risk(50_000, 49_000, 1.0, quote())
    # 100 $ / (1000 de distancia + 49,5 de comisiones por BTC) = 0,0953 → 0,095
    assert out["risk_usd"] <= 100 and out["qty"] == pytest.approx(0.095)
