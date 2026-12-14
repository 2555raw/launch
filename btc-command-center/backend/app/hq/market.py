"""Puente entre los agentes y los datos/servicios reales del Command Center (mercado OKX y bróker paper).

Nunca rellena huecos: si una fuente no responde, devuelve {"disponible": False, "motivo": ...}.
"""
from __future__ import annotations

import asyncio
import hashlib
import json
import math

from app.agents.chat import compact_account, compact_signal
from app.analysis.snapshot import build_snapshot
from app.market.data import build_quote, markets
from app.orders.paper import OrderRequest, PaperBroker, Rejected
from app.signals.engine import RiskSettings, evaluate

MAX_AGENT_QTY_BTC = 1.0     # techo extra para órdenes propuestas por agentes (además de los límites del bróker)


def _num(x) -> bool:
    return isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x)


class Market:
    def __init__(self, md, broker: PaperBroker):
        self.md, self.broker = md, broker

    async def prices(self) -> dict:
        r = await markets(self.md)
        if r.value is None:
            return {"disponible": False, "motivo": getattr(r, "reason", "sin datos")}
        return {"disponible": True, "fuente": r.source, "edad_s": round(r.age, 1), "monedas": [
            {k: c.get(k) for k in ("symbol", "last", "change_24h_pct")} for c in r.value if c.get("available")]}

    async def signal(self) -> dict:
        try:
            snap = await build_snapshot(self.md)
        except Exception as e:  # noqa: BLE001
            return {"disponible": False, "motivo": str(e)}
        return {"disponible": True, **compact_signal(evaluate(snap, RiskSettings()).to_dict())}

    async def account(self) -> dict:
        q, why = await build_quote(self.md)
        if q is None:
            return {"disponible": False, "motivo": why}
        return {"disponible": True, **(compact_account(await asyncio.to_thread(self.broker.summary, q)) or {})}

    def _request(self, p: dict, coid: str | None = None) -> OrderRequest:
        return OrderRequest(side=p.get("side"), qty=float(p.get("qty") or 0), leverage=int(p.get("leverage") or 0),
                            stop_loss=p.get("stop_loss"), take_profits=list(p.get("take_profits") or []),
                            client_order_id=coid, source="agent")

    def _shape_errors(self, p: dict) -> list[str]:
        e = []
        if p.get("side") not in ("long", "short"):
            e.append("side debe ser long o short.")
        if not _num(p.get("qty")) or p["qty"] <= 0:
            e.append("qty debe ser un número positivo.")
        elif p["qty"] > MAX_AGENT_QTY_BTC:
            e.append(f"Un agente no puede proponer más de {MAX_AGENT_QTY_BTC} BTC por orden.")
        if not isinstance(p.get("leverage"), int) or isinstance(p.get("leverage"), bool) or p["leverage"] < 1:
            e.append("leverage debe ser un entero ≥ 1.")
        if not _num(p.get("stop_loss")):
            e.append("Falta stop_loss.")
        if any(not _num(x) for x in p.get("take_profits") or []):
            e.append("take_profits deben ser números.")
        return e

    async def validate_order(self, p: dict) -> list[str]:
        """Validación determinista ANTES de molestar al usuario con una aprobación imposible."""
        e = self._shape_errors(p)
        if e:
            return e
        q, why = await build_quote(self.md)
        if q is None:
            return [f"Sin datos de mercado: {why}"]
        return await asyncio.to_thread(self.broker.validate, self._request(p), q)

    async def place_order(self, p: dict, ctx) -> dict:
        """Solo se llama al APROBAR. El bróker revalida todo con precio fresco (datos obsoletos, riesgo, duplicados)."""
        e = self._shape_errors(p)
        if e:
            raise Rejected(e)
        q, why = await build_quote(self.md)
        if q is None:
            raise Rejected([f"Sin datos de mercado: {why}"])
        digest = hashlib.sha1(json.dumps(p, sort_keys=True).encode()).hexdigest()[:12]
        coid = f"hq-{ctx.agent_id}-{ctx.task_id or 0}-{digest}"
        out = await asyncio.to_thread(self.broker.place, self._request(p, coid), q)
        return {"modo": "PAPER", **out}
