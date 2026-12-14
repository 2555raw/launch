"""Núcleo del AI Headquarters: agentes, tareas, mensajes, aprobaciones, actividad y conocimiento.

Es la única capa que escribe en las tablas hq_*. El runner (bucle de los agentes), el chat del coordinador,
el modo demo y la API pasan todos por aquí, así que las reglas (por ejemplo, que una aprobación solo se decide
una vez) viven en un solo sitio.
"""
from __future__ import annotations

import asyncio
import logging
from typing import Any, Callable

from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.orm import Session, sessionmaker

from app.db.models import now
from app.hq.models import (
    COMPLETED, IDLE, T_CANCELLED, T_DONE, T_FAILED, T_PENDING, T_RUNNING, T_WAITING, WAITING,
    HQActivity, HQAgent, HQApproval, HQMessage, HQTask, KnowledgeDoc)
from app.hq.tools import GROUPS, REGISTRY, Ctx, ToolError, dumps

log = logging.getLogger("hq")

MAX_OPEN_TASKS_PER_AGENT = 20
MAX_HELP_DEPTH = 3          # una petición de ayuda no puede encadenar más de 3 niveles
EDITABLE = ("name", "specialty", "function", "instructions", "personality", "color", "tools", "enabled", "look")


class HQError(Exception):
    def __init__(self, msg: str, status: int = 422):
        super().__init__(msg)
        self.status = status


def agent_dict(a: HQAgent, full: bool = False) -> dict:
    d = {"id": a.id, "name": a.name, "specialty": a.specialty, "function": a.function, "color": a.color,
         "look": a.look, "desk": a.desk, "enabled": a.enabled, "status": a.status, "status_detail": a.status_detail,
         "status_demo": a.status_demo, "current_task_id": a.current_task_id, "tools": a.tools,
         "updated_at": a.updated_at}
    if full:
        d |= {"instructions": a.instructions, "personality": a.personality, "memory": a.memory}
    return d


def task_dict(t: HQTask) -> dict:
    return {"id": t.id, "agent_id": t.agent_id, "title": t.title, "description": t.description, "status": t.status,
            "priority": t.priority, "created_by": t.created_by, "parent_id": t.parent_id, "result": t.result,
            "error": t.error, "steps": t.steps, "demo": t.demo, "created_at": t.created_at,
            "started_at": t.started_at, "finished_at": t.finished_at}


def approval_dict(a: HQApproval) -> dict:
    return {"id": a.id, "agent_id": a.agent_id, "task_id": a.task_id, "tool_use_id": a.tool_use_id,
            "action": a.action, "params": a.params,
            "summary": a.summary, "reason": a.reason, "risk": a.risk, "status": a.status,
            "decision_note": a.decision_note, "result": a.result, "demo": a.demo, "created_at": a.created_at,
            "decided_at": a.decided_at}


def msg_dict(m: HQMessage) -> dict:
    return {"id": m.id, "sender": m.sender, "recipient": m.recipient, "kind": m.kind, "content": m.content,
            "task_id": m.task_id, "read": m.read, "demo": m.demo, "ts": m.ts}


def act_dict(a: HQActivity) -> dict:
    return {"id": a.id, "agent_id": a.agent_id, "kind": a.kind, "message": a.message, "data": a.data,
            "demo": a.demo, "ts": a.ts}


def doc_dict(d: KnowledgeDoc, full: bool = True) -> dict:
    out = {"id": d.id, "title": d.title, "tags": d.tags, "author": d.author, "created_at": d.created_at,
           "updated_at": d.updated_at}
    out["content" if full else "excerpt"] = d.content if full else d.content[:240]
    return out


def readable_steps(transcript: list) -> list[dict]:
    """Convierte el bucle con el modelo en pasos legibles para el panel del agente."""
    out: list[dict] = []
    for m in transcript:
        content = m.get("content")
        if isinstance(content, str):
            continue  # el enunciado de la tarea
        for b in content or []:
            t = b.get("type")
            if t == "text" and b.get("text", "").strip():
                out.append({"kind": "text", "text": b["text"]})
            elif t == "tool_use":
                tl = REGISTRY.get(b.get("name"))
                out.append({"kind": "tool", "name": b.get("name"), "label": tl.label if tl else b.get("name"),
                            "input": b.get("input")})
            elif t == "tool_result":
                c = b.get("content")
                txt = c if isinstance(c, str) else dumps(c)
                out.append({"kind": "result", "error": bool(b.get("is_error")), "text": txt[:600]})
    return out


