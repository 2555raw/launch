"""Motor de señales determinista (reglas v1).

Entrada: MarketSnapshot. Salida: Signal con LONG / SHORT / ESPERAR, niveles y la
lista completa de comprobaciones (qué pasó y qué no), para que BARK lo explique
sin poder cambiar ningún número.

Jerarquía (de arriba abajo; si un nivel falla, ESPERAR):
 0. Datos: todas las temporalidades presentes, las de 1m a 1h frescas,
    y el precio de OKX coincide con Coinbase (<1 %).
 1. Dirección: semanal y diario de acuerdo; o semanal neutral, diario con
    dirección y mensual no en contra.
 2. Contexto: 4H y 1H no pueden estar ambos en contra.
 3. Entrada en 15m/5m: precio en zona de valor (FVG/OB a favor, EMA21/50 de 15m
    o soporte/resistencia de 1H/4H), no sobreextendido, disparador en 5m
    (BOS/CHoCH a favor reciente o barrido de liquidez) y momento (RSI y MACD 5m).
 4. 1m no en contra (precisión de ejecución).
 5. Niveles: SL por estructura + colchón de ATR; TP en liquidez/niveles reales;
    TP2 debe estar al menos a 2R.
 6. Confianza mínima 60.
"""
from __future__ import annotations

import math
import time
from dataclasses import dataclass, field, asdict

from app.analysis.snapshot import MarketSnapshot, TFAnalysis

RULES_VERSION = "v1"
ORDER = ["1M", "1w", "1d", "4h", "1h", "15m", "5m", "1m"]


@dataclass
class RiskSettings:
    risk_pct: float = 1.0          # % de la cuenta que se arriesga por operación
    max_leverage: int = 10
    taker_fee: float = 0.0005      # 0,05 % por lado
    slippage: float = 0.0002       # 0,02 % estimado por lado
    min_confidence: int = 60


@dataclass
class Check:
    stage: str
    name: str
    ok: bool
    detail: str


@dataclass
class Signal:
    action: str  # "LONG" | "SHORT" | "ESPERAR"
    created_at: float
    price: float | None
    summary: str
    rules_version: str = RULES_VERSION
    direction_bias: str | None = None
    entry_low: float | None = None
    entry_high: float | None = None
    stop_loss: float | None = None
    take_profits: list[float] = field(default_factory=list)
    rr: list[float] = field(default_factory=list)
    max_leverage: int | None = None
    confidence: int | None = None
    confirm_tf: str | None = None
    reasons: list[str] = field(default_factory=list)
    invalidation: str | None = None
    risk: dict | None = None
    review_at: int | None = None
    checks: list[Check] = field(default_factory=list)
    levels_to_watch: list[dict] = field(default_factory=list)

    def to_dict(self):
        return asdict(self)


def _opp(d: str) -> str:
    return "bear" if d == "bull" else "bull"


def _es(d: str | None) -> str:
    return {"bull": "alcista", "bear": "bajista", "neutral": "neutral", "range": "lateral"}.get(d or "", "sin datos")


def _recent_event(tf: TFAnalysis, direction: str, bars: int) -> dict | None:
    evs = (tf.structure or {}).get("events", [])
    for e in reversed(evs):
        if e["i"] >= tf.bars - bars:
            return e if e["direction"] == direction else None
    return None


def _recent_sweep(tf: TFAnalysis, direction: str, bars: int) -> dict | None:
    for s in reversed((tf.structure or {}).get("sweeps", [])):
        if s["i"] >= tf.bars - bars and s["direction"] == direction:
            return s
    return None


def _zones(tf: TFAnalysis, direction: str) -> list[dict]:
    st = tf.structure or {}
    return [z for z in st.get("fvgs", []) + st.get("order_blocks", []) if z["direction"] == direction]


def _levels(tf: TFAnalysis, kind: str) -> list[float]:
    return [lv["price"] for lv in (tf.structure or {}).get("levels", []) if lv["kind"] == kind]


