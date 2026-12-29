import "server-only";
import { cookies } from "next/headers";
import { config } from "../config";
import { randomToken } from "../crypto";

/**
 * Passkeys (WebAuthn). The private key never leaves the person's device
 * (computer, phone or password manager); the server keeps only the public
 * key, a signature counter and a random account ID. No name or email.
 */
const CHALLENGE_COOKIE = "forgotn_pk";
const TTL_MS = 5 * 60 * 1000;
const pending = new Map<string, { challenge: string; kind: "register" | "login"; userId?: string; expires: number }>();

export function rp() {
  const u = new URL(config.appUrl);
  return { rpID: u.hostname, origin: u.origin, rpName: "Forgotn" };
}

/** Remembers a challenge for this browser for 5 minutes. */
export async function saveChallenge(challenge: string, kind: "register" | "login", userId?: string) {
  const now = Date.now();
  for (const [k, v] of pending) if (v.expires < now) pending.delete(k);
  const id = randomToken(24);
  pending.set(id, { challenge, kind, userId, expires: now + TTL_MS });
  (await cookies()).set(CHALLENGE_COOKIE, id, {
    httpOnly: true,
    secure: config.appUrl.startsWith("https://"),
    sameSite: "strict",
    path: "/api/auth/passkey",
    maxAge: TTL_MS / 1000,
  });
}

/** Returns and forgets the challenge (each one works once). */
export async function takeChallenge(kind: "register" | "login") {
  const jar = await cookies();
  const id = jar.get(CHALLENGE_COOKIE)?.value;
  jar.delete({ name: CHALLENGE_COOKIE, path: "/api/auth/passkey" });
  if (!id) return null;
  const entry = pending.get(id);
  pending.delete(id);
  if (!entry || entry.kind !== kind || entry.expires < Date.now()) return null;
  return entry;
}
