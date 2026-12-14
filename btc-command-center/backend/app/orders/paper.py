"""Paper trading con precios reales y validación determinista (Order Gateway).

Nada de lo que propone un agente se ejecuta sin pasar por `validate()`.
Las ejecuciones recorren el libro de órdenes REAL (deslizamiento real),
cobran comisión taker/maker, aplican funding cada 8 h y liquidan con margen
aislado. El mismo `validate()` se usará para el modo LIVE (fase 6).
"""
from __future__ import annotations

import time
import uuid
from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.db.models import Account, EventLog, Fill, FundingPayment, Order, Position

SYMBOL = "BTC-USDT"
FUNDING_PERIOD = 8 * 3600


@dataclass
class RiskConfig:
    max_leverage: int = 20
    max_risk_per_trade_pct: float = 2.0     # pérdida máxima si salta el SL, % del equity
    daily_loss_limit_pct: float = 5.0       # bloqueo de nuevas órdenes
    max_exposure_x: float = 5.0             # nocional total / equity
    require_stop_loss: bool = True
    max_price_age_s: float = 5.0
    max_limit_distance_pct: float = 5.0
    min_qty: float = 0.001
    qty_step: float = 0.001
    duplicate_window_s: float = 10.0
    taker_fee: float = 0.0005
    maker_fee: float = 0.0002
    maint_margin_rate: float = 0.005
    near_sl_pct: float = 25.0               # alerta cuando queda <25 % del recorrido hasta el SL


@dataclass
class Quote:
    """Foto del mercado que usa el bróker. Todo real, con su marca de tiempo."""
    last: float
    mark: float
    bids: list[tuple[float, float]]
    asks: list[tuple[float, float]]
    ts: float
    price_ok: bool = True               # validado con segunda fuente
    funding_rate: float | None = None

    def age(self, now: float) -> float:
        return now - self.ts


@dataclass
class OrderRequest:
    side: str                            # long | short
    qty: float
    leverage: int
    type: str = "market"                 # market | limit
    limit_price: float | None = None
    stop_loss: float | None = None
    take_profits: list[float] = field(default_factory=list)
    tp_portions: list[float] | None = None
    client_order_id: str | None = None
    source: str = "user"
    signal_id: int | None = None
    allow_duplicate: bool = False
    symbol: str = SYMBOL


class Rejected(Exception):
    def __init__(self, errors: list[str]):
        super().__init__("; ".join(errors))
        self.errors = errors


def default_portions(n: int) -> list[float]:
    fixed = {0: [], 1: [1.0], 2: [0.5, 0.5], 3: [0.5, 0.3, 0.2]}
    return fixed[n] if n in fixed else [1 / n] * n


def walk_book(levels: list[tuple[float, float]], qty: float) -> float | None:
    """Precio medio de ejecutar `qty` contra el libro. None si no hay profundidad."""
    left, cost = qty, 0.0
    for p, s in levels:
        take = min(left, s)
        cost += take * p
        left -= take
        if left <= 1e-12:
            return cost / qty
    return None


def liq_price(side: str, entry: float, lev: int, mmr: float) -> float:
    return entry * (1 - 1 / lev + mmr) if side == "long" else entry * (1 + 1 / lev - mmr)


def _round_step(x: float, step: float) -> float:
    return round(round(x / step) * step, 10)


def day_start(ts: float) -> float:
    d = datetime.fromtimestamp(ts, timezone.utc)
    return datetime(d.year, d.month, d.day, tzinfo=timezone.utc).timestamp()


