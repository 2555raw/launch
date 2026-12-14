"""Chat con la IA (el «coordinador»): entiende instrucciones, consulta la oficina, asigna tareas y habla con los agentes.

Respuestas en streaming. Las conversaciones se guardan turno a turno con los bloques exactos de la API, y se
reenvían sin cambios (incluidos los bloques de razonamiento), para que el historial sea válido y la caché funcione.
El coordinador NO tiene ninguna herramienta que ejecute acciones sensibles ni puede aprobar solicitudes.
"""
from __future__ import annotations

import json
import logging
from typing import AsyncIterator

from sqlalchemy import delete, select

from app.db.models import now
from app.hq.models import Conversation, ConversationTurn
from app.hq.service import HQ, HQError
from app.hq.tools import ToolError, dumps, obj

log = logging.getLogger("hq.chat")

MAX_TOOL_ROUNDS = 8
MAX_USER_CHARS = 8000

SYSTEM = """Eres el coordinador del AI Headquarters del usuario: una oficina con agentes de IA que trabajan en tareas.
Hablas con el usuario en español, de forma clara y breve.

Puedes:
- Explicar el estado de la oficina, de los agentes, las tareas y las aprobaciones (usa las herramientas; no supongas).
- Asignar tareas a un agente con create_task cuando el usuario lo pida o lo acepte. Elige el agente por su especialidad; si ninguno encaja, usa uno con especialidad «Por asignar» y dilo.
- Enviar instrucciones a un agente con send_instruction.
- Consultar precios reales, la señal del motor determinista de BTC y la cuenta paper.

No puedes:
- Aprobar ni rechazar solicitudes: eso solo lo hace el usuario con los botones APROBAR / RECHAZAR.
- Ejecutar órdenes ni acciones sensibles. Todo el trading es PAPER (práctica).
- Inventar datos. Si una herramienta dice que algo no está disponible, dilo. Las señales solo vienen del motor; si dice ESPERAR, no propongas operar.
- Afirmar que tú o los agentes aprendéis o mejoráis solos: la memoria de un agente son notas que se guardan explícitamente.

Si la IA de los agentes no puede ejecutar tareas en este momento, las tareas quedan en cola y se dice claramente."""

TOOLS = [
    {"name": "get_office_status", "description": "Estado de la oficina: agentes, estado, tarea actual, tareas abiertas y aprobaciones pendientes.",
     "input_schema": obj({})},
    {"name": "list_tasks", "description": "Lista tareas. status: open | completed | failed | cancelled (opcional). agent_id opcional.",
     "input_schema": obj({"status": {"type": "string"}, "agent_id": {"type": "string"}})},
    {"name": "get_task", "description": "Detalle y resultado de una tarea por id.", "input_schema": obj({"task_id": {"type": "integer"}}, ["task_id"])},
    {"name": "create_task", "description": "Asigna una tarea nueva a un agente. priority: 1 alta, 2 normal, 3 baja.",
     "input_schema": obj({"agent_id": {"type": "string"}, "title": {"type": "string"}, "description": {"type": "string"},
                          "priority": {"type": "integer", "enum": [1, 2, 3]}}, ["agent_id", "title"])},
    {"name": "send_instruction", "description": "Envía una instrucción o mensaje a un agente; lo leerá al empezar su próxima tarea.",
     "input_schema": obj({"agent_id": {"type": "string"}, "message": {"type": "string"}}, ["agent_id", "message"])},
    {"name": "list_approvals", "description": "Solicitudes de aprobación pendientes (solo para informar; no puedes decidirlas).",
     "input_schema": obj({})},
    {"name": "get_agent", "description": "Perfil de un agente: función, instrucciones, memoria y tareas recientes.",
     "input_schema": obj({"agent_id": {"type": "string"}}, ["agent_id"])},
    {"name": "search_knowledge", "description": "Busca en la base de conocimiento.", "input_schema": obj({"query": {"type": "string"}}, ["query"])},
    {"name": "get_crypto_prices", "description": "Precios reales (OKX) y variación 24 h de las principales criptos.", "input_schema": obj({})},
    {"name": "get_btc_signal", "description": "Señal del motor determinista para BTC-USDT.", "input_schema": obj({})},
    {"name": "get_paper_account", "description": "Cuenta de práctica: saldo, posiciones y riesgo.", "input_schema": obj({})},
]
LABELS = {"get_office_status": "Mirando la oficina", "list_tasks": "Revisando tareas", "get_task": "Leyendo una tarea",
          "create_task": "Asignando una tarea", "send_instruction": "Enviando una instrucción",
          "list_approvals": "Revisando aprobaciones", "get_agent": "Consultando un agente",
          "search_knowledge": "Buscando en conocimiento", "get_crypto_prices": "Consultando precios",
          "get_btc_signal": "Consultando la señal de BTC", "get_paper_account": "Mirando la cuenta paper"}


