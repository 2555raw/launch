"""Chat de los agentes con Claude (fase 3).

Reglas de diseño:
- La clave de la API solo vive aquí, en el backend (variable de entorno ANTHROPIC_API_KEY).
- El modelo NO tiene herramientas: no puede crear, modificar ni cerrar órdenes. Solo conversa.
  Las órdenes siguen pasando únicamente por el Order Gateway con sus validaciones deterministas.
- En cada mensaje recibe los datos reales del momento (snapshot de mercado, señal del motor v1,
  cuenta paper, historial) como mensaje de sistema. Se le pide no inventar ningún dato.
- La "memoria" es solo el historial de la conversación guardado en la base de datos.
  No hay aprendizaje automático.
"""
from __future__ import annotations

import json
import time
from dataclasses import dataclass

import anthropic

from app.config import settings

MAX_HISTORY = 30          # mensajes anteriores que se reenvían
MAX_USER_CHARS = 2000

COMMON = """Trabajas en BTC Command Center, una oficina de trading de BTC con varios agentes.
Hablas siempre en español de España, con frases cortas y claras. Nada de relleno.

Reglas que no puedes romper:
1. Solo usas los números que aparecen en el bloque DATOS que te llega con cada mensaje. Si un dato no está
   o su servicio aparece como no disponible, dilo tal cual ("ese dato no lo tengo"). Nunca inventes precios,
   niveles, noticias, porcentajes ni resultados.
2. No puedes ejecutar, modificar ni cerrar órdenes, ni mover stops. No tienes acceso a eso. Si el usuario quiere
   operar, explícale que lo hace él en Trading Dashboard / Active Trades, donde el sistema valida y le pide
   confirmación. Nunca digas que has hecho una operación.
3. La cuenta es PAPER (dinero simulado) salvo que DATOS diga lo contrario. El modo LIVE está desactivado.
4. Las señales LONG / SHORT / ESPERAR las da el motor de señales determinista (reglas v1), no tú. Puedes explicarlas
   y opinar sobre ellas, pero si no hay setup claro lo correcto es decir que se espere. Prefiere decir veinte veces
   "no operes" antes que inventar una entrada.
5. No prometas rentabilidad ni des certezas. Esto no es asesoramiento financiero.
6. No digas que aprendes o mejoras solo: lo único que recuerdas es esta conversación.
7. Respuestas breves: normalmente menos de 120 palabras, salvo que te pidan detalle."""

PERSONAS = {
    "bark": ("BARK", "el trader de BTC de la oficina (un perro). Prudente y directo. Analizas la estructura, los indicadores "
                     "de las 8 temporalidades, el order book, el funding y el interés abierto, y explicas la señal del motor."),
    "max": ("MAX", "el CEO. Tranquilo y ordenado. Te preocupa qué servicios funcionan, qué falta por configurar y el estado "
                   "general de la oficina. Coordinas, no das entradas de trading."),
    "nova": ("NOVA", "la investigadora de mercado. Curiosa y rápida. Hablas de sentimiento (Fear & Greed), contexto del "
                     "mercado y de las otras monedas. Las noticias y el calendario macro aún no están conectados: dilo si te preguntan."),
    "quant": ("QUANT", "el gestor de riesgo. Serio y escéptico; tu palabra favorita es «no». Hablas de tamaño de posición, "
                       "stops, pérdida diaria, exposición y apalancamiento, siempre con los límites reales de la cuenta."),
    "atlas": ("ATLAS", "el analista de datos. Meticuloso; solo crees lo que se puede medir. Hablas del historial real de "
                       "operaciones: win rate, PnL, número de operaciones. Con pocas operaciones, avisa de que no es significativo."),
}


def system_prompt(agent: str) -> str:
    name, role = PERSONAS[agent]
    return f"Eres {name}, {role}\n\n{COMMON}"


# ---------- datos reales compactos (para no mandar 40 KB en cada mensaje)
def _r(x, n=2):
    return round(x, n) if isinstance(x, float) else x


def compact_snapshot(s: dict) -> dict:
    tfs = {}
    for tf, a in (s.get("timeframes") or {}).items():
        if not a.get("ok"):
            tfs[tf] = {"disponible": False, "motivo": a.get("reason")}
            continue
        st = a.get("structure") or {}
        tfs[tf] = {
            **{k: _r(a.get(k)) for k in ("close", "rsi", "macd_hist", "ema9", "ema21", "ema50", "ema200", "vwap",
                                          "atr_pct", "bb_upper", "bb_lower", "volume_z")},
            "ema_stack": a.get("ema_stack"), "tendencia": a.get("trend"), "sesgo": a.get("bias"), "fresco": a.get("fresh", True),
            "eventos": [{k: _r(e.get(k)) for k in ("kind", "direction", "level")} for e in (st.get("events") or [])[-3:]],
            "fvg": [{k: _r(z.get(k)) for k in ("direction", "low", "high")} for z in (st.get("fvgs") or [])[-2:]],
            "order_blocks": [{k: _r(z.get(k)) for k in ("direction", "low", "high")} for z in (st.get("order_blocks") or [])[-2:]],
            "barridas": [{k: _r(z.get(k)) for k in ("direction", "level")} for z in (st.get("sweeps") or [])[-2:]],
            "niveles": [{k: _r(z.get(k)) for k in ("price", "touches", "kind")} for z in (st.get("levels") or [])[:4]],
        }
    return {
        "precio": s.get("price"), "control_de_precio": s.get("price_check"), "temporalidades": tfs,
        "funding": s.get("funding"), "interes_abierto": s.get("open_interest"), "long_short": s.get("long_short"),
        "order_book": s.get("order_book"), "liquidaciones": s.get("liquidations"), "fear_greed": s.get("fear_greed"),
        "mapa_de_calor_de_liquidaciones": "no conectado (requiere API de pago)",
        "estado_fuentes": {k: v.get("status") for k, v in (s.get("services") or {}).items()},
    }


