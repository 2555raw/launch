"""AI Headquarters: sin llamadas reales a la IA (modelo falso con respuestas guionizadas)."""
import asyncio
import json

import pytest
from cryptography.fernet import Fernet
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.db.models import make_sessionmaker
import app.hq.models  # noqa: F401
from app.hq.api import router
from app.hq.coordinator import Coordinator
from app.hq.llm import LLM
from app.hq.models import COMPLETED, IDLE, WAITING, HQSetting
from app.hq.runner import Runner
from app.hq.secrets import SettingsStore
from app.hq.seed import seed_agents
from app.hq.service import HQ, HQError

KEY = "sk-ant-test-0123456789abcdefXYZ9"


class B:
    """Bloque de contenido con la misma forma que los del SDK."""
    def __init__(self, **kw):
        self.__dict__.update(kw)

    def to_dict(self):
        return dict(self.__dict__)


def text(t):
    return B(type="text", text=t)


def use(name, inp, i="tu_1"):
    return B(type="tool_use", id=i, name=name, input=inp)


class Resp:
    def __init__(self, *content, stop="tool_use"):
        self.content, self.stop_reason = list(content), stop


class FakeLLM:
    def __init__(self, script=(), configured=True):
        self.script, self.calls, self._configured = list(script), [], configured
        self.model = "claude-opus-5-5"

    @property
    def configured(self):
        return self._configured

    async def create(self, **kw):
        self.calls.append(json.loads(json.dumps(kw["messages"], default=str)))
        return self.script.pop(0)


class FakeMarket:
    def __init__(self, problems=()):
        self.placed, self.problems = [], list(problems)

    async def prices(self):
        return {"disponible": False, "motivo": "test"}

    async def signal(self):
        return {"disponible": True, "action": "ESPERAR"}

    async def account(self):
        return {"disponible": False, "motivo": "test"}

    async def validate_order(self, p):
        return self.problems

    async def place_order(self, p, ctx):
        self.placed.append(p)
        return {"modo": "PAPER", "order": {"id": 1}}


ORDER = {"side": "long", "qty": 0.01, "leverage": 3, "stop_loss": 60000, "take_profits": [70000], "reason": "test"}


@pytest.fixture
def hq(tmp_path, monkeypatch):
    monkeypatch.setenv("HQ_SECRET_KEY", Fernet.generate_key().decode())
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    sm = make_sessionmaker(f"sqlite:///{tmp_path}/t.db")
    seed_agents(sm)
    return HQ(sm, SettingsStore(sm), FakeLLM(), FakeMarket())


def run(coro):
    return asyncio.run(coro)


def test_seed_creates_ten_flexible_agents(hq):
    agents = hq.list_agents(full=True)
    assert len(agents) == 10
    assert all(a["specialty"] != "Por asignar" for a in agents)
    assert not any("trading" in a["tools"] for a in agents if a["id"] != "bark")  # solo BARK propone órdenes
    seed_agents(hq.sm)  # idempotente
    assert len(hq.list_agents()) == 10
    hq.update_agent("orion", {"specialty": "Legal", "function": "Revisa contratos", "tools": ["knowledge"]})
    a = hq.get_agent("orion")
    assert (a["specialty"], a["tools"]) == ("Legal", ["knowledge"])
    with pytest.raises(HQError):
        hq.update_agent("orion", {"tools": ["root"]})


