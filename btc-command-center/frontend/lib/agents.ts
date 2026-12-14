import type { AgentLook } from "@/components/office/sprites";

export type AgentId = "bark" | "max" | "nova" | "quant" | "atlas";
export type AgentState = "trabajando" | "analizando" | "descansando" | "alerta";

export type AgentDef = {
  id: AgentId;
  name: string;
  role: string;
  personality: string;
  does: { text: string; live: boolean; phase?: string }[];
  look: AgentLook;
  seat: { x: number; deskTop: number; deskW: number };
};

export const AGENTS: AgentDef[] = [
  {
    id: "bark", name: "BARK", role: "BTC Trader",
    personality: "Prudente y directo. Prefiere decirte veinte veces que esperes antes que inventarse una señal.",
    does: [
      { text: "Analiza BTC en 8 temporalidades con el motor de señales v1", live: true },
      { text: "Da LONG / SHORT / ESPERAR con entrada, SL, TP1–TP3, R:R y apalancamiento máximo", live: true },
      { text: "Conversación libre en el chat", live: false, phase: "fase 3 (falta ANTHROPIC_API_KEY)" },
      { text: "Supervisión de operaciones y «¿cerramos?»", live: false, phase: "fase 7" },
    ],
    look: { kind: "dog", skin: "#f7dcb0", hair: "#e3a04f", hl: "#f7dcb0", shirt: "#2b2f6e", pants: "#1c1f45" },
    seat: { x: 160, deskTop: 72, deskW: 64 },
  },
  {
    id: "max", name: "MAX", role: "CEO",
    personality: "Tranquilo y ordenado. Quiere saber qué funciona y qué no antes de tomar decisiones.",
    does: [
      { text: "Vigila el estado de cada servicio (datos, exchanges, LLM, notificaciones)", live: true },
      { text: "Resúmenes diarios y coordinación de agentes", live: false, phase: "fase 8" },
    ],
    look: { kind: "human", skin: "#f0c9a8", hair: "#2a2238", hl: "#4a3d63", shirt: "#3a3f7a", pants: "#20234a",
      style: "slick", acc: ["tie"] },
    seat: { x: 84, deskTop: 158, deskW: 44 },
  },
  {
    id: "nova", name: "NOVA", role: "Market Research",
    personality: "Curiosa y rápida. Siempre mirando qué puede mover el mercado fuera del gráfico.",
    does: [
      { text: "Fear & Greed Index", live: true },
      { text: "Noticias, calendario macro y decisiones de la FED", live: false, phase: "fase 8 (requiere API de noticias)" },
    ],
    look: { kind: "human", skin: "#c88a62", hair: "#ff6fb0", hl: "#ffb3d6", shirt: "#3d2a5e", pants: "#22183a",
      style: "long", acc: ["headset"] },
    seat: { x: 48, deskTop: 72, deskW: 44 },
  },
  {
    id: "quant", name: "QUANT", role: "Risk Manager",
    personality: "Serio y escéptico. Su palabra favorita es «no».",
    does: [
      { text: "Aplica los límites del Order Gateway: riesgo por operación, pérdida diaria, exposición, apalancamiento", live: true },
      { text: "Vigila equity, margen y pérdida del día", live: true },
    ],
    look: { kind: "human", skin: "#8a5a3e", hair: "#1b1626", hl: "#3a3048", shirt: "#1f4d4a", pants: "#14302e",
      style: "short", acc: ["glasses", "beard"] },
    seat: { x: 272, deskTop: 72, deskW: 44 },
  },
  {
    id: "atlas", name: "ATLAS", role: "Data Analyst",
    personality: "Meticuloso. Solo cree en lo que puede medir.",
    does: [
      { text: "Estadísticas del historial: operaciones, win rate, PnL neto", live: true },
      { text: "Precisión de las señales de BARK, informes y backtesting", live: false, phase: "fase 9" },
    ],
    look: { kind: "human", skin: "#f3d3be", hair: "#8fd3ff", hl: "#d4efff", shirt: "#4a2d55", pants: "#2a1a33",
      style: "spiky", acc: ["visor", "earring"] },
    seat: { x: 236, deskTop: 158, deskW: 44 },
  },
];

export const STATE_COLOR: Record<AgentState, string> = {
  trabajando: "#5ef2c6", analizando: "#6cb6ff", descansando: "#8a90ad", alerta: "#ff5fa2",
};
