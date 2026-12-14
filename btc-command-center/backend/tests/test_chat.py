"""Chat de agentes: sin llamadas reales a la API (cliente falso)."""
import asyncio
import json
from types import SimpleNamespace

import pytest

from app.agents.chat import AgentChat, build_context, compact_signal, system_prompt


SIG = {"action": "ESPERAR", "summary": "sin setup", "checks": [
    {"stage": "tendencia", "name": "sesgo 4h", "ok": True, "detail": "bajista"},
    {"stage": "gatillo", "name": "momento 5m", "ok": False, "detail": "RSI 48"}], "levels_to_watch": []}


def test_context_only_has_the_agent_scope_and_marks_missing_data():
    ctx = build_context("atlas", None, SIG, None, {"stats": {"trades": 0}}, None)
    d = json.loads(ctx.split("\n", 1)[1])
    assert "mercado" not in d and "senal_motor_v1" not in d      # ATLAS no ve el mercado
    assert d["cuenta_paper"] == "no disponible"                   # falta -> se dice, no se rellena
    assert d["historial"] == {"stats": {"trades": 0}}
    ctx = build_context("bark", None, SIG, None, None, None)
    d = json.loads(ctx.split("\n", 1)[1])
    assert d["mercado"] == "no disponible"
    assert d["senal_motor_v1"]["comprobaciones_fallidas"] == ["gatillo: momento 5m (RSI 48)"]


def test_failed_checks_only():
    assert compact_signal(SIG)["comprobaciones_fallidas"] == ["gatillo: momento 5m (RSI 48)"]


def test_system_prompt_forbids_orders_and_invented_data():
    p = system_prompt("bark")
    assert "No puedes ejecutar" in p and "Nunca inventes" in p and "BARK" in p


class FakeMessages:
    def __init__(self, stop="end_turn", text="Hola"):
        self.calls, self.stop, self.text = [], stop, text

    async def create(self, **kw):
        self.calls.append(kw)
        return SimpleNamespace(stop_reason=self.stop, model=kw["model"],
                               content=[SimpleNamespace(type="text", text=self.text)],
                               usage=SimpleNamespace(input_tokens=10, output_tokens=3))


def fake_chat(**kw):
    c = AgentChat(None, "claude-opus-5-5")
    c.client = SimpleNamespace(beta=SimpleNamespace(messages=FakeMessages(**kw)))
    return c


def test_reply_sends_data_as_system_after_question_and_no_tools():
    c = fake_chat()
    r = asyncio.run(c.reply("bark", [{"role": "user", "content": "a"}, {"role": "assistant", "content": "b"}], "¿entro?", "DATOS: {}"))
    kw = c.client.beta.messages.calls[0]
    assert r.text == "Hola"
    assert "tools" not in kw                                   # el modelo no puede operar
    assert [m["role"] for m in kw["messages"]] == ["user", "assistant", "user", "system"]
    assert kw["messages"][-1]["content"] == "DATOS: {}"


def test_refusal_is_handled():
    c = fake_chat(stop="refusal", text="")
    assert "Prefiero no responder" in asyncio.run(c.reply("max", [], "x", "DATOS")).text


def test_not_configured_raises():
    with pytest.raises(RuntimeError):
        asyncio.run(AgentChat(None, "m").reply("bark", [], "x", "DATOS"))


@pytest.fixture()
def api(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient
    import app.main as m
    from app.config import settings
    old = settings.database_url, settings.run_monitor
    object.__setattr__(settings, "database_url", f"sqlite:///{tmp_path}/t.db")
    object.__setattr__(settings, "run_monitor", False)

    from cryptography.fernet import Fernet
    monkeypatch.setenv("HQ_SECRET_KEY", Fernet.generate_key().decode())
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)

    async def ctx(agent):
        return "DATOS: {}"
    monkeypatch.setattr(m, "_gather_context", ctx)
    with TestClient(m.app) as c:
        yield c, m
    object.__setattr__(settings, "database_url", old[0])
    object.__setattr__(settings, "run_monitor", old[1])


def test_chat_endpoint_unconfigured_then_configured(api):
    c, m = api
    m.app.state.chat = AgentChat(None, "m")
    r = c.post("/api/agents/bark/chat", json={"message": "hola"})
    assert r.status_code == 503 and "API Key" in r.json()["detail"]["errors"][0]
    assert c.post("/api/agents/nadie/chat", json={"message": "hola"}).status_code == 404
    assert c.post("/api/agents/bark/chat", json={"message": "x" * 3000}).status_code == 422

    m.app.state.chat = fake_chat(text="Esperamos.")
    fake = m.app.state.chat.client   # la clave sale de la IA compartida del HQ
    m.app.state.llm = SimpleNamespace(configured=True, model="claude-opus-5-5", client=lambda: fake)
    r = c.post("/api/agents/bark/chat", json={"message": "¿entramos?"})
    assert r.status_code == 200 and r.json()["reply"]["content"] == "Esperamos."
    h = c.get("/api/agents/bark/chat").json()
    assert [x["role"] for x in h["messages"]] == ["user", "assistant"] and h["configured"]
    assert c.get("/api/agents/quant/chat").json()["messages"] == []      # cada agente su historial
    assert c.delete("/api/agents/bark/chat").json()["deleted"] == 2