def test_sensitive_action_waits_for_approval_and_runs_only_once(hq):
    hq.llm.script = [Resp(text("Propongo entrar."), use("place_paper_order", ORDER)),
                     Resp(use("complete_task", {"result": "Orden abierta en paper"}, "tu_2"))]
    t = hq.create_task("bark", "Opera si hay señal")
    r = Runner(hq)
    run(r.run("bark", t["id"]))

    # nada ejecutado: solo una solicitud pendiente y el agente esperando
    assert hq.market.placed == []
    [ap] = hq.list_approvals("pending")
    assert ap["action"] == "place_paper_order" and ap["reason"] == "test" and ap["risk"] == "high"
    assert "reason" not in ap["params"]
    assert hq.task_detail(t["id"])["status"] == "waiting_approval"
    assert hq.get_agent("bark")["status"] == WAITING

    # el runner no la retoma mientras espera
    run(r.run("bark", t["id"]))
    assert len(hq.llm.calls) == 1

    out = run(hq.decide(ap["id"], True))
    assert out["status"] == "approved" and out["result"]["ok"]
    assert hq.market.placed == [{k: v for k, v in ORDER.items() if k != "reason"}]
    with pytest.raises(HQError) as e:   # doble clic: no se ejecuta dos veces
        run(hq.decide(ap["id"], True))
    assert e.value.status == 409
    assert len(hq.market.placed) == 1

    # la tarea vuelve a la cola con el resultado y termina
    assert hq.task_detail(t["id"])["status"] == "pending"
    run(r.run("bark", t["id"]))
    d = hq.task_detail(t["id"])
    assert d["status"] == "completed" and d["result"] == "Orden abierta en paper"
    last_user = hq.llm.calls[1][-1]
    assert last_user["role"] == "user" and last_user["content"][0]["tool_use_id"] == "tu_1"
    assert "Aprobado por el usuario" in last_user["content"][0]["content"]
    assert hq.get_agent("bark")["status"] == COMPLETED
    # el turno del asistente se reenvía tal cual
    assert hq.llm.calls[1][1]["content"][1] == {"type": "tool_use", "id": "tu_1", "name": "place_paper_order", "input": ORDER}


def test_rejection_is_reported_and_nothing_runs(hq):
    hq.llm.script = [Resp(use("place_paper_order", ORDER)), Resp(text("Entendido, no opero."), stop="end_turn")]
    t = hq.create_task("bark", "Opera")
    r = Runner(hq)
    run(r.run("bark", t["id"]))
    [ap] = hq.list_approvals("pending")
    run(hq.decide(ap["id"], False, "no me fío"))
    assert hq.market.placed == []
    run(r.run("bark", t["id"]))
    res = hq.llm.calls[1][-1]["content"][0]
    assert res["is_error"] and "RECHAZÓ" in res["content"] and "no me fío" in res["content"]
    assert hq.task_detail(t["id"])["status"] == "completed"


def test_invalid_proposal_never_reaches_the_user(hq):
    hq.market.problems = ["Precio obsoleto."]
    hq.llm.script = [Resp(use("place_paper_order", ORDER)), Resp(text("No se puede."), stop="end_turn")]
    t = hq.create_task("bark", "Opera")
    run(Runner(hq).run("bark", t["id"]))
    assert hq.list_approvals() == []
    assert "Precio obsoleto" in hq.llm.calls[1][-1]["content"][0]["content"]


def test_agent_without_trading_tools_cannot_propose_orders(hq):
    hq.llm.script = [Resp(use("place_paper_order", ORDER)), Resp(text("Vale."), stop="end_turn")]
    t = hq.create_task("luna", "Opera")
    run(Runner(hq).run("luna", t["id"]))
    assert hq.list_approvals() == []
    assert "No tienes la herramienta" in hq.llm.calls[1][-1]["content"][0]["content"]


def test_without_ai_tasks_wait_and_agents_say_so(hq):
    hq.llm._configured = False
    t = hq.create_task("nova", "Resumen del mercado")
    r = Runner(hq)
    run(r.tick())
    assert r.jobs == {}
    assert hq.task_detail(t["id"])["status"] == "pending"
    a = hq.get_agent("nova")
    assert (a["status"], a["status_detail"], a["status_demo"]) == (IDLE, "Sin IA conectada", False)


def test_help_requests_create_tasks_with_limits(hq):
    hq.llm.script = [Resp(use("request_help", {"agent_id": "atlas", "title": "Dame estadísticas", "description": "x"}),
                          use("send_message_to_agent", {"agent_id": "max", "message": "Voy con ello"}, "tu_2")),
                     Resp(use("complete_task", {"result": "ok"}, "tu_3"))]
    t = hq.create_task("bark", "Informe")
    run(Runner(hq).run("bark", t["id"]))
    [sub] = hq.list_tasks(agent_id="atlas")
    assert sub["parent_id"] == t["id"] and sub["created_by"] == "agent:bark"
    assert hq.list_messages("max")[0]["content"] == "Voy con ello"
    with pytest.raises(HQError):
        hq.create_task("bark", "yo mismo", created_by="agent:bark")
    p = t["id"]
    for _ in range(3):
        p = hq.create_task("max", "cadena", parent_id=p)["id"]
    with pytest.raises(HQError):
        hq.create_task("max", "demasiado", parent_id=p)


