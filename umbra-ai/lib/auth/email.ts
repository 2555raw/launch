import "server-only";
import { config } from "../config";
import { getDb } from "../db";
import { randomToken, sha256, subjectHash } from "../crypto";

/**
 * Email sign-in with a one-time link (valid 15 minutes, single use).
 * The address is used once to send the email and is never stored: the
 * database keeps only an HMAC of it. Requires SMTP_URL and SMTP_FROM.
 */

export function normalizeEmail(e: string) {
  return e.trim().toLowerCase();
}

export async function sendLoginLink(email: string) {
  const token = randomToken(32);
  getDb()
    .prepare("INSERT INTO email_tokens (token_hash, subject_hash, expires_at) VALUES (?, ?, ?)")
    .run(sha256(token), subjectHash("email", email), Date.now() + 15 * 60 * 1000);
  const nodemailer = await import("nodemailer");
  const transport = nodemailer.createTransport(config.email.smtpUrl);
  const link = `${config.appUrl}/auth/email?token=${encodeURIComponent(token)}`;
  await transport.sendMail({
    from: config.email.from,
    to: email,
    subject: `Your sign-in link for ${config.appName} / 您的 ${config.appName} 登录链接`,
    text: `Open this link to sign in (it expires in 15 minutes and works once):\n\n${link}\n\nIf you did not ask for it, ignore this email.\n\n---\n\n打开此链接登录（15 分钟内有效，仅可使用一次）：\n\n${link}\n\n如果这不是您本人的请求，请忽略此邮件。`,
  });
}

export function consumeLoginToken(token: string) {
  const db = getDb();
  const row = db
    .prepare("SELECT subject_hash FROM email_tokens WHERE token_hash = ? AND expires_at > ?")
    .get(sha256(token), Date.now()) as { subject_hash: string } | undefined;
  db.prepare("DELETE FROM email_tokens WHERE token_hash = ?").run(sha256(token));
  return row?.subject_hash ?? null;
}