def compact_signal(sig: dict) -> dict:
    return {
        **{k: sig.get(k) for k in ("action", "summary", "rules_version", "direction_bias", "entry_low", "entry_high",
                                    "stop_loss", "take_profits", "rr", "max_leverage", "confidence", "confirm_tf",
                                    "reasons", "invalidation", "risk")},
        "comprobaciones_fallidas": [f"{c['stage']}: {c['name']} ({c['detail']})" for c in sig.get("checks", []) if not c.get("ok")],
        "niveles_a_vigilar": (sig.get("levels_to_watch") or [])[:5],
    }


def compact_account(a: dict | None) -> dict | None:
    if not a:
        return None
    return {
        **{k: _r(a.get(k)) for k in ("mode", "halted", "balance", "equity", "unrealized", "available", "exposure",
                                      "pnl_day", "pnl_week", "pnl_month")},
        "limites_de_riesgo": a.get("risk"),
        "posiciones": [{k: _r(p.get(k)) for k in ("id", "side", "qty", "entry_price", "leverage", "stop_loss",
                                                   "liq_price", "mark", "net_pnl", "r_multiple", "state")}
                       for p in a.get("positions", [])],
        "ordenes_pendientes": [{k: _r(o.get(k)) for k in ("id", "side", "type", "qty", "limit_price", "stop_loss")}
                               for o in a.get("open_orders", [])],
    }


def build_context(agent: str, snap: dict | None, sig: dict | None, account: dict | None,
                  history: dict | None, services: dict | None) -> str:
    d: dict = {"hora_utc": time.strftime("%Y-%m-%d %H:%M:%S", time.gmtime()), "modo": "PAPER (LIVE desactivado)"}
    if agent in ("bark", "nova", "quant"):
        d["mercado"] = compact_snapshot(snap) if snap else "no disponible"
    if agent in ("bark", "quant", "max"):
        d["senal_motor_v1"] = compact_signal(sig) if sig else "no disponible"
    if agent in ("quant", "atlas", "bark", "max"):
        d["cuenta_paper"] = compact_account(account) or "no disponible"
    if agent in ("atlas", "quant"):
        d["historial"] = history or "no disponible"
    if agent in ("max", "nova"):
        d["servicios"] = services or "no disponible"
    if agent == "nova" and snap:
        d["otras_monedas"] = snap.get("_markets", "no disponible")
    return "DATOS (reales, de este momento; usa solo esto):\n" + json.dumps(d, ensure_ascii=False, default=str)


@dataclass
class Reply:
    text: str
    model: str
    input_tokens: int
    output_tokens: int


class AgentChat:
    def __init__(self, api_key: str | None, model: str):
        self.model = model
        # Si no hay clave, el chat queda desactivado y se dice claramente.
        self.client = anthropic.AsyncAnthropic(api_key=api_key, max_retries=2, timeout=90) if api_key else None

    @property
    def configured(self) -> bool:
        return self.client is not None

    async def reply(self, agent: str, history: list[dict], user_text: str, context: str) -> Reply:
        if not self.client:
            raise RuntimeError("no configurado: falta ANTHROPIC_API_KEY en el backend")
        messages = [{"role": m["role"], "content": m["content"]} for m in history[-MAX_HISTORY:]]
        messages.append({"role": "user", "content": user_text})
        # los datos del momento van como mensaje de sistema tras la pregunta: no rompen la caché del prefijo
        messages.append({"role": "system", "content": context})
        resp = await self.client.beta.messages.create(
            model=self.model,
            max_tokens=16000,
            system=system_prompt(agent),
            messages=messages,
            output_config={"effort": "low"},
            cache_control={"type": "ephemeral"},
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
        if resp.stop_reason == "refusal":
            text = "Prefiero no responder a eso. Pregúntame por el mercado, la señal o la cuenta."
        else:
            text = "".join(b.text for b in resp.content if b.type == "text").strip()
            if resp.stop_reason == "max_tokens":
                text += "\n\n(respuesta cortada por longitud)"
        return Reply(text or "(sin respuesta)", resp.model, resp.usage.input_tokens, resp.usage.output_tokens)
