import "server-only";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { config } from "./config";
import { getDb } from "./db";
import { randomToken, sha256 } from "./crypto";
import { abortAllForUser } from "./generations";

export const SESSION_COOKIE = config.isProd && config.appUrl.startsWith("https://") ? "__Host-umbra_sid" : "umbra_sid";
const secureCookies = config.appUrl.startsWith("https://");

export type SessionUser = {
  id: string;
  method: string;
  createdAt: number;
  sessionExpiresAt: number;
  /** Short, non-identifying label for the UI: method + 4 chars of the opaque id. */
  label: string;
};

export type AuthMethod = "google" | "email" | "passphrase" | "evm" | "solana";

export function findOrCreateUser(method: AuthMethod, subjectHashValue: string, verifier?: string) {
  const db = getDb();
  const now = Date.now();
  const row = db.prepare("SELECT id, verifier FROM users WHERE subject_hash = ?").get(subjectHashValue) as
    | { id: string; verifier: string | null }
    | undefined;
  if (row) {
    db.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(now, row.id);
    return { id: row.id, created: false, verifier: row.verifier };
  }
  if (!config.allowRegistration) return null;
  const id = randomUUID();
  db.prepare(
    "INSERT INTO users (id, method, subject_hash, verifier, created_at, last_login_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(id, method, subjectHashValue, verifier ?? null, now, now);
  return { id, created: true, verifier: verifier ?? null };
}

export async function createSession(userId: string) {
  const token = randomToken(32);
  const now = Date.now();
  const expires = now + config.sessionTtlHours * 3600 * 1000;
  getDb()
    .prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .run(sha256(token), userId, now, expires);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: secureCookies,
    sameSite: "lax",
    path: "/",
    expires: new Date(expires),
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 200) return null;
  const row = getDb()
    .prepare(
      `SELECT u.id, u.method, u.created_at, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(sha256(token), Date.now()) as
    | { id: string; method: string; created_at: number; expires_at: number }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    method: row.method,
    createdAt: row.created_at,
    sessionExpiresAt: row.expires_at,
    label: `${methodLabel(row.method)} · ${row.id.slice(0, 4)}`,
  };
}

export function methodLabel(m: string) {
  return (
    { google: "Google", email: "Email", passphrase: "Frase", evm: "Wallet EVM", solana: "Wallet Solana" } as Record<
      string,
      string
    >
  )[m] || m;
}

/** Ends this session: deletes its row, stops its generations and removes the cookie. */
export async function destroyCurrentSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = getDb();
    const row = db.prepare("SELECT user_id FROM sessions WHERE token_hash = ?").get(sha256(token)) as
      | { user_id: string }
      | undefined;
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
    if (row) abortAllForUser(row.user_id);
  }
  jar.delete(SESSION_COOKIE);
}

export function destroyAllSessionsForUser(userId: string) {
  getDb().prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  abortAllForUser(userId);
}

export function deleteUser(userId: string) {
  abortAllForUser(userId);
  getDb().prepare("DELETE FROM users WHERE id = ?").run(userId); // sessions cascade
}
