"""Rutas /api/hq/*. La API Key entra por PUT /settings/ai y nunca sale: solo se devuelve enmascarada."""
from __future__ import annotations

import asyncio
import json

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.hq.coordinator import MAX_USER_CHARS
from app.hq.llm import MODELS
from app.hq.service import HQ, HQError
from app.hq.tools import GROUPS, REGISTRY

router = APIRouter(prefix="/api/hq", tags=["hq"])


def H(req: Request) -> HQ:
    return req.app.state.hq


async def call(fn, *a, **kw):
    try:
        r = fn(*a, **kw)
        return await r if asyncio.iscoroutine(r) else r
    except HQError as e:
        raise HTTPException(e.status, {"errors": [str(e)]})


# ------------------------------------------------------------------ vista general
@router.get("/state")
async def state(req: Request):
    return H(req).state()


@router.get("/tools")
async def tools():
    return {"groups": GROUPS, "tools": [{"name": t.name, "label": t.label, "group": t.group, "approval": t.approval,
                                         "risk": t.risk, "description": t.description} for t in REGISTRY.values()]}


# ------------------------------------------------------------------ agentes
class AgentPatch(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=40)
    specialty: str | None = Field(None, min_length=1, max_length=80)
    function: str | None = Field(None, max_length=2000)
    instructions: str | None = Field(None, max_length=8000)
    personality: str | None = Field(None, max_length=2000)
    color: str | None = Field(None, pattern="^#[0-9a-fA-F]{6}$")
    tools: list[str] | None = None
    enabled: bool | None = None


class MemoryIn(BaseModel):
    text: str = Field(min_length=1, max_length=1000)


@router.get("/agents")
async def agents(req: Request):
    return H(req).list_agents(full=True)


@router.get("/agents/{agent_id}")
async def agent(req: Request, agent_id: str):
    return await call(H(req).agent_detail, agent_id)


@router.patch("/agents/{agent_id}")
async def agent_patch(req: Request, agent_id: str, body: AgentPatch):
    return await call(H(req).update_agent, agent_id, body.model_dump(exclude_none=True))


@router.post("/agents/{agent_id}/memory")
async def memory_add(req: Request, agent_id: str, body: MemoryIn):
    return await call(H(req).add_memory, agent_id, body.text, "usuario")


@router.delete("/agents/{agent_id}/memory/{index}")
async def memory_del(req: Request, agent_id: str, index: int):
    return await call(H(req).delete_memory, agent_id, index)


# ------------------------------------------------------------------ tareas
class TaskIn(BaseModel):
    agent_id: str
    title: str = Field(min_length=1, max_length=200)
    description: str = Field("", max_length=8000)
    priority: int = Field(2, ge=1, le=3)


@router.get("/tasks")
async def tasks(req: Request, status: str | None = None, agent_id: str | None = None, limit: int = 200):
    return H(req).list_tasks(status, agent_id, limit)


@router.post("/tasks")
async def task_create(req: Request, body: TaskIn):
    return await call(H(req).create_task, body.agent_id, body.title, body.description, body.priority, "user")


@router.get("/tasks/{task_id}")
async def task(req: Request, task_id: int):
    return await call(H(req).task_detail, task_id)


@router.post("/tasks/{task_id}/cancel")
async def task_cancel(req: Request, task_id: int):
    return await call(H(req).cancel_task, task_id)


@router.post("/tasks/{task_id}/retry")
async def task_retry(req: Request, task_id: int):
    return await call(H(req).retry_task, task_id)


# ------------------------------------------------------------------ aprobaciones
class DecisionIn(BaseModel):
    note: str | None = Field(None, max_length=1000)


@router.get("/approvals")
async def approvals(req: Request, status: str | None = None, limit: int = 200):
    return H(req).list_approvals(status, limit)


@router.post("/approvals/{approval_id}/approve")
async def approve(req: Request, approval_id: int, body: DecisionIn | None = None):
    return await call(H(req).decide, approval_id, True, body.note if body else None)


@router.post("/approvals/{approval_id}/reject")
async def reject(req: Request, approval_id: int, body: DecisionIn | None = None):
    return await call(H(req).decide, approval_id, False, body.note if body else None)


# ------------------------------------------------------------------ actividad y mensajes
class MessageIn(BaseModel):
    recipient: str
    content: str = Field(min_length=1, max_length=4000)


@router.get("/activity")
async def activity(req: Request, agent_id: str | None = None, limit: int = 100, before: int | None = None):
    return H(req).list_activity(agent_id, limit, before)


@router.get("/messages")
async def messages(req: Request, agent_id: str | None = None, limit: int = 100):
    return H(req).list_messages(agent_id, limit)


@router.post("/messages")
async def message_send(req: Request, body: MessageIn):
    return await call(H(req).send_message, "user", body.recipient, body.content, "instruction")


