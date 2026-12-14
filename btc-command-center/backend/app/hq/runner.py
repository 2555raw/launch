"""Bucle de trabajo de los agentes.

- Sin IA conectada no se ejecuta nada: las tareas esperan en la cola y los agentes salen en Idle («Sin IA conectada»).
  No se finge trabajo.
- Con IA: cada agente toma su siguiente tarea (una a la vez) y trabaja en un bucle manual con herramientas.
  Las herramientas que requieren aprobación crean una solicitud y PAUSAN la tarea: el agente pasa a
  «Waiting for Approval» y solo continúa cuando decides.
- El modo demo es aparte: mueve a los agentes libres con estados de ejemplo marcados como DEMO y crea
  solicitudes de ejemplo que, aunque las apruebes, no ejecutan nada.
"""
from __future__ import annotations

import asyncio
import json
import logging
import random

from sqlalchemy import select

from app.db.models import now
from app.hq.llm import NotConfigured, describe_error
from app.hq.models import (
    COMPLETED, IDLE, T_DONE, T_FAILED, T_PENDING, T_RUNNING, T_WAITING, THINKING, WAITING, WORKING, HQAgent, HQTask)
from app.hq.service import HQ, HQError
from app.hq.tools import REGISTRY, Ctx, ToolError, dumps, tools_for

log = logging.getLogger("hq.runner")

MAX_STEPS = 12          # llamadas al modelo por tarea
COMPLETED_FOR_S = 25    # cuánto se ve «Completed» antes de volver a Idle
MAX_PARALLEL = 4        # agentes trabajando con el modelo a la vez

COMMON_RULES = """Reglas de la empresa (obligatorias):
- Responde y escribe siempre en español.
- Solo trabajas con datos que obtienes de tus herramientas. Nunca inventes precios, señales, cifras ni resultados. Si una herramienta dice que algo no está disponible, dilo tal cual.
- Las señales de trading solo salen del motor determinista (get_btc_signal). Si dice ESPERAR, no propongas operaciones. Es preferible decir veinte veces «no operar» que inventar una señal.
- Todo el trading es PAPER (práctica). No existe modo real.
- Las acciones sensibles necesitan aprobación del usuario: la herramienta crea la solicitud y tú esperas. Si te la rechazan, acéptalo y no insistas.
- Tu memoria son las notas que guardas con save_memory. No digas que aprendes o mejoras solo.
- Si no puedes hacer algo con tus herramientas, dilo en el resultado o pide ayuda a un compañero con request_help.
- Sé breve. Termina SIEMPRE llamando a complete_task con el resultado."""


def system_prompt(agent: dict, team: list[dict]) -> str:
    mates = "\n".join(f"- {m['id']}: {m['name']} · {m['specialty']}" for m in team if m["id"] != agent["id"])
    return (f"Eres {agent['name']}, un agente del AI Headquarters del usuario.\n"
            f"Especialidad: {agent['specialty']}\n"
            f"Función: {agent['function'] or 'todavía sin asignar: haz lo que te pidan dentro de tus herramientas.'}\n"
            f"Personalidad: {agent['personality'] or 'profesional y concisa'}\n\n"
            f"Instrucciones del usuario:\n{agent['instructions'] or '(ninguna)'}\n\n{COMMON_RULES}\n\n"
            f"Compañeros (usa su id con send_message_to_agent o request_help):\n{mates}")


def task_prompt(task: dict, agent: dict, unread: list[dict]) -> str:
    lines = [f"TAREA #{task['id']} (prioridad {['', 'alta', 'normal', 'baja'][task['priority']]}, "
             f"encargada por {task['created_by']}): {task['title']}"]
    if task["description"]:
        lines.append(f"Detalles: {task['description']}")
    if agent.get("memory"):
        lines.append("Tu memoria:\n" + "\n".join(f"- {m['text']}" for m in agent["memory"][-15:]))
    if unread:
        lines.append("Mensajes recibidos:\n" + "\n".join(f"- de {m['sender']}: {m['content']}" for m in unread))
    return "\n\n".join(lines)