def watch_levels(snap: MarketSnapshot) -> list[dict]:
    """Niveles relevantes cerca del precio, para «¿qué niveles vigilo?»."""
    if not snap.price:
        return []
    p = snap.price["last"]
    out = []
    for tfn in ("1h", "4h", "1d"):
        tf = snap.timeframes.get(tfn)
        if not tf or not tf.ok:
            continue
        for lv in (tf.structure or {}).get("levels", []):
            if abs(lv["price"] / p - 1) < 0.08:
                out.append({"tf": tfn, "price": round(lv["price"], 1), "kind": lv["kind"], "touches": lv["touches"]})
        for z in _zones(tf, "bull") + _zones(tf, "bear"):
            if abs(z["low"] / p - 1) < 0.08:
                out.append({"tf": tfn, "price": round(z["low"], 1), "price_high": round(z["high"], 1),
                            "kind": f"{z['kind']} {_es(z['direction'])}"})
    out.sort(key=lambda x: abs(x["price"] - p))
    return out[:10]


def evaluate(snap: MarketSnapshot, rs: RiskSettings | None = None) -> Signal:
    rs = rs or RiskSettings()
    now = time.time()
    checks: list[Check] = []
    price = snap.price["last"] if snap.price else None

    def wait(summary: str, bias: str | None = None) -> Signal:
        return Signal("ESPERAR", now, price, summary, direction_bias=bias, checks=checks,
                      levels_to_watch=watch_levels(snap))

    # ---- 0. datos
    missing = [k for k in ORDER if not snap.timeframes.get(k) or not snap.timeframes[k].ok]
    stale = [k for k in ("1m", "5m", "15m", "1h") if k not in missing and not snap.timeframes[k].fresh]
    checks.append(Check("datos", "Temporalidades disponibles", not missing,
                        "todas" if not missing else "faltan " + ", ".join(missing)))
    checks.append(Check("datos", "Datos intradía frescos", not stale,
                        "sí" if not stale else "viejos: " + ", ".join(stale)))
    checks.append(Check("datos", "Precio validado con segunda fuente", snap.price_check.get("ok", False),
                        f"desviación {snap.price_check.get('deviation_pct')} %" if snap.price_check.get("ok")
                        else snap.price_check.get("reason") or "sin validar"))
    if missing or stale or not snap.price_check.get("ok") or price is None:
        return wait("No hay datos completos y actuales; no se puede dar una señal.")

    T = snap.timeframes
    m, w, d, h4, h1, m15, m5, m1 = (T[k] for k in ORDER)

    # ---- 1. dirección
    direction = None
    if w.bias == d.bias and w.bias in ("bull", "bear"):
        direction = w.bias
    elif w.bias == "neutral" and d.bias in ("bull", "bear") and m.bias != _opp(d.bias):
        direction = d.bias
    checks.append(Check("dirección", "Semanal y diario alineados", direction is not None,
                        f"mensual {_es(m.bias)}, semanal {_es(w.bias)}, diario {_es(d.bias)}"))
    if not direction:
        return wait("Las temporalidades superiores no marcan una dirección común. Sin eso no busco entradas.")

    # ---- 2. contexto
    against = [x.tf for x in (h4, h1) if x.bias == _opp(direction)]
    ctx_ok = len(against) < 2
    checks.append(Check("contexto", "4H y 1H no ambos en contra", ctx_ok,
                        f"4H {_es(h4.bias)}, 1H {_es(h1.bias)}"))
    if not ctx_ok:
        return wait(f"La tendencia mayor es {_es(direction)}, pero 4H y 1H van en contra: posible corrección en curso.",
                    direction)

    # ---- 3. entrada
    atr15 = m15.atr or 0
    sign = 1 if direction == "bull" else -1
    near = 0.5 * atr15
    loc = []
    for tf in (m15, h1):
        for z in _zones(tf, direction):
            if z["low"] - 0.25 * atr15 <= price <= z["high"] + 0.25 * atr15:
                loc.append(f"{z['kind']} {_es(direction)} de {tf.tf} ({z['low']:.0f}–{z['high']:.0f})")
    for name, v in (("EMA21 15m", m15.ema21), ("EMA50 15m", m15.ema50)):
        if v and abs(price - v) <= near:
            loc.append(f"{name} ({v:.0f})")
    lv_kind = "support" if direction == "bull" else "resistance"
    for tf in (h1, h4):
        for lv in _levels(tf, lv_kind):
            if abs(price - lv) <= near:
                loc.append(f"{'soporte' if direction == 'bull' else 'resistencia'} de {tf.tf} ({lv:.0f})")
    checks.append(Check("entrada", "Precio en zona de valor", bool(loc), "; ".join(loc) or "precio lejos de zonas"))

    ext = (price - (m15.ema21 or price)) * sign
    not_ext = ext <= 1.5 * atr15
    checks.append(Check("entrada", "No sobreextendido", not_ext,
                        f"a {ext / atr15:.1f} ATR de la EMA21 de 15m" if atr15 else "sin ATR"))

    ev5 = _recent_event(m5, direction, 12)
    sw5 = _recent_sweep(m5, direction, 6) or _recent_sweep(m15, direction, 4)
    trig = ev5 or sw5
    trig_detail = (f"{ev5['kind']} {_es(direction)} en {ev5['level']:.0f}" if ev5 else
                   f"barrido de liquidez en {sw5['level']:.0f}" if sw5 else "sin BOS/CHoCH ni barrido reciente")
    checks.append(Check("entrada", "Disparador en 5m", bool(trig), trig_detail))

    rsi_ok = m5.rsi is not None and (40 <= m5.rsi <= 70 if direction == "bull" else 30 <= m5.rsi <= 60)
    macd_ok = (m5.macd_hist is not None and m5.macd_hist_prev is not None
               and (m5.macd_hist - m5.macd_hist_prev) * sign > 0)
    checks.append(Check("entrada", "Momento en 5m (RSI y MACD)", rsi_ok and macd_ok,
                        f"RSI {m5.rsi:.0f}, histograma MACD {'subiendo' if (m5.macd_hist or 0) > (m5.macd_hist_prev or 0) else 'bajando'}"))

    m1_ok = m1.bias != _opp(direction)
    checks.append(Check("precisión", "1m no en contra", m1_ok, f"1m {_es(m1.bias)}"))

    if not (loc and not_ext and trig and rsi_ok and macd_ok and m1_ok):
        return wait(f"Sesgo {_es(direction)}, pero aún no hay una entrada válida en 15m/5m. Mejor esperar.", direction)

    # ---- 5. niveles
    swing_kind = "low" if direction == "bull" else "high"
    sw15 = [s["price"] for s in (m15.structure or {}).get("swings", []) if s["kind"] == swing_kind
            and (s["price"] - price) * sign < 0]
    zone_edge = [z["low"] if direction == "bull" else z["high"] for tf in (m15, h1) for z in _zones(tf, direction)
                 if z["low"] - 0.25 * atr15 <= price <= z["high"] + 0.25 * atr15]
    anchors = ([max(sw15) if direction == "bull" else min(sw15)] if sw15 else []) + zone_edge
    if not anchors:
        checks.append(Check("niveles", "Stop por estructura", False, "no hay swing ni zona donde apoyar el stop"))
        return wait("No hay una estructura clara donde colocar el stop.", direction)
    base = min(anchors) if direction == "bull" else max(anchors)
    sl = base - sign * 0.25 * atr15
    dist = abs(price - sl)
    dist_pct = dist / price
    sl_ok = 0.0015 <= dist_pct <= 0.03 and dist <= 3 * atr15
    checks.append(Check("niveles", "Stop razonable", sl_ok, f"{dist_pct * 100:.2f} % ({dist / atr15:.1f} ATR15)"))
    if not sl_ok:
        return wait("El stop lógico queda demasiado cerca o demasiado lejos.", direction)

    targets: list[float] = []
    opp = _opp(direction)
    for tf in (m15, h1, h4, d):
        st = tf.structure or {}
        targets += [s["price"] for s in st.get("swings", []) if s["kind"] == ("high" if direction == "bull" else "low")]
        targets += [lv for lv in _levels(tf, "resistance" if direction == "bull" else "support")]
        targets += [(z["low"] if direction == "bull" else z["high"]) for z in _zones(tf, opp)]
    if h1.bb_upper and direction == "bull":
        targets.append(h1.bb_upper)
    if h1.bb_lower and direction == "bear":
        targets.append(h1.bb_lower)
    targets = sorted({round(t, 1) for t in targets if (t - price) * sign > 0}, key=lambda t: (t - price) * sign)
    dedup: list[float] = []
    for t in targets:
        if not dedup or abs(t - dedup[-1]) > 0.3 * atr15:
            dedup.append(t)
    tps: list[float] = []
    for need in (1.0, 2.0, 3.0):
        nxt = next((t for t in dedup if abs(t - price) / dist >= need and t not in tps
                    and (not tps or (t - tps[-1]) * sign > 0)), None)
        if nxt is None:
            break
        tps.append(nxt)
    rr = [round(abs(t - price) / dist, 2) for t in tps]
    room = len(tps) >= 2
    checks.append(Check("niveles", "Recorrido hasta 2R con niveles reales", room,
                        ", ".join(f"{t:.0f} ({r}R)" for t, r in zip(tps, rr)) or "ningún objetivo a 1R"))
    if not room:
        return wait("Hay entrada, pero no hay recorrido suficiente hasta la siguiente zona de liquidez.", direction)

    # ---- confianza
    conf = 50
    why = [f"Dirección {_es(direction)}: semanal {_es(w.bias)}, diario {_es(d.bias)}."]
    if m.bias == direction:
        conf += 10; why.append("El mensual acompaña.")
    if h4.bias == direction:
        conf += 10; why.append("4H a favor.")
    if h1.bias == direction:
        conf += 5; why.append("1H a favor.")
    if sw5:
        conf += 5; why.append(f"Barrido de liquidez en {sw5['level']:.0f}.")
    if m5.volume_z and m5.volume_z > 1:
        conf += 5; why.append("Volumen por encima de lo normal en 5m.")
    if any(("FVG" in x or "OB" in x) for x in loc):
        conf += 5
    why.append("Zona: " + "; ".join(loc) + ".")
    if trig:
        why.append("Disparador: " + trig_detail + ".")
    fr = (snap.funding or {}).get("rate")
    if fr is not None and fr * sign > 0.0005:
        conf -= 10; why.append(f"Funding alto ({fr * 100:.3f} %): mercado cargado hacia ese lado.")
    imb = (snap.order_book or {}).get("imbalance_0.5")
    if imb is not None and imb * sign > 0.15:
        conf += 5; why.append(f"Libro de órdenes con más liquidez a favor ({imb:+.2f}).")
    conf = max(0, min(90, conf))
    conf_ok = conf >= rs.min_confidence
    checks.append(Check("confianza", f"Confianza ≥ {rs.min_confidence}", conf_ok, str(conf)))
    if not conf_ok:
        return wait(f"Hay un setup {_es(direction)}, pero con confianza {conf}/100: no compensa.", direction)

    lev = max(1, min(rs.max_leverage, math.floor(1 / (2 * dist_pct))))
    notional_x = rs.risk_pct / 100 / dist_pct  # tamaño / cuenta
    fees_pct = notional_x * 2 * (rs.taker_fee + rs.slippage) * 100
    hour = 3600
    review = (int(now) // hour + 1) * hour
    entry_lo, entry_hi = (price - 0.1 * atr15, price) if direction == "bull" else (price, price + 0.1 * atr15)
    action = "LONG" if direction == "bull" else "SHORT"
    return Signal(
        action=action, created_at=now, price=price, direction_bias=direction,
        summary=f"{action}: configuración {_es(direction)} con entrada en 15m/5m y confianza {conf}/100.",
        entry_low=round(entry_lo, 1), entry_high=round(entry_hi, 1), stop_loss=round(sl, 1),
        take_profits=tps[:3], rr=rr[:3], max_leverage=lev, confidence=conf, confirm_tf="5m (contexto 15m)",
        reasons=why,
        invalidation=(f"Cierre de 15m {'por debajo' if direction == 'bull' else 'por encima'} de {sl:.0f}, "
                      f"o CHoCH {_es(opp)} en 1H."),
        risk={"risk_pct": rs.risk_pct, "stop_distance_pct": round(dist_pct * 100, 3),
              "position_to_equity": round(notional_x, 2), "fees_slippage_pct_of_equity": round(fees_pct, 3),
              "note": f"Si salta el SL pierdes ≈ {rs.risk_pct + fees_pct:.2f} % de la cuenta (incluye comisiones)."},
        review_at=review, checks=checks, levels_to_watch=watch_levels(snap))
