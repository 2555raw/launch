import { json } from "@/lib/http";
import { route } from "@/lib/route";
import { config } from "@/lib/config";
import { applyPaymentStatus, fetchPayment, getOrder, validIpnSignature } from "@/lib/billing";

export const dynamic = "force-dynamic";

/**
 * Payment updates from NOWPayments. The signature is checked first; then the
 * payment is read back from NOWPayments itself, and its order, price and
 * status must match before a plan is given.
 */
export const POST = route(
  "/api/billing/ipn",
  async (req) => {
    if (!config.billing.enabled) return json({ error: "Not configured" }, 503);
    const raw = await req.text();
    if (raw.length > 20_000) return json({ error: "Too large" }, 413);
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(raw);
    } catch {
      return json({ error: "Invalid body" }, 400);
    }
    if (!validIpnSignature(body, req.headers.get("x-nowpayments-sig"))) return json({ error: "Bad signature" }, 401);

    const orderId = typeof body.order_id === "string" ? body.order_id : "";
    const paymentId = body.payment_id != null ? String(body.payment_id) : "";
    const order = orderId ? getOrder(orderId) : undefined;
    if (!order || !paymentId) return json({ ok: true });

    const p = await fetchPayment(paymentId).catch(() => null);
    if (!p) return json({ error: "Could not confirm the payment" }, 502);
    const price = Number(p.price_amount);
    if (p.order_id !== orderId || String(p.price_currency).toLowerCase() !== "usd" || !(price >= order.amount_usd - 0.01)) {
      return json({ ok: true });
    }
    applyPaymentStatus(orderId, String(p.payment_status || ""), paymentId);
    return json({ ok: true });
  },
  { csrf: false },
);