class PaperBroker:
    def __init__(self, sm: sessionmaker[Session], risk: RiskConfig | None = None, start_balance: float = 10_000):
        self.sm = sm
        self.risk = risk or RiskConfig()
        with self.sm() as s:
            acc = s.scalar(select(Account).where(Account.mode == "PAPER"))
            if not acc:
                acc = Account(mode="PAPER", exchange="paper", start_balance=start_balance, balance=start_balance,
                              last_funding_ts=int(time.time()) // FUNDING_PERIOD * FUNDING_PERIOD)
                s.add(acc)
                s.commit()
            self.account_id = acc.id

    # ------------------------------------------------------------ utilidades
    def _acc(self, s: Session) -> Account:
        return s.get(Account, self.account_id)

    def _log(self, s: Session, level: str, kind: str, msg: str, **data):
        s.add(EventLog(account_id=self.account_id, level=level, kind=kind, message=msg, data=data))

    def _open_positions(self, s: Session) -> list[Position]:
        return list(s.scalars(select(Position).where(Position.account_id == self.account_id,
                                                     Position.status == "open")))

    def _open_orders(self, s: Session) -> list[Order]:
        return list(s.scalars(select(Order).where(Order.account_id == self.account_id, Order.status == "open")))

    @staticmethod
    def upnl(p: Position, mark: float) -> float:
        return (mark - p.entry_price) * p.qty * (1 if p.side == "long" else -1)

    def _numbers(self, s: Session, q: Quote) -> dict:
        acc = self._acc(s)
        pos = self._open_positions(s)
        orders = self._open_orders(s)
        upnl = sum(self.upnl(p, q.mark) for p in pos)
        used = sum(p.margin for p in pos)
        reserved = sum(o.qty * (o.limit_price or q.last) / o.leverage for o in orders)
        equity = acc.balance + upnl
        exposure = sum(p.qty * q.mark for p in pos) + sum(o.qty * (o.limit_price or q.last) for o in orders)
        return {"balance": acc.balance, "equity": equity, "unrealized": upnl, "used_margin": used,
                "reserved_margin": reserved, "available": acc.balance - used - reserved + min(0.0, upnl),
                "exposure": exposure}

    def _pnl_since(self, s: Session, since: float) -> float:
        fills = s.scalars(select(Fill).where(Fill.account_id == self.account_id, Fill.ts >= since))
        fund = s.scalars(select(FundingPayment).where(FundingPayment.account_id == self.account_id,
                                                      FundingPayment.ts >= since))
        return sum(f.pnl - f.fee for f in fills) + sum(f.amount for f in fund)

    # ------------------------------------------------------------ validación
    def validate(self, req: OrderRequest, q: Quote, now: float | None = None) -> list[str]:
        now = now or time.time()
        r = self.risk
        e: list[str] = []
        with self.sm() as s:
            acc = self._acc(s)
            if acc.halted:
                e.append("Cuenta detenida por el botón de emergencia. Reactívala antes de operar.")
            if req.symbol != SYMBOL:
                e.append(f"Solo se opera {SYMBOL}.")
            if req.side not in ("long", "short"):
                e.append("Dirección inválida (long o short).")
            if req.type not in ("market", "limit"):
                e.append("Tipo de orden inválido (market o limit).")
            if q.age(now) > r.max_price_age_s:
                e.append(f"Precio obsoleto ({q.age(now):.1f} s). No se opera con datos viejos.")
            if not q.price_ok:
                e.append("El precio no coincide con la segunda fuente. Operación bloqueada.")
            if not (1 <= req.leverage <= r.max_leverage):
                e.append(f"Apalancamiento fuera de rango (1–{r.max_leverage}).")
            if req.qty < r.min_qty or abs(_round_step(req.qty, r.qty_step) - req.qty) > 1e-9:
                e.append(f"Cantidad inválida: mínimo {r.min_qty} BTC en pasos de {r.qty_step}.")
            if e and any(x.startswith(("Dirección", "Tipo", "Cantidad", "Apalancamiento")) for x in e):
                return e

            sign = 1 if req.side == "long" else -1
            if req.type == "limit":
                if not req.limit_price or req.limit_price <= 0:
                    return e + ["Una orden limit necesita precio."]
                if abs(req.limit_price / q.last - 1) * 100 > r.max_limit_distance_pct:
                    e.append(f"El precio limit está a más de un {r.max_limit_distance_pct} % del mercado.")
                entry = req.limit_price
            else:
                levels = q.asks if req.side == "long" else q.bids
                entry = walk_book(levels, req.qty)
                if entry is None:
                    return e + ["No hay profundidad suficiente en el libro para esa cantidad."]

            liq = liq_price(req.side, entry, req.leverage, r.maint_margin_rate)
            sl = req.stop_loss
            if sl is None:
                if r.require_stop_loss:
                    e.append("Toda operación necesita Stop Loss (regla de riesgo).")
            else:
                if (entry - sl) * sign <= 0:
                    e.append("El Stop Loss está del lado equivocado del precio de entrada.")
                elif (sl - liq) * sign <= 0:
                    e.append(f"El Stop Loss ({sl:.1f}) queda más allá del precio de liquidación ({liq:.1f}): "
                             "baja el apalancamiento.")
            for tp in req.take_profits:
                if (tp - entry) * sign <= 0:
                    e.append(f"Take Profit {tp:.1f} del lado equivocado.")
            if req.take_profits != sorted(req.take_profits, key=lambda t: t * sign):
                e.append("Los Take Profit deben ir en orden (TP1 el más cercano).")
            if req.tp_portions is not None and (len(req.tp_portions) != len(req.take_profits)
                                                or abs(sum(req.tp_portions) - 1) > 1e-6):
                e.append("Las porciones de TP deben sumar 100 % y coincidir con los TP.")

            n = self._numbers(s, q)
            if sl is not None and n["equity"] > 0:
                loss = abs(entry - sl) * req.qty + req.qty * (entry + sl) * r.taker_fee
                pct = loss / n["equity"] * 100
                if pct > r.max_risk_per_trade_pct:
                    e.append(f"Si salta el SL perderías {pct:.2f} % de la cuenta; el máximo es "
                             f"{r.max_risk_per_trade_pct} %. Reduce el tamaño.")
            margin = req.qty * entry / req.leverage
            if margin + req.qty * entry * r.taker_fee > n["available"]:
                e.append(f"Margen insuficiente: necesitas {margin:.2f} USDT y hay {n['available']:.2f} disponibles.")
            if n["equity"] > 0 and (n["exposure"] + req.qty * entry) / n["equity"] > r.max_exposure_x:
                e.append(f"La exposición total superaría {r.max_exposure_x}× el equity.")
            day_pnl = self._pnl_since(s, day_start(now)) + min(0.0, n["unrealized"])
            if day_pnl <= -r.daily_loss_limit_pct / 100 * (n["equity"] - day_pnl):
                e.append(f"Límite de pérdida diaria alcanzado ({r.daily_loss_limit_pct} %). Sin órdenes nuevas hoy.")
            if not req.allow_duplicate:
                recent = s.scalars(select(Order).where(Order.account_id == self.account_id,
                                                       Order.created_at >= now - r.duplicate_window_s,
                                                       Order.side == req.side, Order.status != "rejected"))
                if any(abs(o.qty - req.qty) < 1e-9 for o in recent):
                    e.append("Orden idéntica hace menos de "
                             f"{r.duplicate_window_s:.0f} s: posible duplicado. Confírmala explícitamente.")
        return e

    # ------------------------------------------------------------ órdenes
    def place(self, req: OrderRequest, q: Quote, now: float | None = None) -> dict:
        now = now or time.time()
        coid = req.client_order_id or uuid.uuid4().hex
        with self.sm() as s:
            existing = s.scalar(select(Order).where(Order.client_order_id == coid))
            if existing:  # idempotencia: la misma orden enviada dos veces no se duplica
                return {"order": self._order_dict(existing), "duplicate": True}
        errors = self.validate(req, q, now)
        portions = req.tp_portions or default_portions(len(req.take_profits))
        tps = [{"price": p, "portion": w, "hit": False} for p, w in zip(req.take_profits, portions)]
        with self.sm() as s:
            o = Order(account_id=self.account_id, client_order_id=coid, symbol=req.symbol, side=req.side,
                      type=req.type, qty=req.qty, limit_price=req.limit_price, leverage=req.leverage,
                      stop_loss=req.stop_loss, take_profits=tps, source=req.source, signal_id=req.signal_id,
                      created_at=now, updated_at=now)
            s.add(o)
            if errors:
                o.status, o.reject_reason = "rejected", "; ".join(errors)[:300]
                self._log(s, "warn", "order_rejected", f"Orden rechazada: {errors[0]}", errors=errors)
                s.commit()
                raise Rejected(errors)
            if req.type == "market":
                self._fill_open(s, o, q, now, taker=True)
            else:
                o.status = "open"
                self._log(s, "info", "order_open", f"Limit {req.side} {req.qty} BTC a {req.limit_price:.1f} en espera")
            s.commit()
            return {"order": self._order_dict(o), "duplicate": False}

    def _fill_open(self, s: Session, o: Order, q: Quote, now: float, taker: bool):
        r = self.risk
        if taker:
            levels = q.asks if o.side == "long" else q.bids
            px = walk_book(levels, o.qty)
            ref = levels[0][0]
            fee_rate = r.taker_fee
        else:
            px = ref = o.limit_price
            fee_rate = r.maker_fee
        fee = o.qty * px * fee_rate
        acc = self._acc(s)
        acc.balance -= fee
        risk_usd = abs(px - o.stop_loss) * o.qty if o.stop_loss else None
        p = Position(account_id=self.account_id, symbol=o.symbol, side=o.side, qty=o.qty, initial_qty=o.qty,
                     entry_price=px, leverage=o.leverage, margin=o.qty * px / o.leverage, stop_loss=o.stop_loss,
                     initial_stop=o.stop_loss, take_profits=o.take_profits,
                     liq_price=liq_price(o.side, px, o.leverage, r.maint_margin_rate), fees=fee,
                     initial_risk=risk_usd, opened_at=now, source=o.source, signal_id=o.signal_id)
        s.add(p)
        s.flush()
        s.add(Fill(account_id=self.account_id, position_id=p.id, order_id=o.id, kind="open",
                   side="buy" if o.side == "long" else "sell", qty=o.qty, price=px, reference_price=ref, fee=fee,
                   ts=now))
        o.status, o.position_id, o.updated_at = "filled", p.id, now
        self._log(s, "info", "position_open",
                  f"Abierto {o.side.upper()} {o.qty} BTC a {px:.1f} (x{o.leverage})", position_id=p.id)

    def _close(self, s: Session, p: Position, qty: float, q: Quote, now: float, kind: str,
               price: float | None = None) -> Fill:
        qty = min(qty, p.qty)
        if price is None:
            levels = q.bids if p.side == "long" else q.asks
            px = walk_book(levels, qty)
            if px is None:  # sin profundidad: se ejecuta al peor nivel visible y se avisa
                px = levels[-1][0]
                self._log(s, "alert", "thin_book", "Libro sin profundidad suficiente para el cierre", position_id=p.id)
            ref = levels[0][0]
        else:
            px = ref = price
        sign = 1 if p.side == "long" else -1
        pnl = (px - p.entry_price) * qty * sign
        fee = qty * px * self.risk.taker_fee
        acc = self._acc(s)
        acc.balance += pnl - fee
        released = p.margin * qty / p.qty
        p.margin -= released
        p.qty = _round_step(p.qty - qty, 1e-9)
        p.realized_pnl += pnl
        p.fees += fee
        f = Fill(account_id=self.account_id, position_id=p.id, kind=kind, side="sell" if p.side == "long" else "buy",
                 qty=qty, price=px, reference_price=ref, fee=fee, pnl=pnl, ts=now)
        s.add(f)
        if p.qty <= 1e-9:
            p.qty, p.status, p.close_reason, p.closed_at = 0.0, "closed", kind, now
        return f

    def close_position(self, position_id: int, q: Quote, portion: float = 1.0, now: float | None = None) -> dict:
        now = now or time.time()
        if q.age(now) > self.risk.max_price_age_s:
            raise Rejected([f"Precio obsoleto ({q.age(now):.1f} s)."])
        if not 0 < portion <= 1:
            raise Rejected(["La porción debe estar entre 0 y 100 %."])
        with self.sm() as s:
            p = s.get(Position, position_id)
            if not p or p.account_id != self.account_id or p.status != "open":
                raise Rejected(["Posición no encontrada o ya cerrada."])
            qty = p.qty if portion >= 1 else max(self.risk.min_qty, _round_step(p.qty * portion, self.risk.qty_step))
            f = self._close(s, p, qty, q, now, "manual" if portion < 1 else "close")
            self._log(s, "info", "position_close", f"Cerrado {qty} BTC a {f.price:.1f}: PnL {f.pnl - f.fee:+.2f}",
                      position_id=p.id)
            s.commit()
            return self._position_dict(p, q.mark)

    def modify(self, position_id: int, q: Quote, stop_loss: float | None = None,
               take_profits: list[float] | None = None, now: float | None = None) -> dict:
        now = now or time.time()
        with self.sm() as s:
            p = s.get(Position, position_id)
            if not p or p.account_id != self.account_id or p.status != "open":
                raise Rejected(["Posición no encontrada o ya cerrada."])
            sign = 1 if p.side == "long" else -1
            e = []
            if stop_loss is not None:
                if (q.last - stop_loss) * sign <= 0:
                    e.append("El nuevo SL ya está superado por el precio actual.")
                if (stop_loss - p.liq_price) * sign <= 0:
                    e.append("El nuevo SL queda más allá de la liquidación.")
            if take_profits is not None:
                if any((t - q.last) * sign <= 0 for t in take_profits):
                    e.append("Algún TP ya está superado por el precio actual.")
            if e:
                raise Rejected(e)
            if stop_loss is not None:
                self._log(s, "info", "sl_moved", f"SL movido de {p.stop_loss} a {stop_loss:.1f}", position_id=p.id)
                p.stop_loss = stop_loss
            if take_profits is not None:
                ports = default_portions(len(take_profits))
                p.take_profits = [{"price": t, "portion": w, "hit": False} for t, w in zip(take_profits, ports)]
                self._log(s, "info", "tp_changed", "TP actualizados", position_id=p.id, tps=take_profits)
            s.commit()
            return self._position_dict(p, q.mark)

    def cancel_order(self, order_id: int) -> dict:
        with self.sm() as s:
            o = s.get(Order, order_id)
            if not o or o.account_id != self.account_id or o.status != "open":
                raise Rejected(["Orden no encontrada o ya no está abierta."])
            o.status = "cancelled"
            self._log(s, "info", "order_cancelled", f"Orden {o.id} cancelada")
            s.commit()
            return self._order_dict(o)

    def emergency(self, q: Quote, now: float | None = None) -> dict:
        """Cancela todas las órdenes, cierra todas las posiciones y detiene la cuenta."""
        now = now or time.time()
        with self.sm() as s:
            n_orders = 0
            for o in self._open_orders(s):
                o.status = "cancelled"
                n_orders += 1
            closed = []
            for p in self._open_positions(s):
                f = self._close(s, p, p.qty, q, now, "emergency")
                closed.append({"id": p.id, "price": f.price, "pnl": f.pnl - f.fee})
            self._acc(s).halted = True
            self._log(s, "alert", "emergency", f"EMERGENCIA: {n_orders} órdenes canceladas, "
                                               f"{len(closed)} posiciones cerradas. Cuenta detenida.")
            s.commit()
            return {"cancelled_orders": n_orders, "closed_positions": closed, "halted": True}

    def resume(self):
        with self.sm() as s:
            self._acc(s).halted = False
            self._log(s, "info", "resume", "Cuenta reactivada")
            s.commit()

    def reset(self, start_balance: float):
        """Reinicia la cuenta de práctica (borra posiciones, órdenes e historial)."""
        with self.sm() as s:
            for M in (Fill, FundingPayment, Position, Order, EventLog):
                s.query(M).filter(M.account_id == self.account_id).delete()
            acc = self._acc(s)
            acc.balance = acc.start_balance = start_balance
            acc.halted = False
            s.commit()

    # ------------------------------------------------------------ supervisión
    def tick(self, q: Quote, now: float | None = None) -> list[dict]:
        """Se llama cada pocos segundos con el precio real. Devuelve las alertas nuevas."""
        now = now or time.time()
        alerts: list[dict] = []
        if q.age(now) > self.risk.max_price_age_s:
            return alerts  # nunca disparar SL/TP con un precio viejo
        r = self.risk
        with self.sm() as s:
            acc = self._acc(s)

            def alert(level, kind, msg, **d):
                self._log(s, level, kind, msg, **d)
                alerts.append({"level": level, "kind": kind, "message": msg, **d})

            # órdenes limit
            for o in self._open_orders(s):
                hit = q.last <= o.limit_price if o.side == "long" else q.last >= o.limit_price
                if hit:
                    self._fill_open(s, o, q, now, taker=False)
                    alert("info", "limit_filled", f"Limit {o.side} {o.qty} BTC ejecutada a {o.limit_price:.1f}")

            for p in self._open_positions(s):
                sign = 1 if p.side == "long" else -1
                # liquidación (precio mark)
                if (q.mark - p.liq_price) * sign <= 0:
                    self._close(s, p, p.qty, q, now, "liquidation", price=p.liq_price)
                    alert("alert", "liquidation", f"Posición {p.id} LIQUIDADA a {p.liq_price:.1f}", position_id=p.id)
                    continue
                # stop loss (último precio)
                if p.stop_loss is not None and (q.last - p.stop_loss) * sign <= 0:
                    f = self._close(s, p, p.qty, q, now, "sl")
                    alert("alert", "sl_hit", f"Stop Loss de la posición {p.id} ejecutado a {f.price:.1f} "
                                             f"(PnL {f.pnl - f.fee:+.2f})", position_id=p.id)
                    continue
                # take profits
                tps = [dict(t) for t in p.take_profits]
                for k, t in enumerate(tps):
                    if t["hit"] or (q.last - t["price"]) * sign < 0:
                        continue
                    last_tp = all(x["hit"] for j, x in enumerate(tps) if j != k)
                    qty = p.qty if last_tp else min(p.qty, max(r.min_qty, _round_step(p.initial_qty * t["portion"], r.qty_step)))
                    f = self._close(s, p, qty, q, now, f"tp{k + 1}")
                    t["hit"] = True
                    alert("alert", "tp_hit", f"TP{k + 1} de la posición {p.id} alcanzado: {qty} BTC a {f.price:.1f} "
                                             f"(PnL {f.pnl - f.fee:+.2f})", position_id=p.id)
                    if p.status == "closed":
                        break
                p.take_profits = tps
                # cerca del SL
                if p.status == "open" and p.stop_loss is not None:
                    total = abs(p.entry_price - p.stop_loss)
                    left = (q.last - p.stop_loss) * sign
                    if total > 0 and 0 < left / total * 100 < r.near_sl_pct:
                        recent = s.scalar(select(EventLog).where(EventLog.kind == "near_sl", EventLog.ts > now - 300,
                                                                 EventLog.account_id == self.account_id))
                        if not recent:
                            alert("warn", "near_sl", f"El precio se acerca al SL de la posición {p.id} "
                                                     f"(queda {left / total * 100:.0f} % del recorrido)",
                                  position_id=p.id)

            # funding cada 8 h (00, 08, 16 UTC)
            boundary = int(now) // FUNDING_PERIOD * FUNDING_PERIOD
            if boundary > acc.last_funding_ts:
                if q.funding_rate is not None:
                    for p in self._open_positions(s):
                        if p.opened_at <= boundary:
                            amt = -p.qty * q.mark * q.funding_rate * (1 if p.side == "long" else -1)
                            p.funding += amt
                            acc.balance += amt
                            s.add(FundingPayment(account_id=self.account_id, position_id=p.id, funding_ts=boundary,
                                                 rate=q.funding_rate, amount=amt, ts=now))
                            alert("info", "funding", f"Funding {q.funding_rate * 100:.4f} %: {amt:+.2f} USDT "
                                                     f"en la posición {p.id}", position_id=p.id)
                acc.last_funding_ts = boundary
            s.commit()
        return alerts

    # ------------------------------------------------------------ lecturas
    def _order_dict(self, o: Order) -> dict:
        return {c: getattr(o, c) for c in ("id", "client_order_id", "symbol", "side", "type", "qty", "limit_price",
                                           "leverage", "stop_loss", "take_profits", "status", "reject_reason",
                                           "source", "position_id", "created_at")}

    def _position_dict(self, p: Position, mark: float) -> dict:
        u = self.upnl(p, mark) if p.status == "open" else 0.0
        notional = p.entry_price * p.initial_qty
        d = {c: getattr(p, c) for c in ("id", "symbol", "side", "qty", "initial_qty", "entry_price", "leverage",
                                        "margin", "stop_loss", "initial_stop", "take_profits", "liq_price", "status",
                                        "close_reason", "realized_pnl", "fees", "funding", "initial_risk",
                                        "opened_at", "closed_at", "source")}
        net = p.realized_pnl - p.fees + p.funding + u
        d.update(mark=mark, unrealized_pnl=u, net_pnl=net,
                 roe_pct=net / (notional / p.leverage) * 100 if notional else 0,
                 r_multiple=net / p.initial_risk if p.initial_risk else None)
        if p.status == "open" and p.stop_loss is not None:
            d["state"] = ("riesgo cero o mejor" if (p.stop_loss - p.entry_price) * (1 if p.side == "long" else -1) >= 0
                          else "en curso")
        return d

    def summary(self, q: Quote, now: float | None = None) -> dict:
        now = now or time.time()
        with self.sm() as s:
            acc = self._acc(s)
            n = self._numbers(s, q)
            pos = [self._position_dict(p, q.mark) for p in self._open_positions(s)]
            orders = [self._order_dict(o) for o in self._open_orders(s)]
            week = day_start(now) - datetime.fromtimestamp(now, timezone.utc).weekday() * 86400
            d = datetime.fromtimestamp(now, timezone.utc)
            month = datetime(d.year, d.month, 1, tzinfo=timezone.utc).timestamp()
            return {"mode": "PAPER", "halted": acc.halted, "start_balance": acc.start_balance, **n,
                    "pnl_day": self._pnl_since(s, day_start(now)), "pnl_week": self._pnl_since(s, week),
                    "pnl_month": self._pnl_since(s, month), "positions": pos, "open_orders": orders,
                    "risk": asdict(self.risk), "price": {"last": q.last, "mark": q.mark, "age_s": round(q.age(now), 2)}}

    def history(self, limit: int = 100) -> dict:
        with self.sm() as s:
            closed = list(s.scalars(select(Position).where(Position.account_id == self.account_id,
                                                           Position.status == "closed")
                                    .order_by(Position.closed_at.desc()).limit(limit)))
            fills = list(s.scalars(select(Fill).where(Fill.account_id == self.account_id)
                                   .order_by(Fill.ts.desc()).limit(limit)))
            events = list(s.scalars(select(EventLog).where(EventLog.account_id == self.account_id)
                                    .order_by(EventLog.ts.desc()).limit(limit)))
            wins = [p for p in closed if p.net_pnl > 0]
            return {
                "closed_positions": [self._position_dict(p, p.entry_price) for p in closed],
                "fills": [{c: getattr(f, c) for c in ("id", "position_id", "kind", "side", "qty", "price",
                                                       "reference_price", "fee", "pnl", "ts")} for f in fills],
                "events": [{"level": e.level, "kind": e.kind, "message": e.message, "ts": e.ts} for e in events],
                "stats": {"trades": len(closed), "wins": len(wins),
                          "win_rate": len(wins) / len(closed) * 100 if closed else None,
                          "net_pnl": sum(p.net_pnl for p in closed)}}

    def size_for_risk(self, entry: float, stop: float, risk_pct: float, q: Quote) -> dict:
        """Tamaño en BTC para arriesgar `risk_pct` % del equity hasta el SL (con comisiones)."""
        with self.sm() as s:
            eq = self._numbers(s, q)["equity"]
        per_btc = abs(entry - stop) + (entry + stop) * self.risk.taker_fee
        qty = max(0.0, (eq * risk_pct / 100) / per_btc) if per_btc else 0.0
        qty = int(qty / self.risk.qty_step) * self.risk.qty_step
        return {"qty": round(qty, 6), "equity": eq, "risk_usd": round(qty * per_btc, 2),
                "notional": round(qty * entry, 2)}