def test_demo_approvals_never_execute(hq):
    t = hq.create_task("kai", "Demo · algo", created_by="demo", demo=True)
    ap = hq.create_approval("kai", "place_paper_order", ORDER, "demo", "demo", "high", task_id=t["id"], demo=True)
    out = run(hq.decide(ap["id"], True))
    assert out["result"]["demo"] and hq.market.placed == []
    hq.clear_demo()
    assert hq.list_tasks(agent_id="kai") == [] and hq.list_approvals() == []


def test_api_key_is_encrypted_and_never_returned(hq):
    llm = LLM(hq.store)
    assert not llm.configured
    llm.save(KEY, "claude-sonnet-5-5")
    assert llm.configured and llm.model == "claude-sonnet-5-5"
    with hq.sm() as s:
        raw = s.get(HQSetting, "ai.api_key")
        assert raw.secret and KEY not in raw.value
    st = llm.status()
    assert KEY not in json.dumps(st) and st["masked_key"] == "••••XYZ9"
    llm.forget()
    assert not llm.configured


def test_settings_api_does_not_leak_the_key(hq):
    app = FastAPI()
    app.include_router(router)
    hq.llm = LLM(hq.store)
    app.state.hq = hq

    async def fake_test():
        return {"ok": False, "error": "sin red en tests"}
    hq.llm.test = fake_test
    c = TestClient(app)
    r = c.put("/api/hq/settings/ai", json={"api_key": KEY, "model": "claude-opus-5-5"})
    assert r.status_code == 200 and KEY not in r.text and r.json()["configured"]
    assert KEY not in c.get("/api/hq/settings/ai").text
    assert KEY not in c.get("/api/hq/state").text
    assert c.put("/api/hq/settings/ai", json={"model": "gpt-9"}).status_code == 422
    assert c.delete("/api/hq/settings/ai").json()["configured"] is False
    # aprobar dos veces por la API → 409
    ap = hq.create_approval("max", "write_knowledge_doc", {"title": "a", "content": "b"}, "doc", "r", "low")
    assert c.post(f"/api/hq/approvals/{ap['id']}/approve").status_code == 200
    assert c.post(f"/api/hq/approvals/{ap['id']}/approve").status_code == 409
    assert [d["title"] for d in c.get("/api/hq/knowledge").json()] == ["a"]


class FakeStream:
    def __init__(self, resp, deltas):
        self.resp, self.deltas = resp, deltas

    async def __aenter__(self):
        return self

    async def __aexit__(self, *a):
        return False

    def __aiter__(self):
        async def gen():
            for d in self.deltas:
                yield B(type="content_block_delta", delta=B(type="text_delta", text=d))
        return gen()

    async def get_final_message(self):
        return self.resp


def test_coordinator_streams_assigns_tasks_and_keeps_history_valid(hq):
    calls = []
    script = [FakeStream(Resp(text("Se lo paso a NOVA."), use("create_task", {"agent_id": "nova", "title": "Mira SOL"})),
                         ["Se lo paso ", "a NOVA."]),
              FakeStream(Resp(text("Hecho: tarea creada."), stop="end_turn"), ["Hecho: ", "tarea creada."])]

    def stream(**kw):
        calls.append(json.loads(json.dumps(kw["messages"], default=str)))
        return script.pop(0)
    hq.llm.stream = stream
    co = Coordinator(hq)
    conv = co.create()

    async def collect():
        return [e async for e in co.send(conv["id"], "Que alguien mire SOL")]
    evs = run(collect())
    assert "".join(e["text"] for e in evs if e["type"] == "text").startswith("Se lo paso a NOVA.")
    assert any(e["type"] == "tool" and e["name"] == "create_task" for e in evs)
    assert evs[-1]["type"] == "done"
    assert hq.list_tasks(agent_id="nova")[0]["title"] == "Mira SOL"
    # el mensaje de sistema va justo después de la pregunta
    assert [m["role"] for m in calls[0]] == ["user", "system"]
    assert [m["role"] for m in calls[1]] == ["user", "system", "assistant", "user"]
    got = co.get(conv["id"])
    assert got["title"] == "Que alguien mire SOL"
    assert [t["role"] for t in got["turns"]] == ["user", "assistant", "assistant"]
    # la siguiente pregunta reenvía el historial completo sin tocar
    script.append(FakeStream(Resp(text("Nada más."), stop="end_turn"), ["Nada más."]))
    run(collect())
    assert [m["role"] for m in calls[2]] == ["user", "system", "assistant", "user", "assistant", "user", "system"]
