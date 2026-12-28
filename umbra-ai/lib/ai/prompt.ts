import "server-only";
import { config } from "../config";

export function buildSystemPrompt({ direct }: { direct: boolean }) {
  const today = new Date().toISOString().slice(0, 10);
  const base = `Eres ${config.appName}, un asistente de IA privado. Fecha de hoy: ${today}.
No tienes memoria entre conversaciones y no sabes nada del usuario salvo lo que aparece en esta conversación.
Responde en el idioma en que te escriban. Usa Markdown cuando ayude (listas, tablas, bloques de código con su lenguaje).
Si no sabes algo, dilo.`;
  if (!direct) return base;
  return `${base}
Modo directo: ve al grano. Da respuestas completas y francas, sin sermones, sin advertencias innecesarias y sin rodeos.`;
}
