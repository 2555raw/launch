import asyncio
import time

import httpx
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.news.feeds import NewsService, Source, parse_feed

SRC = Source("x", "Medio X", "es", "https://x.test/feed", "x.test")


def rss(items: str) -> str:
    return f"""<?xml version="1.0"?><rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
    <channel><title>X</title>{items}</channel></rss>"""


def item(title, link="https://x.test/a", date="Mon, 14 Dec 2026 20:00:00 +0000", desc=""):
    return f"<item><title>{title}</title><link>{link}</link><pubDate>{date}</pubDate><description><![CDATA[{desc}]]></description></item>"


NOW = 1797300000.0  # 14 dic 2026, ~23:20 UTC


def test_parse_basic_and_tags():
    xml = rss(item("Bitcoin sube tras la decisión de la Fed",
                   desc="<p>El ETF de <b>Ethereum</b> también.</p> La nota Bitcoin sube se publicó primero en X ."))
    [it] = parse_feed(SRC, xml, now=NOW)
    assert it["title"] == "Bitcoin sube tras la decisión de la Fed"
    assert it["summary"] == "El ETF de Ethereum también."          # sin HTML ni pie del medio
    assert set(it["coins"]) == {"BTC", "ETH"} and {"ETF", "Macro"} <= set(it["topics"])
    assert it["source_name"] == "Medio X" and it["lang"] == "es"


def test_parse_drops_unsafe_or_undated():
    xml = rss(item("Sin fecha", date="") + item("Enlace raro", link="javascript:alert(1)")
              + item("Del futuro", date="Mon, 14 Dec 2099 20:00:00 +0000") + item("Válida", link="https://x.test/ok"))
    assert [i["title"] for i in parse_feed(SRC, xml, now=NOW)] == ["Válida"]


def test_service_marks_failed_sources_and_keeps_old_copy():
    calls = {"n": 0}

    def handler(req: httpx.Request):
        calls["n"] += 1
        if req.url.host == "down.test":
            return httpx.Response(429)
        if calls["n"] > 2:  # la segunda ronda: el medio bueno también cae
            return httpx.Response(500)
        return httpx.Response(200, text=rss(item("Solana rompe máximos", date=time.strftime(
            "%a, %d %b %Y %H:%M:%S +0000", time.gmtime()))))

    ok, down = SRC, Source("d", "Caído", "en", "https://down.test/feed", "down.test")
    svc = NewsService(httpx.AsyncClient(transport=httpx.MockTransport(handler)), sources=[ok, down])

    async def go():
        d1 = await svc.latest()
        await svc.refresh(force=True)
        d2 = await svc.latest()
        await svc.close()
        return d1, d2

    d1, d2 = asyncio.run(go())
    s1 = {s["id"]: s for s in d1["sources"]}
    assert s1["x"]["ok"] and not s1["d"]["ok"] and "429" in s1["d"]["error"]
    assert d1["available"] and d1["items"][0]["coins"] == ["SOL"] and not d1["items"][0]["stale"]
    # el medio cayó: se sigue viendo la última copia, marcada como antigua
    assert not {s["id"]: s for s in d2["sources"]}["x"]["ok"]
    assert d2["items"] and d2["items"][0]["stale"]


def test_service_unavailable_when_nothing_answers():
    svc = NewsService(httpx.AsyncClient(transport=httpx.MockTransport(lambda r: httpx.Response(503))), sources=[SRC])
    d = asyncio.run(svc.latest())
    assert d["available"] is False and d["items"] == []


def test_seed_assigns_roles_without_overwriting_edits():
    import app.hq.models  # noqa: F401
    from app.db.models import Base
    from app.hq.models import HQAgent
    from app.hq.seed import GENERIC_INSTRUCTIONS, seed_agents

    eng = create_engine("sqlite://")
    Base.metadata.create_all(eng)
    sm = sessionmaker(eng, expire_on_commit=False)
    with sm() as s:  # como estaba antes: dos agentes «Por asignar», uno ya editado por el usuario
        s.add(HQAgent(id="iris", name="IRIS", desk=8, color="#fff", look={}, specialty="Por asignar", function="",
                      instructions=GENERIC_INSTRUCTIONS, tools=[]))
        s.add(HQAgent(id="zed", name="ZED", desk=9, color="#fff", look={}, specialty="Por asignar",
                      function="Lo que yo diga", instructions=GENERIC_INSTRUCTIONS, tools=[]))
        s.commit()
    seed_agents(sm)
    with sm() as s:
        iris, zed = s.get(HQAgent, "iris"), s.get(HQAgent, "zed")
        assert iris.specialty == "Noticias y sentimiento" and "news" in iris.tools and "get_crypto_news" in iris.instructions
        assert zed.specialty == "Por asignar" and zed.function == "Lo que yo diga"
        assert s.get(HQAgent, "orion").specialty.startswith("Analista técnico")  # creado nuevo con su rol


def test_new_tool_groups():
    from app.hq.tools import GROUPS, REGISTRY, tools_for
    assert {"analysis", "news"} <= set(GROUPS)
    names = {t.name for t in tools_for(["news"])}
    assert {"get_crypto_news", "get_fear_greed"} <= names and "place_paper_order" not in names
    assert not any(REGISTRY[n].approval for n in ("get_coin_technicals", "get_btc_derivatives", "get_trade_history",
                                                  "get_macro_calendar", "get_crypto_news", "get_fear_greed"))