def turn_dict(t: ConversationTurn) -> dict:
    return {"id": t.id, "role": t.role, "text": t.text, "tools": t.tools, "ts": t.ts}


def visible(t: ConversationTurn) -> bool:
    return (t.role == "user" and isinstance(t.content, str)) or (t.role == "assistant" and bool(t.text or t.tools))


class Coordinator:
    def __init__(self, hq: HQ):
        self.hq = hq

    # ------------------------------------------------------------------ conversaciones
    def list(self) -> list[dict]:
        with self.hq.sm() as s:
            return [{"id": c.id, "title": c.title, "created_at": c.created_at, "updated_at": c.updated_at}
                    for c in s.scalars(select(Conversation).where(Conversation.id.in_(select(ConversationTurn.conversation_id)))
                                       .order_by(Conversation.updated_at.desc()))]  # las vacías no se listan

    def create(self, title: str | None = None) -> dict:
        with self.hq.sm() as s:
            c = Conversation(title=(title or "Nueva conversación")[:120])
            s.add(c)
            s.commit()
            return {"id": c.id, "title": c.title, "created_at": c.created_at, "updated_at": c.updated_at}

    def get(self, cid: int) -> dict:
        with self.hq.sm() as s:
            c = s.get(Conversation, cid)
            if not c:
                raise HQError("No existe esa conversación.", 404)
            turns = s.scalars(select(ConversationTurn).where(ConversationTurn.conversation_id == cid)
                              .order_by(ConversationTurn.id)).all()
            return {"id": c.id, "title": c.title, "turns": [turn_dict(t) for t in turns if visible(t)]}

    def rename(self, cid: int, title: str) -> dict:
        with self.hq.sm() as s:
            c = s.get(Conversation, cid)
            if not c:
                raise HQError("No existe esa conversación.", 404)
            c.title = title.strip()[:120] or c.title
            s.commit()
            return {"id": c.id, "title": c.title}

    def remove(self, cid: int) -> None:
        with self.hq.sm() as s:
            s.execute(delete(ConversationTurn).where(ConversationTurn.conversation_id == cid))
            s.execute(delete(Conversation).where(Conversation.id == cid))
            s.commit()

    def _messages(self, cid: int) -> list[dict]:
        with self.hq.sm() as s:
            return [{"role": t.role, "content": t.content} for t in s.scalars(
                select(ConversationTurn).where(ConversationTurn.conversation_id == cid).order_by(ConversationTurn.id))]

    def _save(self, cid: int, turns: list[dict], title_from: str | None) -> list[dict]:
        out = []
        with self.hq.sm() as s:
            for t in turns:
                row = ConversationTurn(conversation_id=cid, **t)
                s.add(row)
                s.flush()
                if visible(row):
                    out.append(turn_dict(row))
            c = s.get(Conversation, cid)
            c.updated_at = now()
            if title_from and c.title == "Nueva conversación":
                c.title = title_from[:60] + ("…" if len(title_from) > 60 else "")
            s.commit()
        return out

    # ------------------------------------------------------------------ herramientas
    async def _tool(self, name: str, p: dict):
        hq = self.hq
        if name == "get_office_status":
            return hq.office_status()
        if name == "list_tasks":
            return [{k: t[k] for k in ("id", "agent_id", "title", "status", "priority", "result", "error")}
                    for t in hq.list_tasks(p.get("status"), p.get("agent_id"), 30)]
        if name == "get_task":
            d = hq.task_detail(int(p["task_id"]))
            d.pop("steps_detail", None)
            return d
        if name == "create_task":
            t = hq.create_task(p["agent_id"], p["title"], p.get("description", ""), int(p.get("priority") or 2),
                               created_by="chat")
            return {"created": t["id"], "agent_id": t["agent_id"], "status": t["status"],
                    "nota": None if hq.llm.configured else "La IA de los agentes no está conectada: la tarea queda en cola."}
        if name == "send_instruction":
            m = hq.send_message("coordinator", p["agent_id"], p["message"], kind="instruction")
            return {"sent": m["id"]}
        if name == "list_approvals":
            return [{k: a[k] for k in ("id", "agent_id", "summary", "reason", "risk", "demo")}
                    for a in hq.list_approvals("pending")]
        if name == "get_agent":
            d = hq.agent_detail(p["agent_id"])
            return {k: d[k] for k in ("id", "name", "specialty", "function", "instructions", "status", "status_detail",
                                      "memory")} | {"tareas_recientes": [
                {k: t[k] for k in ("id", "title", "status", "result")} for t in (d["pending_tasks"] + d["history"])[:10]]}
        if name == "search_knowledge":
            return hq.search_knowledge(p.get("query", ""))
        if name == "get_crypto_prices":
            return await hq.market.prices()
        if name == "get_btc_signal":
            return await hq.market.signal()
        if name == "get_paper_account":
            return await hq.market.account()
        raise ToolError(f"Herramienta desconocida: {name}")

    # ------------------------------------------------------------------ enviar y recibir en streaming
    async def send(self, cid: int, text: str) -> AsyncIterator[dict]:
        """Genera eventos: {type: text|tool|tool_done|done|error}. Solo se guarda si la respuesta termina bien."""
        hq = self.hq
        text = text.strip()
        if not text:
            yield {"type": "error", "message": "El mensaje está vacío."}
            return
        if len(text) > MAX_USER_CHARS:
            yield {"type": "error", "message": "El mensaje es demasiado largo."}
            return
        history = self._messages(cid)
        new: list[dict] = [{"role": "user", "content": text, "text": text}]
        # foto breve del momento como mensaje de sistema tras la pregunta (no rompe la caché del historial)
        snap = json.dumps({"hora_servidor": now(), "oficina": hq.office_status()}, ensure_ascii=False)
        new.append({"role": "system", "content": f"Estado actual (datos reales del backend):\n{snap}", "text": ""})
        shown_text, used = "", []
        try:
            for _ in range(MAX_TOOL_ROUNDS):
                messages = history + [{"role": t["role"], "content": t["content"]} for t in new]
                async with hq.llm.stream(system=SYSTEM, messages=messages, tools=TOOLS) as stream:
                    async for ev in stream:
                        if ev.type == "content_block_delta" and getattr(ev.delta, "type", "") == "text_delta":
                            shown_text += ev.delta.text
                            yield {"type": "text", "text": ev.delta.text}
                    msg = await stream.get_final_message()
                if msg.stop_reason == "refusal":
                    yield {"type": "error", "message": "El modelo prefirió no responder a eso."}
                    return
                uses = [b for b in msg.content if b.type == "tool_use"]
                new.append({"role": "assistant", "content": [b.to_dict() for b in msg.content],
                            "text": "".join(b.text for b in msg.content if b.type == "text").strip(),
                            "tools": [{"name": u.name, "label": LABELS.get(u.name, u.name)} for u in uses]})
                if not uses:
                    if msg.stop_reason == "max_tokens":
                        yield {"type": "text", "text": "\n\n(respuesta cortada por longitud)"}
                    break
                results = []
                for u in uses:
                    yield {"type": "tool", "name": u.name, "label": LABELS.get(u.name, u.name)}
                    try:
                        out = await self._tool(u.name, u.input if isinstance(u.input, dict) else {})
                        results.append({"type": "tool_result", "tool_use_id": u.id, "content": dumps(out)})
                        used.append(u.name)
                        yield {"type": "tool_done", "name": u.name, "ok": True}
                    except (HQError, ToolError, KeyError, ValueError) as e:
                        results.append({"type": "tool_result", "tool_use_id": u.id, "is_error": True, "content": str(e)})
                        yield {"type": "tool_done", "name": u.name, "ok": False, "error": str(e)}
                new.append({"role": "user", "content": results, "text": ""})
                if shown_text and not shown_text.endswith("\n"):
                    shown_text += "\n\n"
                    yield {"type": "text", "text": "\n\n"}
            else:
                yield {"type": "text", "text": "\n\n(he parado: demasiadas consultas seguidas)"}
        except Exception as e:  # noqa: BLE001
            from app.hq.llm import describe_error
            msg_ = describe_error(e)
            log.warning("chat: %s", msg_)
            yield {"type": "error", "message": msg_}
            return
        # si el bucle acabó en tool_result (límite de rondas) se cierra con un turno del asistente para dejar el historial válido
        if new[-1]["role"] == "user":
            new.append({"role": "assistant", "content": [{"type": "text", "text": "(he parado: demasiadas consultas seguidas)"}],
                        "text": "(he parado: demasiadas consultas seguidas)", "tools": []})
        turns = self._save(cid, new, text if not history else None)
        if "create_task" in used or "send_instruction" in used:
            hq.log(None, "chat", "El chat de IA asignó trabajo a la oficina")
        yield {"type": "done", "turns": turns}
