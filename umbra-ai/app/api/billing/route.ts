import { json } from "@/lib/http";
import { route } from "@/lib/route";
import { config } from "@/lib/config";
import { getSessionUser } from "@/lib/session";
import { messagesUsed } from "@/lib/db";
import { PLANS, PLAN_DAYS, entitlement, planCreditUsd } from "@/lib/billing";

export const dynamic = "force-dynamic";

/** Plans on offer and, when signed in, the account's current plan. */
export const GET = route("/api/billing", async () => {
  const plans = Object.values(PLANS).map((p) => ({ id: p.id, name: p.name, usd: p.usd, creditUsd: planCreditUsd(p.id), days: PLAN_DAYS }));
  const user = await getSessionUser();
  const me = user
    ? { ...entitlement(user.id), freeLeft: Math.max(0, config.freeMessages - messagesUsed(user.id)) }
    : null;
  return json({ enabled: config.billing.enabled, freeMessages: config.freeMessages, plans, me });
});