class Runner:
    def __init__(self, hq: HQ):
        self.hq = hq
        self.jobs: dict[str, asyncio.Task] = {}
        self.sem = asyncio.Semaphore(MAX_PARALLEL)
        self.demo = DemoEngine(hq)

    async def loop(self, every: float = 1.5):
        while True:
            try:
                await self.tick()
            except Exception as e:  # noqa: BLE001 — el bucle nunca debe morir
                log.exception("runner: %s", e)
            await asyncio.sleep(every)

    async def tick(self):
        hq = self.hq
        configured = hq.llm.configured
        demo = hq.demo_mode
        with hq.sm() as s:
            agents = s.scalars(select(HQAgent).where(HQAgent.enabled.is_(True)).order_by(HQAgent.desk)).all()
            ready = {}
            for a in agents:
                if a.id in self.jobs and not self.jobs[a.id].done():
                    continue
                if s.scalar(select(HQTask.id).where(HQTask.agent_id == a.id, HQTask.status == T_WAITING,
                                                    HQTask.demo.is_(False)).limit(1)):
                    continue  # espera una decisión tuya antes de seguir con otra cosa
                t = s.scalars(select(HQTask).where(HQTask.agent_id == a.id, HQTask.status == T_PENDING,
                                                   HQTask.demo.is_(False))
                              .order_by(HQTask.priority, HQTask.id).limit(1)).first()
                ready[a.id] = (t.id if t else None, a.status, a.status_detail, a.status_demo, a.updated_at)
        free = []
        for agent_id, (task_id, status, detail, sdemo, upd) in ready.items():
            if task_id and configured:
                self.jobs[agent_id] = asyncio.create_task(self.run(agent_id, task_id))
                continue
            if sdemo and demo:
                free.append(agent_id)
                continue
            # estado honesto cuando no hay trabajo real
            want = "Sin IA conectada" if not configured else ("Tarea en cola" if task_id else "Sin tareas")
            if status == COMPLETED and now() - upd < COMPLETED_FOR_S and not sdemo:
                continue
            if (status, detail, sdemo) != (IDLE, want, False):
                hq.set_status(agent_id, IDLE, want, task_id=None)
            free.append(agent_id)
        if demo:
            await self.demo.tick(free)

    # ------------------------------------------------------------------ una tarea
    async def run(self, agent_id: str, task_id: int):
        hq = self.hq
        async with self.sem:
            try:
                await self._run(agent_id, task_id)
            except Exception as e:  # noqa: BLE001
                msg = str(e) if isinstance(e, (NotConfigured, HQError)) else describe_error(e)
                log.warning("tarea %s de %s falló: %s", task_id, agent_id, msg)
                self._finish(task_id, agent_id, ok=False, text=msg)

    def _load(self, task_id: int) -> HQTask | None:
        with self.hq.sm() as s:
            return s.get(HQTask, task_id)

    def _save(self, task_id: int, **fields):
        with self.hq.sm() as s:
            t = s.get(HQTask, task_id)
            for k, v in fields.items():
                setattr(t, k, v)
            s.commit()
            from app.hq.service import task_dict
            d = task_dict(t)
        self.hq.emit("task", task=d)

    def _finish(self, task_id: int, agent_id: str, ok: bool, text: str):
        t = self._load(task_id)
        if not t or t.status not in (T_PENDING, T_RUNNING):
            return  # cancelada mientras tanto
        self._save(task_id, status=T_DONE if ok else T_FAILED, result=text if ok else None,
                   error=None if ok else text, finished_at=now())
        self.hq.set_status(agent_id, COMPLETED if ok else IDLE, ("Terminado: " if ok else "Falló: ") + t.title,
                           task_id=None)
        self.hq.log(agent_id, "task_done" if ok else "task_failed",
                    f"{'Completó' if ok else 'Falló'}: {t.title}" + ("" if ok else f" — {text}"),
                    {"task_id": task_id, "result": (text or "")[:500]})

    async def _run(self, agent_id: str, task_id: int):
        hq = self.hq
        t = self._load(task_id)
        if not t or t.status != T_PENDING:
            return
        from app.hq.service import task_dict
        agent = hq.get_agent(agent_id)
        team = hq.list_agents()
        transcript = list(t.transcript or [])
        if not transcript:
            unread = hq.take_unread(agent_id)
            transcript = [{"role": "user", "content": task_prompt(task_dict(t), agent, unread)}]
            hq.log(agent_id, "task_started", f"Empieza: {t.title}", {"task_id": task_id})
        self._save(task_id, status=T_RUNNING, transcript=transcript, started_at=t.started_at or now())
        system = system_prompt(agent, team)
        tools = tools_for(agent["tools"] or [])
        allowed = {x.name for x in tools}
        steps = t.steps

        while True:
            if self._load(task_id).status != T_RUNNING:
                return  # cancelada
            if steps >= MAX_STEPS:
                self._finish(task_id, agent_id, False, f"Se alcanzó el límite de {MAX_STEPS} pasos sin terminar.")
                return
            hq.set_status(agent_id, THINKING, f"Pensando · {t.title}", task_id=task_id)
            resp = await hq.llm.create(system=system, messages=transcript, tools=[x.api() for x in tools])
            steps += 1
            transcript = [*transcript, {"role": "assistant", "content": [b.to_dict() for b in resp.content]}]
            self._save(task_id, transcript=transcript, steps=steps)
            if self._load(task_id).status != T_RUNNING:
                return
            if resp.stop_reason == "refusal":
                self._finish(task_id, agent_id, False, "El modelo se negó a hacer esta tarea.")
                return
            uses = [b for b in resp.content if b.type == "tool_use"]
            if not uses:
                text = "".join(b.text for b in resp.content if b.type == "text").strip()
                if resp.stop_reason == "max_tokens":
                    text += "\n(cortado por longitud)"
                self._finish(task_id, agent_id, True, text or "(sin resultado)")
                return

            results, waiting, final = [], 0, None
            for u in uses:
                params = u.input if isinstance(u.input, dict) else {}
                tool = REGISTRY.get(u.name)
                if not tool or u.name not in allowed:
                    results.append(_err(u.id, f"No tienes la herramienta «{u.name}»."))
                    continue
                ctx = Ctx(hq, agent_id, task_id)
                if tool.approval:
                    problems = await tool.check(ctx, params) if tool.check else []
                    if problems:
                        results.append(_err(u.id, "No se pidió aprobación porque no pasa las validaciones: " +
                                            "; ".join(problems)))
                        hq.log(agent_id, "validation", f"Propuesta descartada por validación: {'; '.join(problems)[:160]}",
                               {"task_id": task_id, "action": u.name})
                        continue
                    hq.create_approval(agent_id, u.name, {k: v for k, v in params.items() if k != "reason"},
                                       tool.summarize(params) if tool.summarize else tool.label,
                                       str(params.get("reason", "")), tool.risk, task_id=task_id, tool_use_id=u.id)
                    waiting += 1
                    continue
                hq.set_status(agent_id, WORKING, f"{tool.label} · {t.title}", task_id=task_id)
                try:
                    out = await tool.run(ctx, params)
                    results.append({"type": "tool_result", "tool_use_id": u.id, "content": dumps(out)})
                    if u.name == "complete_task":
                        final = str(params.get("result", "")).strip() or "(sin resultado)"
                except (ToolError, HQError) as e:
                    results.append(_err(u.id, str(e)))
                except Exception as e:  # noqa: BLE001
                    log.exception("herramienta %s", u.name)
                    results.append(_err(u.id, f"Error interno de la herramienta: {e}"))

            if waiting:
                self._save(task_id, status=T_WAITING, pending_results=results)
                hq.set_status(agent_id, WAITING, f"Esperando tu aprobación · {t.title}", task_id=task_id)
                return
            transcript = [*transcript, {"role": "user", "content": results}]
            self._save(task_id, transcript=transcript)
            if final is not None:
                self._finish(task_id, agent_id, True, final)
                return


