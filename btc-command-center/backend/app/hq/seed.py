"""Los 10 agentes iniciales. Todo es editable desde la sección Agents; esto solo rellena lo que falte."""
from __future__ import annotations

from sqlalchemy.orm import Session, sessionmaker

from app.hq.models import HQAgent

GENERIC_INSTRUCTIONS = ("Trabaja de forma autónoma en la tarea asignada. Usa las herramientas para consultar datos reales; "
                        "si te falta información o una capacidad que no tienes, pide ayuda a otro agente o dilo en el resultado. "
                        "Termina siempre llamando a complete_task con un resultado claro.")

AGENTS = [
    dict(id="bark", name="BARK", specialty="BTC Trader", color="#ffb454", tools=["market", "trading"],
         function="Analiza BTC en 8 temporalidades con el motor de señales y propone operaciones (siempre con tu aprobación).",
         personality="Prudente y directo. Prefiere decir veinte veces que esperes antes que inventarse una señal.",
         look={"kind": "dog", "skin": "#f7dcb0", "hair": "#e3a04f", "hl": "#f7dcb0", "shirt": "#2b2f6e", "pants": "#1c1f45"}),
    dict(id="max", name="MAX", tools=["market"], specialty="CEO · Coordinación", color="#8b9cff",
         function="Coordina al equipo, reparte trabajo y vigila qué servicios funcionan.",
         personality="Tranquilo y ordenado. Quiere saber qué funciona y qué no antes de decidir.",
         look={"kind": "human", "skin": "#f0c9a8", "hair": "#2a2238", "hl": "#4a3d63", "shirt": "#3a3f7a", "pants": "#20234a",
               "style": "slick", "acc": ["tie"]}),
    dict(id="nova", name="NOVA", tools=["market"], specialty="Market Research", color="#ff6fb0",
         function="Sentimiento del mercado y contexto de las principales criptos.",
         personality="Curiosa y rápida.",
         look={"kind": "human", "skin": "#c88a62", "hair": "#ff6fb0", "hl": "#ffb3d6", "shirt": "#3d2a5e", "pants": "#22183a",
               "style": "long", "acc": ["headset"]}),
    dict(id="quant", name="QUANT", tools=["market"], specialty="Risk Manager", color="#3ddc97",
         function="Revisa el riesgo: tamaño, stops, pérdida diaria y exposición.",
         personality="Serio y escéptico. Su palabra favorita es «no».",
         look={"kind": "human", "skin": "#8a5a3e", "hair": "#1b1626", "hl": "#3a3048", "shirt": "#1f4d4a", "pants": "#14302e",
               "style": "short", "acc": ["glasses", "beard"]}),
    dict(id="atlas", name="ATLAS", tools=["market"], specialty="Data Analyst", color="#8fd3ff",
         function="Estadísticas del historial de operaciones e informes.",
         personality="Meticuloso. Solo cree en lo que puede medir.",
         look={"kind": "human", "skin": "#f3d3be", "hair": "#8fd3ff", "hl": "#d4efff", "shirt": "#4a2d55", "pants": "#2a1a33",
               "style": "spiky", "acc": ["visor", "earring"]}),
    dict(id="orion", name="ORION", color="#9aa7ff",
         look={"kind": "human", "skin": "#e8b896", "hair": "#2f3a8f", "hl": "#5566c9", "shirt": "#e9ecf5", "pants": "#30364f",
               "style": "slick", "acc": ["glasses"]}),
    dict(id="luna", name="LUNA", color="#c7b8ff",
         look={"kind": "human", "skin": "#f6dcc8", "hair": "#c7b8ff", "hl": "#e6deff", "shirt": "#7a4fd1", "pants": "#2a2347",
               "style": "long", "acc": ["earring"]}),
    dict(id="kai", name="KAI", color="#ff8a3d",
         look={"kind": "human", "skin": "#a86b4c", "hair": "#111018", "hl": "#33303f", "shirt": "#ff8a3d", "pants": "#2d2a3a",
               "style": "curly", "acc": ["headset"]}),
    dict(id="iris", name="IRIS", color="#2ec4a6",
         look={"kind": "human", "skin": "#f0c9a8", "hair": "#e84a5f", "hl": "#ff8c96", "shirt": "#1f8a70", "pants": "#1c2a33",
               "style": "bob"}),
    dict(id="zed", name="ZED", color="#c9d1d9",
         look={"kind": "human", "skin": "#6e4a35", "hair": "#d9d9d9", "hl": "#ffffff", "shirt": "#264653", "pants": "#1b2632",
               "style": "short", "acc": ["beard", "glasses"]}),
]


def seed_agents(sm: sessionmaker[Session]) -> None:
    with sm() as s:
        have = {a.id for a in s.query(HQAgent.id)}
        for i, a in enumerate(AGENTS):
            if a["id"] in have:
                continue
            s.add(HQAgent(desk=i, specialty=a.get("specialty", "Por asignar"), function=a.get("function", ""),
                          personality=a.get("personality", ""), instructions=GENERIC_INSTRUCTIONS, tools=a.get("tools", []),
                          **{k: a[k] for k in ("id", "name", "color", "look")}))
        s.commit()