# ------------------------------------------------------------------ conocimiento
class DocIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content: str = Field("", max_length=100_000)
    tags: list[str] = Field(default_factory=list, max_length=10)


class DocPatch(BaseModel):
    title: str | None = Field(None, max_length=200)
    content: str | None = Field(None, max_length=100_000)
    tags: list[str] | None = Field(None, max_length=10)


@router.get("/knowledge")
async def docs(req: Request, q: str | None = None):
    return H(req).search_knowledge(q, 50) if q else H(req).list_docs()


@router.post("/knowledge")
async def doc_create(req: Request, body: DocIn):
    return await call(H(req).create_doc, body.title, body.content, body.tags, "user")


@router.get("/knowledge/{doc_id}")
async def doc(req: Request, doc_id: int):
    d = H(req).get_doc(doc_id)
    if not d:
        raise HTTPException(404, {"errors": ["No existe ese documento."]})
    return d


@router.patch("/knowledge/{doc_id}")
async def doc_patch(req: Request, doc_id: int, body: DocPatch):
    return await call(H(req).update_doc, doc_id, body.title, body.content, body.tags)


@router.delete("/knowledge/{doc_id}")
async def doc_delete(req: Request, doc_id: int):
    if not H(req).delete_doc(doc_id):
        raise HTTPException(404, {"errors": ["No existe ese documento."]})
    return {"deleted": doc_id}


# ------------------------------------------------------------------ chat con la IA
class ConvIn(BaseModel):
    title: str | None = Field(None, max_length=120)


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=MAX_USER_CHARS)


@router.get("/chat")
async def conversations(req: Request):
    return req.app.state.coordinator.list()


@router.post("/chat")
async def conversation_new(req: Request, body: ConvIn | None = None):
    return req.app.state.coordinator.create(body.title if body else None)


@router.get("/chat/{cid}")
async def conversation(req: Request, cid: int):
    return await call(req.app.state.coordinator.get, cid)


@router.patch("/chat/{cid}")
async def conversation_rename(req: Request, cid: int, body: ConvIn):
    return await call(req.app.state.coordinator.rename, cid, body.title or "")


@router.delete("/chat/{cid}")
async def conversation_delete(req: Request, cid: int):
    req.app.state.coordinator.remove(cid)
    return {"deleted": cid}


@router.post("/chat/{cid}/messages")
async def chat_send(req: Request, cid: int, body: ChatIn):
    """Respuesta en streaming (Server-Sent Events)."""
    co = req.app.state.coordinator
    await call(co.get, cid)
    if not H(req).llm.configured:
        raise HTTPException(503, {"errors": ["La IA no está conectada. Añade tu API Key en Settings."]})
    locks: dict = req.app.state.chat_conv_locks
    lock = locks.setdefault(cid, asyncio.Lock())
    if lock.locked():
        raise HTTPException(429, {"errors": ["Espera a que termine la respuesta anterior."]})

    async def gen():
        async with lock:
            async for ev in co.send(cid, body.message):
                yield f"data: {json.dumps(ev, ensure_ascii=False)}\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"})


# ------------------------------------------------------------------ ajustes: IA privada y demo
class AIIn(BaseModel):
    api_key: str | None = Field(None, min_length=20, max_length=400)
    model: str | None = None


@router.get("/settings/ai")
async def ai_status(req: Request):
    return H(req).llm.status()


@router.put("/settings/ai")
async def ai_save(req: Request, body: AIIn):
    llm = H(req).llm
    if body.model is not None and body.model not in MODELS:
        raise HTTPException(422, {"errors": ["Modelo no disponible."]})
    if body.api_key is not None and (any(c.isspace() for c in body.api_key.strip()) or not body.api_key.strip().isascii()):
        raise HTTPException(422, {"errors": ["La API Key tiene un formato no válido."]})
    llm.save(body.api_key, body.model)
    out = llm.status()
    if body.api_key is not None:
        out["test"] = await llm.test()
    H(req).log(None, "settings", "Ajustes de IA actualizados" + (" (nueva API Key)" if body.api_key else ""))
    H(req).emit("settings")
    return out


@router.delete("/settings/ai")
async def ai_forget(req: Request):
    llm = H(req).llm
    llm.forget()
    H(req).log(None, "settings", "API Key eliminada")
    H(req).emit("settings")
    return llm.status()


@router.post("/settings/ai/test")
async def ai_test(req: Request):
    llm = H(req).llm
    if not llm.configured:
        return {"ok": False, "error": "No hay API Key configurada."}
    return await llm.test()


class DemoIn(BaseModel):
    enabled: bool


@router.put("/settings/demo")
async def demo(req: Request, body: DemoIn):
    hq = H(req)
    hq.store.set("hq.demo", "on" if body.enabled else "off")
    cleared = None if body.enabled else hq.clear_demo()
    hq.emit("settings")
    return {"demo": body.enabled, "cleared": cleared}
