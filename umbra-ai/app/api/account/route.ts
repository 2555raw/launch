import { json } from "@/lib/http";
import { route } from "@/lib/route";
import { deleteUser, destroyAllSessionsForUser, getSessionUser } from "@/lib/session";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/session";
import { clearRate } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/** POST {action:"logout-all"} ends every session of the account; DELETE removes the account. */
export const POST = route("/api/account", async (req) => {
  const user = await getSessionUser();
  if (!user) return json({ error: "No autorizado" }, 401);
  const body = (await req.json().catch(() => ({}))) as { action?: string };
  if (body.action !== "logout-all") return json({ error: "Acción no válida" }, 400);
  destroyAllSessionsForUser(user.id);
  (await cookies()).delete(SESSION_COOKIE);
  return json({ ok: true });
});

export const DELETE = route("/api/account", async () => {
  const user = await getSessionUser();
  if (!user) return json({ error: "No autorizado" }, 401);
  deleteUser(user.id);
  clearRate(`msg:${user.id}`);
  (await cookies()).delete(SESSION_COOKIE);
  const res = json({ ok: true });
  res.headers.set("Clear-Site-Data", '"cache", "cookies", "storage"');
  return res;
});
