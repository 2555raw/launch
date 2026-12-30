import { json } from "@/lib/http";
import { route } from "@/lib/route";
import { config } from "@/lib/config";
import { getSessionUser } from "@/lib/session";
import { rateLimit } from "@/lib/ratelimit";
import { createInvoice, isPlanId, newOrder } from "@/lib/billing";

export const dynamic = "force-dynamic";

/** POST {plan} creates a NOWPayments invoice and returns its payment page. */
export const POST = route("/api/billing/checkout", async (req) => {
  if (!config.billing.enabled) return json({ error: "Payments are not available yet." }, 503);
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in to get a plan." }, 401);
  const rl = rateLimit(`pay:${user.id}`, 5, 10 * 60_000);
  if (!rl.ok) return json({ error: "Too many attempts. Try again in a few minutes." }, 429);
  const body = (await req.json().catch(() => ({}))) as { plan?: unknown };
  if (!isPlanId(body.plan)) return json({ error: "Unknown plan" }, 400);
  const orderId = newOrder(user.id, body.plan);
  const url = await createInvoice(orderId, body.plan).catch(() => null);
  if (!url) return json({ error: "The payment page could not be created. Try again later." }, 502);
  return json({ url });
});
