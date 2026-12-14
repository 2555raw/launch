"""Modelos del AI Headquarters: agentes, tareas, mensajes entre agentes, aprobaciones,
actividad, conocimiento, conversaciones del chat y ajustes. Comparten la base de datos del resto del backend."""
from __future__ import annotations

from sqlalchemy import JSON, Boolean, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.models import Base, now

# Estados visibles de un agente (los pidió así el usuario)
WORKING, THINKING, IDLE, WAITING, COMPLETED = "Working", "Thinking", "Idle", "Waiting for Approval", "Completed"
AGENT_STATES = (WORKING, THINKING, IDLE, WAITING, COMPLETED)

# Estados de una tarea
T_PENDING, T_RUNNING, T_WAITING, T_DONE, T_FAILED, T_CANCELLED = (
    "pending", "running", "waiting_approval", "completed", "failed", "cancelled")


class HQAgent(Base):
    """Perfil flexible: nombre, especialidad, instrucciones y herramientas se editan sin tocar código."""
    __tablename__ = "hq_agents"
    id: Mapped[str] = mapped_column(String(24), primary_key=True)
    name: Mapped[str] = mapped_column(String(40))
    specialty: Mapped[str] = mapped_column(String(80), default="Por asignar")
    function: Mapped[str] = mapped_column(Text, default="")
    instructions: Mapped[str] = mapped_column(Text, default="")
    personality: Mapped[str] = mapped_column(Text, default="")
    look: Mapped[dict] = mapped_column(JSON, default=dict)          # identidad visual (sprite)
    color: Mapped[str] = mapped_column(String(9), default="#5ef2c6")
    desk: Mapped[int] = mapped_column(Integer)                       # despacho 0..9 en la oficina
    tools: Mapped[list] = mapped_column(JSON, default=list)          # herramientas permitidas ([] = las genéricas)
    memory: Mapped[list] = mapped_column(JSON, default=list)         # notas de memoria [{ts, text, source}]
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    status: Mapped[str] = mapped_column(String(24), default=IDLE)
    status_detail: Mapped[str] = mapped_column(String(200), default="")
    status_demo: Mapped[bool] = mapped_column(Boolean, default=False)  # el estado viene del modo demo
    current_task_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    updated_at: Mapped[float] = mapped_column(Float, default=now)


class HQTask(Base):
    __tablename__ = "hq_tasks"
    id: Mapped[int] = mapped_column(primary_key=True)
    agent_id: Mapped[str] = mapped_column(ForeignKey("hq_agents.id"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(20), default=T_PENDING, index=True)
    priority: Mapped[int] = mapped_column(Integer, default=2)        # 1 alta · 2 normal · 3 baja
    created_by: Mapped[str] = mapped_column(String(40), default="user")  # user | chat | agent:<id> | demo
    parent_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    result: Mapped[str | None] = mapped_column(Text, nullable=True)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    transcript: Mapped[list] = mapped_column(JSON, default=list)     # mensajes del bucle con el modelo
    pending_results: Mapped[list] = mapped_column(JSON, default=list)  # tool_results ya listos mientras se espera aprobación
    steps: Mapped[int] = mapped_column(Integer, default=0)
    demo: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[float] = mapped_column(Float, default=now)
    started_at: Mapped[float | None] = mapped_column(Float, nullable=True)
    finished_at: Mapped[float | None] = mapped_column(Float, nullable=True)


class HQMessage(Base):
    """Comunicación entre agentes (y del usuario/coordinador hacia ellos)."""
    __tablename__ = "hq_messages"
    id: Mapped[int] = mapped_column(primary_key=True)
    sender: Mapped[str] = mapped_column(String(40))     # agent id | user | coordinator
    recipient: Mapped[str] = mapped_column(String(24), index=True)
    kind: Mapped[str] = mapped_column(String(16), default="message")  # message | help | instruction
    content: Mapped[str] = mapped_column(Text)
    task_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    read: Mapped[bool] = mapped_column(Boolean, default=False)
    demo: Mapped[bool] = mapped_column(Boolean, default=False)
    ts: Mapped[float] = mapped_column(Float, default=now)


class HQApproval(Base):
    """Acción que un agente quiere hacer y que necesita el visto bueno del usuario."""
    __tablename__ = "hq_approvals"
    id: Mapped[int] = mapped_column(primary_key=True)
    agent_id: Mapped[str] = mapped_column(String(24), index=True)
    task_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    tool_use_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    action: Mapped[str] = mapped_column(String(48))
    params: Mapped[dict] = mapped_column(JSON, default=dict)
    summary: Mapped[str] = mapped_column(String(300))    # qué quiere hacer
    reason: Mapped[str] = mapped_column(Text, default="")  # por qué
    risk: Mapped[str] = mapped_column(String(8), default="medium")  # low | medium | high
    status: Mapped[str] = mapped_column(String(12), default="pending", index=True)  # pending | approved | rejected | failed
    decision_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    result: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    demo: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[float] = mapped_column(Float, default=now)
    decided_at: Mapped[float | None] = mapped_column(Float, nullable=True)


class HQActivity(Base):
    __tablename__ = "hq_activity"
    id: Mapped[int] = mapped_column(primary_key=True)
    agent_id: Mapped[str | None] = mapped_column(String(24), nullable=True, index=True)
    kind: Mapped[str] = mapped_column(String(32))
    message: Mapped[str] = mapped_column(Text)
    data: Mapped[dict] = mapped_column(JSON, default=dict)
    demo: Mapped[bool] = mapped_column(Boolean, default=False)
    ts: Mapped[float] = mapped_column(Float, default=now, index=True)


class KnowledgeDoc(Base):
    __tablename__ = "hq_knowledge"
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    content: Mapped[str] = mapped_column(Text, default="")
    tags: Mapped[list] = mapped_column(JSON, default=list)
    author: Mapped[str] = mapped_column(String(40), default="user")
    created_at: Mapped[float] = mapped_column(Float, default=now)
    updated_at: Mapped[float] = mapped_column(Float, default=now)


class Conversation(Base):
    __tablename__ = "hq_conversations"
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(120), default="Nueva conversación")
    created_at: Mapped[float] = mapped_column(Float, default=now)
    updated_at: Mapped[float] = mapped_column(Float, default=now)


class ConversationTurn(Base):
    """Un mensaje del chat. `content` guarda los bloques exactos de la API para reenviarlos sin cambios."""
    __tablename__ = "hq_conversation_turns"
    id: Mapped[int] = mapped_column(primary_key=True)
    conversation_id: Mapped[int] = mapped_column(ForeignKey("hq_conversations.id"), index=True)
    role: Mapped[str] = mapped_column(String(12))      # user | assistant
    content: Mapped[list] = mapped_column(JSON)        # bloques de la API
    text: Mapped[str] = mapped_column(Text, default="")  # texto visible
    tools: Mapped[list] = mapped_column(JSON, default=list)  # herramientas usadas en esta respuesta (para mostrarlas)
    ts: Mapped[float] = mapped_column(Float, default=now)


class HQSetting(Base):
    __tablename__ = "hq_settings"
    key: Mapped[str] = mapped_column(String(48), primary_key=True)
    value: Mapped[str] = mapped_column(Text)
    secret: Mapped[bool] = mapped_column(Boolean, default=False)   # valor cifrado
    updated_at: Mapped[float] = mapped_column(Float, default=now)
