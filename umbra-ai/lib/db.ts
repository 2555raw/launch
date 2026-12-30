import "server-only";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR } from "./config";

/**
 * The database holds ONLY what sign-in needs. There is no table for chats,
 * prompts, answers or files, and no code path that could write one.
 *
 *  users        id, sign-in method, HMAC of the identifier, optional scrypt
 *               verifier (passphrase accounts), created_at, last_login_at
 *  sessions     SHA-256 of the session token, user id, created/expires
 *  email_tokens SHA-256 of a one-time sign-in link, HMAC of the email, expiry
 *
 * Expired sessions and tokens are purged every 10 minutes.
 */

type SqliteModule = typeof import("node:sqlite");
// Loaded at runtime so the bundler never tries to resolve it.
const sqlite = process.getBuiltinModule("node:sqlite") as SqliteModule;

let db: import("node:sqlite").DatabaseSync | null = null;

export function getDb() {
  if (db) return db;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const file = path.join(DATA_DIR, "auth.db");
  db = new sqlite.DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      method TEXT NOT NULL,
      subject_hash TEXT NOT NULL UNIQUE,
      verifier TEXT,
      created_at INTEGER NOT NULL,
      last_login_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
    CREATE TABLE IF NOT EXISTS passkeys (
      credential_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      public_key BLOB NOT NULL,
      counter INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS email_tokens (
      token_hash TEXT PRIMARY KEY,
      subject_hash TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
  `);
  const cols = db.prepare("PRAGMA table_info(users)").all() as { name: string }[];
  if (!cols.some((c) => c.name === "messages_used")) db.exec("ALTER TABLE users ADD COLUMN messages_used INTEGER NOT NULL DEFAULT 0");
  // Paid plans: which plan, until when, and the credit left for external models (in millionths of a dollar).
  if (!cols.some((c) => c.name === "plan")) db.exec("ALTER TABLE users ADD COLUMN plan TEXT");
  if (!cols.some((c) => c.name === "plan_until")) db.exec("ALTER TABLE users ADD COLUMN plan_until INTEGER NOT NULL DEFAULT 0");
  if (!cols.some((c) => c.name === "credit_micro")) db.exec("ALTER TABLE users ADD COLUMN credit_micro INTEGER NOT NULL DEFAULT 0");
  db.exec(`
    CREATE TABLE IF NOT EXISTS payments (
      order_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      plan TEXT NOT NULL,
      amount_usd REAL NOT NULL,
      status TEXT NOT NULL,
      payment_id TEXT,
      credited INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS payments_user ON payments(user_id);
  `);
  try {
    fs.chmodSync(file, 0o600);
  } catch {}
  purgeExpired();
  const t = setInterval(purgeExpired, 10 * 60 * 1000);
  t.unref?.();
  return db;
}

/**
 * Free-message quota. Only a counter per account is stored, never what was
 * asked. The update is atomic, so parallel requests cannot go over the limit.
 */
export function takeMessage(userId: string, limit: number) {
  const d = getDb();
  const r = d.prepare("UPDATE users SET messages_used = messages_used + 1 WHERE id = ? AND messages_used < ?").run(userId, limit);
  return { ok: Number(r.changes) === 1, remaining: Math.max(0, limit - messagesUsed(userId)) };
}

/** Gives a message back when the answer failed before any text was produced. */
export function refundMessage(userId: string) {
  getDb().prepare("UPDATE users SET messages_used = messages_used - 1 WHERE id = ? AND messages_used > 0").run(userId);
}

export function messagesUsed(userId: string) {
  const row = getDb().prepare("SELECT messages_used AS n FROM users WHERE id = ?").get(userId) as { n: number } | undefined;
  return row?.n ?? 0;
}

export function purgeExpired() {
  if (!db) return;
  const now = Date.now();
  db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now);
  db.prepare("DELETE FROM email_tokens WHERE expires_at < ?").run(now);
}

/** Describes the schema for the privacy page, read from the live database. */
export function describeSchema() {
  const d = getDb();
  const tables = d
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all() as { name: string }[];
  return tables.map((t) => {
    const cols = d.prepare(`PRAGMA table_info(${JSON.stringify(t.name)})`).all() as { name: string }[];
    const count = (d.prepare(`SELECT COUNT(*) AS n FROM ${JSON.stringify(t.name)}`).get() as { n: number }).n;
    return { table: t.name, columns: cols.map((c) => c.name), rows: count };
  });
}