class HQ:
    def __init__(self, sm: sessionmaker[Session], store, llm, market, notify: Callable[[dict], Any] | None = None):
        self.sm, self.store, self.llm, self.market, self.notify = sm, store, llm, market, notify

    # ------------------------------------------------------------------ eventos
    def emit(self, event: str, **data) -> None:
        """Aviso en tiempo real al frontend (por WebSocket). Nunca lleva secretos."""
        if not self.notify:
            return
        try:
            asyncio.get_running_loop().create_task(self.notify({"type": "hq", "event": event, **data}))
        except RuntimeError:
            pass  # sin bucle (tests síncronos)

    def log(self, agent_id: str | None, kind: str, message: str, data: dict | None = None, demo: bool = False):
        with self.sm() as s:
            a = HQActivity(agent_id=agent_id, kind=kind, message=message, data=data or {}, demo=demo)
            s.add(a)
            s.commit()
            d = act_dict(a)
        self.emit("activity", activity=d)
        return d

    @property
    def demo_mode(self) -> bool:
        return self.store.get("hq.demo") == "on"

    # ------------------------------------------------------------------ agentes
    def list_agents(self, full: bool = False) -> list[dict]:
        with self.sm() as s:
            return [agent_dict(a, full) for a in s.scalars(select(HQAgent).order_by(HQAgent.desk))]

    def _agent(self, s: Session, agent_id: str) -> HQAgent:
        a = s.get(HQAgent, agent_id)
        if not a:
            raise HQError(f"No existe el agente «{agent_id}».", 404)
        return a

    def get_agent(self, agent_id: str, full: bool = True) -> dict:
        with self.sm() as s:
            return agent_dict(self._agent(s, agent_id), full)

    def agent_detail(self, agent_id: str) -> dict:
        with self.sm() as s:
            a = self._agent(s, agent_id)
            d = agent_dict(a, True)
            tasks = s.scalars(select(HQTask).where(HQTask.agent_id == agent_id).order_by(HQTask.id.desc()).limit(60)).all()
            d["pending_tasks"] = [task_dict(t) for t in tasks if t.status in (T_PENDING, T_RUNNING, T_WAITING)]
            d["history"] = [task_dict(t) for t in tasks if t.status in (T_DONE, T_FAILED, T_CANCELLED)]
            d["activity"] = [act_dict(x) for x in s.scalars(select(HQActivity).where(HQActivity.agent_id == agent_id)
                                                             .order_by(HQActivity.id.desc()).limit(40))]
            d["messages"] = [msg_dict(m) for m in s.scalars(
                select(HQMessage).where(or_(HQMessage.recipient == agent_id, HQMessage.sender == agent_id))
                .order_by(HQMessage.id.desc()).limit(30))]
            d["approvals"] = [approval_dict(x) for x in s.scalars(
                select(HQApproval).where(HQApproval.agent_id == agent_id).order_by(HQApproval.id.desc()).limit(20))]
            cur = s.get(HQTask, a.current_task_id) if a.current_task_id else None
            d["current_task"] = task_dict(cur) | {"steps_detail": readable_steps(cur.transcript)} if cur else None
        d["available_tool_groups"] = GROUPS
        return d

    def update_agent(self, agent_id: str, fields: dict) -> dict:
        bad = [k for k in fields if k not in EDITABLE]
        if bad:
            raise HQError(f"No se puede editar: {', '.join(bad)}")
        if "tools" in fields:
            unknown = [g for g in fields["tools"] if g not in GROUPS or g == "base"]
            if unknown:
                raise HQError(f"Grupos de herramientas desconocidos: {', '.join(unknown)}")
        with self.sm() as s:
            a = self._agent(s, agent_id)
            for k, v in fields.items():
                setattr(a, k, v)
            a.updated_at = now()
            s.commit()
            d = agent_dict(a, True)
        self.log(agent_id, "profile", f"Perfil actualizado ({', '.join(fields)})")
        self.emit("agent", agent=d)
        return d

    def add_memory(self, agent_id: str, text: str, source: str = "usuario") -> list:
        text = text.strip()[:1000]
        if not text:
            raise HQError("La nota está vacía.")
        with self.sm() as s:
            a = self._agent(s, agent_id)
            a.memory = [*(a.memory or []), {"ts": now(), "text": text, "source": source}][-50:]
            s.commit()
            mem = a.memory
        self.log(agent_id, "memory", f"Nota guardada en memoria: {text[:80]}")
        return mem

    def delete_memory(self, agent_id: str, index: int) -> list:
        with self.sm() as s:
            a = self._agent(s, agent_id)
            mem = list(a.memory or [])
            if not 0 <= index < len(mem):
                raise HQError("Esa nota no existe.", 404)
            mem.pop(index)
            a.memory = mem
            s.commit()
            return mem

    def set_status(self, agent_id: str, status: str, detail: str = "", demo: bool = False,
                   task_id: int | None | type(...) = ...) -> None:
        with self.sm() as s:
            a = s.get(HQAgent, agent_id)
            if not a:
                return
            changed = (a.status, a.status_detail, a.status_demo) != (status, detail, demo)
            a.status, a.status_detail, a.status_demo, a.updated_at = status, detail[:200], demo, now()
            if task_id is not ...:
                a.current_task_id = task_id
                changed = True
            s.commit()
            d = agent_dict(a)
        if changed:
            self.emit("agent", agent=d)

    # ------------------------------------------------------------------ tareas
    def create_task(self, agent_id: str, title: str, description: str = "", priority: int = 2,
                    created_by: str = "user", parent_id: int | None = None, demo: bool = False) -> dict:
        title = (title or "").strip()[:200]
        if not title:
            raise HQError("La tarea necesita un título.")
        if priority not in (1, 2, 3):
            raise HQError("Prioridad: 1 alta, 2 normal o 3 baja.")
        if created_by == f"agent:{agent_id}":
            raise HQError("Un agente no puede pedirse ayuda a sí mismo.")
        with self.sm() as s:
            a = self._agent(s, agent_id)
            if not a.enabled:
                raise HQError(f"{a.name} está desactivado.")
            open_n = s.scalar(select(func.count()).select_from(HQTask).where(
                HQTask.agent_id == agent_id, HQTask.status.in_((T_PENDING, T_RUNNING, T_WAITING))))
            if open_n >= MAX_OPEN_TASKS_PER_AGENT:
                raise HQError(f"{a.name} ya tiene {open_n} tareas abiertas.")
            depth, p = 0, parent_id
            while p is not None:
                depth += 1
                if depth > MAX_HELP_DEPTH:
                    raise HQError("Demasiadas peticiones de ayuda encadenadas.")
                parent = s.get(HQTask, p)
                p = parent.parent_id if parent else None
            t = HQTask(agent_id=agent_id, title=title, description=(description or "")[:8000], priority=priority,
                       created_by=created_by, parent_id=parent_id, demo=demo)
            s.add(t)
            s.commit()
            d = task_dict(t)
            name = a.name
        self.log(agent_id, "task_created", f"Nueva tarea para {name}: {title}", {"task_id": d["id"], "by": created_by},
                 demo=demo)
        self.emit("task", task=d)
        return d

    def list_tasks(self, status: str | None = None, agent_id: str | None = None, limit: int = 200) -> list[dict]:
        q = select(HQTask).order_by(HQTask.id.desc()).limit(min(max(limit, 1), 500))
        if status == "open":
            q = q.where(HQTask.status.in_((T_PENDING, T_RUNNING, T_WAITING)))
        elif status:
            q = q.where(HQTask.status == status)
        if agent_id:
            q = q.where(HQTask.agent_id == agent_id)
        with self.sm() as s:
            return [task_dict(t) for t in s.scalars(q)]

    def task_detail(self, task_id: int) -> dict:
        with self.sm() as s:
            t = s.get(HQTask, task_id)
            if not t:
                raise HQError("No existe esa tarea.", 404)
            d = task_dict(t)
            d["steps_detail"] = readable_steps(t.transcript)
            d["approvals"] = [approval_dict(a) for a in s.scalars(select(HQApproval).where(HQApproval.task_id == task_id))]
            d["subtasks"] = [task_dict(x) for x in s.scalars(select(HQTask).where(HQTask.parent_id == task_id))]
        return d

    def cancel_task(self, task_id: int) -> dict:
        with self.sm() as s:
            t = s.get(HQTask, task_id)
            if not t:
                raise HQError("No existe esa tarea.", 404)
            if t.status not in (T_PENDING, T_RUNNING, T_WAITING):
                raise HQError("La tarea ya terminó.")
            t.status, t.finished_at, t.error = T_CANCELLED, now(), "Cancelada por el usuario"
            # sus aprobaciones pendientes dejan de tener sentido
            s.execute(update(HQApproval).where(HQApproval.task_id == task_id, HQApproval.status == "pending")
                      .values(status="rejected", decision_note="Tarea cancelada", decided_at=now()))
            s.commit()
            d = task_dict(t)
        self.log(d["agent_id"], "task_cancelled", f"Tarea cancelada: {d['title']}", {"task_id": task_id}, demo=d["demo"])
        self.emit("task", task=d)
        self.emit("approvals")
        return d

    def retry_task(self, task_id: int) -> dict:
        with self.sm() as s:
            t = s.get(HQTask, task_id)
            if not t:
                raise HQError("No existe esa tarea.", 404)
            if t.demo:
                raise HQError("Las tareas de demostración no se reintentan.")
            if t.status not in (T_FAILED, T_CANCELLED):
                raise HQError("Solo se reintentan tareas fallidas o canceladas.")
            agent_id, title, desc, prio = t.agent_id, t.title, t.description, t.priority
        return self.create_task(agent_id, title, desc, prio, created_by="user")

    # ------------------------------------------------------------------ mensajes entre agentes
    def send_message(self, sender: str, recipient: str, content: str, kind: str = "message",
                     task_id: int | None = None, demo: bool = False) -> dict:
        content = (content or "").strip()[:4000]
        if not content:
            raise HQError("El mensaje está vacío.")
        if sender == recipient:
            raise HQError("No puedes enviarte un mensaje a ti mismo.")
        with self.sm() as s:
            self._agent(s, recipient)
            m = HQMessage(sender=sender, recipient=recipient, kind=kind, content=content, task_id=task_id, demo=demo)
            s.add(m)
            s.commit()
            d = msg_dict(m)
        who = sender.upper() if sender not in ("user", "coordinator") else ("Tú" if sender == "user" else "Coordinador IA")
        self.log(recipient, "message", f"{who} → {recipient.upper()}: {content[:120]}", {"message_id": d["id"],
                                                                                          "sender": sender}, demo=demo)
        self.emit("message", message=d)
        return d

    def take_unread(self, agent_id: str) -> list[dict]:
        with self.sm() as s:
            rows = s.scalars(select(HQMessage).where(HQMessage.recipient == agent_id, HQMessage.read.is_(False),
                                                     HQMessage.demo.is_(False)).order_by(HQMessage.id)).all()
            for m in rows:
                m.read = True
            s.commit()
            return [msg_dict(m) for m in rows]

    def list_messages(self, agent_id: str | None = None, limit: int = 100) -> list[dict]:
        q = select(HQMessage).order_by(HQMessage.id.desc()).limit(min(max(limit, 1), 500))
        if agent_id:
            q = q.where(or_(HQMessage.recipient == agent_id, HQMessage.sender == agent_id))
        with self.sm() as s:
            return [msg_dict(m) for m in s.scalars(q)]

    # ------------------------------------------------------------------ aprobaciones
    def create_approval(self, agent_id: str, action: str, params: dict, summary: str, reason: str, risk: str,
                        task_id: int | None = None, tool_use_id: str | None = None, demo: bool = False) -> dict:
        with self.sm() as s:
            a = HQApproval(agent_id=agent_id, action=action, params=params, summary=summary[:300], reason=reason[:2000],
                           risk=risk, task_id=task_id, tool_use_id=tool_use_id, demo=demo)
            s.add(a)
            s.commit()
            d = approval_dict(a)
        self.log(agent_id, "approval_requested", f"Pide aprobación: {d['summary']}", {"approval_id": d["id"]}, demo=demo)
        self.emit("approval", approval=d)
        return d

    def list_approvals(self, status: str | None = None, limit: int = 200) -> list[dict]:
        q = select(HQApproval).order_by(HQApproval.id.desc()).limit(min(max(limit, 1), 500))
        if status:
            q = q.where(HQApproval.status == status)
        with self.sm() as s:
            return [approval_dict(a) for a in s.scalars(q)]

    async def decide(self, approval_id: int, approve: bool, note: str | None = None) -> dict:
        """APROBAR o RECHAZAR. La aprobación se «reclama» de forma atómica: dos clics, dos pestañas o un reintento
        no pueden ejecutar la misma acción dos veces."""
        status = "approved" if approve else "rejected"
        with self.sm() as s:
            n = s.execute(update(HQApproval).where(HQApproval.id == approval_id, HQApproval.status == "pending")
                          .values(status=status, decided_at=now(), decision_note=(note or None))).rowcount
            s.commit()
            a = s.get(HQApproval, approval_id)
            if not a:
                raise HQError("No existe esa solicitud.", 404)
            if n == 0:
                raise HQError(f"Esta solicitud ya estaba decidida ({a.status}).", 409)
            ap = approval_dict(a)

        result: dict
        if not approve:
            result = {"rejected": True, "note": note or ""}
            tool_result = {"type": "tool_result", "tool_use_id": ap["tool_use_id"], "is_error": True,
                           "content": "El usuario RECHAZÓ esta acción" + (f": {note}" if note else ".") +
                                      " No la repitas; sigue sin ella o explica qué harías en su lugar."}
            self.log(ap["agent_id"], "approval_rejected", f"Rechazado: {ap['summary']}", {"approval_id": approval_id},
                     demo=ap["demo"])
        elif ap["demo"]:
            result = {"demo": True, "note": "Demostración: no se ha ejecutado nada."}
            tool_result = None
            self.log(ap["agent_id"], "approval_approved", f"Aprobado (demo, sin ejecutar): {ap['summary']}",
                     {"approval_id": approval_id}, demo=True)
        else:
            tool = REGISTRY.get(ap["action"])
            try:
                if not tool or not tool.approval:
                    raise ToolError("Acción desconocida.")
                out = await tool.run(Ctx(self, ap["agent_id"], ap["task_id"]), ap["params"])
                result = {"ok": True, "output": out}
                tool_result = {"type": "tool_result", "tool_use_id": ap["tool_use_id"],
                               "content": "Aprobado por el usuario y ejecutado. Resultado: " + dumps(out)}
                self.log(ap["agent_id"], "approval_executed", f"Aprobado y ejecutado: {ap['summary']}",
                         {"approval_id": approval_id})
            except Exception as e:  # noqa: BLE001 — cualquier fallo se registra y se le cuenta al agente
                errors = getattr(e, "errors", None) or [str(e)]
                result = {"ok": False, "errors": errors}
                tool_result = {"type": "tool_result", "tool_use_id": ap["tool_use_id"], "is_error": True,
                               "content": "Aprobado, pero la ejecución falló: " + "; ".join(errors)}
                with self.sm() as s:
                    s.execute(update(HQApproval).where(HQApproval.id == approval_id).values(status="failed"))
                    s.commit()
                self.log(ap["agent_id"], "approval_failed", f"Aprobado pero falló: {'; '.join(errors)[:160]}",
                         {"approval_id": approval_id})

        with self.sm() as s:
            a = s.get(HQApproval, approval_id)
            a.result = result
            s.commit()
            ap = approval_dict(a)
        if ap["task_id"] and ap["tool_use_id"] and tool_result:
            self._resume_after_decision(ap["task_id"], tool_result)
        elif ap["task_id"] and ap["demo"]:
            self._finish_demo_task(ap["task_id"], approve)
        self.emit("approval", approval=ap)
        return ap

    def _resume_after_decision(self, task_id: int, tool_result: dict) -> None:
        """Añade el resultado a la tarea; cuando ya no queda ninguna aprobación pendiente del mismo turno,
        devuelve la tarea a la cola para que el agente siga."""
        with self.sm() as s:
            t = s.get(HQTask, task_id)
            if not t or t.status != T_WAITING:
                return
            t.pending_results = [*t.pending_results, tool_result]
            still = s.scalar(select(func.count()).select_from(HQApproval).where(
                HQApproval.task_id == task_id, HQApproval.status == "pending"))
            if still == 0:
                t.transcript = [*t.transcript, {"role": "user", "content": t.pending_results}]
                t.pending_results = []
                t.status = T_PENDING
            s.commit()
            d = task_dict(t)
        self.emit("task", task=d)

    def _finish_demo_task(self, task_id: int, approved: bool) -> None:
        with self.sm() as s:
            t = s.get(HQTask, task_id)
            if not t or t.status != T_WAITING:
                return
            t.status, t.finished_at = (T_DONE if approved else T_CANCELLED), now()
            t.result = "Demostración: aprobado (no se ejecutó nada)." if approved else "Demostración: rechazado."
            s.commit()
            agent_id = t.agent_id
        self.set_status(agent_id, COMPLETED if approved else IDLE, "Demo", demo=True, task_id=None)

    # ------------------------------------------------------------------ conocimiento
    def list_docs(self) -> list[dict]:
        with self.sm() as s:
            return [doc_dict(d, False) for d in s.scalars(select(KnowledgeDoc).order_by(KnowledgeDoc.updated_at.desc()))]

    def get_doc(self, doc_id: int) -> dict | None:
        with self.sm() as s:
            d = s.get(KnowledgeDoc, doc_id)
            return doc_dict(d) if d else None

    def create_doc(self, title: str, content: str, tags: list[str], author: str = "user") -> dict:
        title = (title or "").strip()[:200]
        if not title:
            raise HQError("El documento necesita un título.")
        with self.sm() as s:
            d = KnowledgeDoc(title=title, content=(content or "")[:100_000], tags=[t[:30] for t in tags][:10], author=author)
            s.add(d)
            s.commit()
            out = doc_dict(d)
        self.log(None if author == "user" else author, "knowledge", f"Documento creado: {title}", {"doc_id": out["id"]})
        self.emit("knowledge")
        return out

    def update_doc(self, doc_id: int, title: str | None, content: str | None, tags: list[str] | None) -> dict:
        with self.sm() as s:
            d = s.get(KnowledgeDoc, doc_id)
            if not d:
                raise HQError("No existe ese documento.", 404)
            if title is not None:
                if not title.strip():
                    raise HQError("El documento necesita un título.")
                d.title = title.strip()[:200]
            if content is not None:
                d.content = content[:100_000]
            if tags is not None:
                d.tags = [t[:30] for t in tags][:10]
            d.updated_at = now()
            s.commit()
            out = doc_dict(d)
        self.emit("knowledge")
        return out

    def delete_doc(self, doc_id: int) -> bool:
        with self.sm() as s:
            n = s.execute(delete(KnowledgeDoc).where(KnowledgeDoc.id == doc_id)).rowcount
            s.commit()
        if n:
            self.emit("knowledge")
        return bool(n)

    def search_knowledge(self, query: str, limit: int = 8) -> list[dict]:
        words = [w for w in query.lower().split() if len(w) > 1][:8]
        with self.sm() as s:
            docs = s.scalars(select(KnowledgeDoc)).all()
            scored = []
            for d in docs:
                hay = f"{d.title} {' '.join(d.tags)} {d.content}".lower()
                score = sum(hay.count(w) + 3 * d.title.lower().count(w) for w in words) if words else 1
                if score:
                    scored.append((score, d))
            scored.sort(key=lambda x: -x[0])
            return [doc_dict(d, False) for _, d in scored[:limit]]

    # ------------------------------------------------------------------ actividad y vistas
    def list_activity(self, agent_id: str | None = None, limit: int = 100, before: int | None = None) -> list[dict]:
        q = select(HQActivity).order_by(HQActivity.id.desc()).limit(min(max(limit, 1), 500))
        if agent_id:
            q = q.where(HQActivity.agent_id == agent_id)
        if before:
            q = q.where(HQActivity.id < before)
        with self.sm() as s:
            return [act_dict(a) for a in s.scalars(q)]

    def office_status(self) -> dict:
        with self.sm() as s:
            agents = s.scalars(select(HQAgent).order_by(HQAgent.desk)).all()
            tasks = {t.id: t for t in s.scalars(select(HQTask).where(
                HQTask.id.in_([a.current_task_id for a in agents if a.current_task_id])))}
            open_by = dict(s.execute(select(HQTask.agent_id, func.count()).where(
                HQTask.status.in_((T_PENDING, T_RUNNING, T_WAITING)), HQTask.demo.is_(False)).group_by(HQTask.agent_id)).all())
            pending_appr = s.scalar(select(func.count()).select_from(HQApproval).where(
                HQApproval.status == "pending", HQApproval.demo.is_(False)))
        return {"ia_conectada": self.llm.configured, "aprobaciones_pendientes": pending_appr, "agentes": [
            {"id": a.id, "nombre": a.name, "especialidad": a.specialty, "funcion": a.function or "por asignar",
             "estado": a.status + (" (demo)" if a.status_demo else ""), "detalle": a.status_detail,
             "activo": a.enabled, "tareas_abiertas": open_by.get(a.id, 0),
             "tarea_actual": tasks[a.current_task_id].title if a.current_task_id in tasks else None} for a in agents]}

    def state(self) -> dict:
        """Todo lo que la oficina necesita para pintarse, en una sola llamada."""
        with self.sm() as s:
            counts = dict(s.execute(select(HQTask.status, func.count()).group_by(HQTask.status)).all())
            pending = [approval_dict(a) for a in s.scalars(select(HQApproval).where(HQApproval.status == "pending")
                                                            .order_by(HQApproval.id))]
            cur_ids = [i for (i,) in s.execute(select(HQAgent.current_task_id).where(HQAgent.current_task_id.is_not(None)))]
            current = {t.id: task_dict(t) for t in s.scalars(select(HQTask).where(HQTask.id.in_(cur_ids)))}
            recent = [act_dict(a) for a in s.scalars(select(HQActivity).order_by(HQActivity.id.desc()).limit(30))]
            docs = s.scalar(select(func.count()).select_from(KnowledgeDoc))
        agents = self.list_agents()
        for a in agents:
            a["current_task"] = current.get(a["current_task_id"])
        return {"agents": agents, "approvals": pending, "task_counts": counts, "activity": recent,
                "knowledge_docs": docs, "ai": {"configured": self.llm.configured, "model": self.llm.model},
                "demo": self.demo_mode, "ts": now()}

    # ------------------------------------------------------------------ demo
    def clear_demo(self) -> dict:
        with self.sm() as s:
            n_t = s.execute(delete(HQTask).where(HQTask.demo.is_(True))).rowcount
            n_a = s.execute(delete(HQApproval).where(HQApproval.demo.is_(True))).rowcount
            s.execute(delete(HQActivity).where(HQActivity.demo.is_(True)))
            s.execute(delete(HQMessage).where(HQMessage.demo.is_(True)))
            s.execute(update(HQAgent).where(HQAgent.status_demo.is_(True))
                      .values(status=IDLE, status_detail="", status_demo=False, current_task_id=None))
            s.commit()
        self.emit("reset")
        return {"tasks": n_t, "approvals": n_a}

    def recover(self) -> None:
        """Al arrancar: las tareas que se quedaron a medias vuelven a la cola y los estados se limpian."""
        with self.sm() as s:
            s.execute(update(HQTask).where(HQTask.status == T_RUNNING).values(status=T_PENDING))
            s.execute(update(HQAgent).values(status=IDLE, status_detail="", status_demo=False, current_task_id=None))
            waiting = s.scalars(select(HQTask).where(HQTask.status == T_WAITING)).all()
            for t in waiting:
                s.execute(update(HQAgent).where(HQAgent.id == t.agent_id)
                          .values(status=WAITING, status_detail=f"Esperando tu aprobación · {t.title}"[:200],
                                  status_demo=bool(t.demo), current_task_id=t.id))
            s.commit()
