import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { config } from "./config";
import { getDb } from "./db";

/**
 * Paid plans. You pay once for 30 days; nothing renews. A plan gives:
 * - unlimited messages with the private model on this server;
 * - credit for external models, spent at the provider's real cost.
 * Payments go through NOWPayments, which accepts any crypto. This file only
 * keeps an order record per payment: plan, price, status and dates.
 */
export const PLANS = {
  pro: { id: "pro", name: "Pro", usd: 20 },
  proplus: { id: "proplus", name: "Pro+", usd: 50 },
  max: { id: "max", name: "Max", usd: 100 },
} as const;
export type PlanId = keyof typeof PLANS;
const RANK: Record<PlanId, number> = { pro: 1, proplus: 2, max: 3 };
export const PLAN_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

export const planCreditUsd = (p: PlanId) => Math.round(PLANS[p].usd * config.billing.creditShare * 100) / 100;

export function isPlanId(v: unknown): v is PlanId {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(PLANS, v);
}

export type Entitlement = { plan: PlanId | null; until: number; creditUsd: number; active: boolean };

export function entitlement(userId: string): Entitlement {
  const r = getDb().prepare("SELECT plan, plan_until AS until, credit_micro AS c FROM users WHERE id = ?").get(userId) as
    | { plan: string | null; until: number; c: number }
    | undefined;
  const active = Boolean(r && isPlanId(r.plan) && r.until > Date.now());
  return {
    plan: active && isPlanId(r!.plan) ? r!.plan : null,
    until: active ? r!.until : 0,
    creditUsd: active ? Math.max(0, r!.c) / 1e6 : 0,
    active,
  };
}

/** Spends credit after an external answer. It can go a little below zero on the last answer. */
export function spendCredit(userId: string, usd: number) {
  if (!(usd > 0)) return;
  getDb().prepare("UPDATE users SET credit_micro = credit_micro - ? WHERE id = ?").run(Math.ceil(usd * 1e6), userId);
}

export function newOrder(userId: string, plan: PlanId) {
  const id = "fg_" + randomBytes(12).toString("base64url");
  const now = Date.now();
  getDb()
    .prepare("INSERT INTO payments (order_id, user_id, plan, amount_usd, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'created', ?, ?)")
    .run(id, userId, plan, PLANS[plan].usd, now, now);
  return id;
}

type Order = { order_id: string; user_id: string; plan: string; amount_usd: number; status: string; credited: number };
export function getOrder(orderId: string) {
  return getDb().prepare("SELECT order_id, user_id, plan, amount_usd, status, credited FROM payments WHERE order_id = ?").get(orderId) as Order | undefined;
}

/** Statuses after which the funds are confirmed on the blockchain. */
const PAID = new Set(["confirmed", "sending", "finished"]);

/**
 * Records a payment status and, the first time a payment is confirmed,
 * starts or extends the plan. Safe to call more than once for the same order.
 */
export function applyPaymentStatus(orderId: string, status: string, paymentId: string) {
  const d = getDb();
  const o = getOrder(orderId);
  if (!o || !isPlanId(o.plan)) return { ok: false as const };
  const now = Date.now();
  d.prepare("UPDATE payments SET status = ?, payment_id = ?, updated_at = ? WHERE order_id = ?").run(status.slice(0, 32), paymentId.slice(0, 64), now, orderId);
  if (!PAID.has(status)) return { ok: true as const, credited: false };
  // Mark as credited and grant in one transaction, so the plan is given once.
  d.exec("BEGIN IMMEDIATE");
  try {
    const r = d.prepare("UPDATE payments SET credited = 1 WHERE order_id = ? AND credited = 0").run(orderId);
    if (Number(r.changes) === 1) {
      const u = d.prepare("SELECT plan, plan_until AS until, credit_micro AS c FROM users WHERE id = ?").get(o.user_id) as
        | { plan: string | null; until: number; c: number }
        | undefined;
      if (u) {
        const active = isPlanId(u.plan) && u.until > now;
        const plan = active && RANK[u.plan as PlanId] > RANK[o.plan] ? (u.plan as PlanId) : o.plan;
        const until = (active ? u.until : now) + PLAN_DAYS * DAY;
        const credit = (active ? Math.max(0, u.c) : 0) + Math.round(planCreditUsd(o.plan) * 1e6);
        d.prepare("UPDATE users SET plan = ?, plan_until = ?, credit_micro = ? WHERE id = ?").run(plan, until, credit, o.user_id);
      }
    }
    d.exec("COMMIT");
    return { ok: true as const, credited: Number(r.changes) === 1 };
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}

// ---- NOWPayments ----

async function np(path: string, init: RequestInit = {}) {
  const r = await fetch(`${config.billing.baseUrl}${path}`, {
    ...init,
    headers: { "x-api-key": config.billing.apiKey, "content-type": "application/json", ...(init.headers || {}) },
    signal: AbortSignal.timeout(15000),
  });
  const body = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: r.ok, status: r.status, body };
}

/** Creates a hosted payment page where the user picks any coin. */
export async function createInvoice(orderId: string, plan: PlanId) {
  const res = await np("/invoice", {
    method: "POST",
    body: JSON.stringify({
      price_amount: PLANS[plan].usd,
      price_currency: "usd",
      order_id: orderId,
      order_description: `Forgotn ${PLANS[plan].name}, ${PLAN_DAYS} days`,
      ipn_callback_url: `${config.appUrl}/api/billing/ipn`,
      success_url: `${config.appUrl}/chat?paid=1`,
      cancel_url: `${config.appUrl}/pricing`,
      partially_paid_url: `${config.appUrl}/pricing?partial=1`,
    }),
  });
  const url = typeof res.body.invoice_url === "string" ? res.body.invoice_url : "";
  if (!res.ok || !/^https:\/\//.test(url)) return null;
  return url;
}

/** Asks NOWPayments directly for a payment, so a callback is never trusted on its own. */
export async function fetchPayment(paymentId: string) {
  if (!/^\d{1,20}$/.test(paymentId)) return null;
  const res = await np(`/payment/${paymentId}`);
  if (!res.ok) return null;
  return res.body as { payment_status?: string; order_id?: string; price_amount?: number | string; price_currency?: string };
}

function sortDeep(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortDeep);
  if (v && typeof v === "object") {
    return Object.keys(v as object)
      .sort()
      .reduce((o, k) => ((o[k] = sortDeep((v as Record<string, unknown>)[k])), o), {} as Record<string, unknown>);
  }
  return v;
}

/** Checks the x-nowpayments-sig header: HMAC-SHA512 of the body with keys sorted, keyed with the IPN secret. */
export function validIpnSignature(body: unknown, sig: string | null) {
  if (!sig || !/^[0-9a-f]{128}$/i.test(sig) || !config.billing.ipnSecret) return false;
  const want = createHmac("sha512", config.billing.ipnSecret.trim()).update(JSON.stringify(sortDeep(body))).digest();
  const got = Buffer.from(sig, "hex");
  return got.length === want.length && timingSafeEqual(got, want);
}