def _err(tool_use_id: str, msg: str) -> dict:
    return {"type": "tool_result", "tool_use_id": tool_use_id, "is_error": True, "content": msg}


# ---------------------------------------------------------------------- modo demo
DEMO_LINES = {
    THINKING: ["Organizando ideas", "Revisando el plan", "Pensando el siguiente paso"],
    WORKING: ["Escribiendo un informe", "Revisando documentos", "Preparando una presentación", "Ordenando datos"],
    COMPLETED: ["Informe listo", "Revisión terminada"],
    IDLE: ["Descanso", "Tomando un café"],
}
DEMO_APPROVALS = [
    ("write_knowledge_doc", "Crear el documento «Resumen semanal del equipo»", "Para tener en un sitio lo que hizo cada uno.", "low"),
    ("delete_knowledge_doc", "Borrar el documento «Borrador antiguo»", "Está duplicado y confunde.", "medium"),
    ("send_message_to_agent", "Avisar a todo el equipo de la reunión del lunes", "Coordinar horarios.", "low"),
]


class DemoEngine:
    """Estados y solicitudes de ejemplo. Todo lo que crea va con demo=True y la interfaz lo marca como DEMO."""

    def __init__(self, hq: HQ):
        self.hq = hq
        self.next_change: dict[str, float] = {}
        self.next_approval = now() + 20

    async def tick(self, free: list[str]):
        hq, t = self.hq, now()
        with hq.sm() as s:
            waiting = {x.agent_id for x in s.scalars(select(HQTask).where(HQTask.demo.is_(True), HQTask.status == T_WAITING))}
        for agent_id in free:
            if agent_id in waiting or t < self.next_change.get(agent_id, 0):
                continue
            state = random.choices([WORKING, THINKING, IDLE, COMPLETED], [5, 3, 2, 1])[0]
            hq.set_status(agent_id, state, "Demo · " + random.choice(DEMO_LINES[state]), demo=True, task_id=None)
            self.next_change[agent_id] = t + random.uniform(8, 22)
        pending = len(hq.list_approvals("pending"))
        candidates = [a for a in free if a not in waiting]
        if t >= self.next_approval and pending < 2 and candidates:
            self.next_approval = t + random.uniform(35, 70)
            agent_id = random.choice(candidates)
            action, summary, reason, risk = random.choice(DEMO_APPROVALS)
            task = hq.create_task(agent_id, f"Demo · {summary}", "Tarea de demostración: no hace nada real.",
                                  created_by="demo", demo=True)
            with hq.sm() as s:
                s.get(HQTask, task["id"]).status = T_WAITING
                s.commit()
            hq.create_approval(agent_id, action, {}, summary, reason, risk, task_id=task["id"], demo=True)
            hq.set_status(agent_id, WAITING, "Demo · Esperando tu aprobación", demo=True, task_id=task["id"])
