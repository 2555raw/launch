import "server-only";
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { config } from "./config";

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** Opaque, keyed hash of an identifier. Without AUTH_PEPPER it cannot be reversed or matched. */
export function subjectHash(method: string, subject: string) {
  return createHmac("sha256", config.authPepper).update(`${method}:${subject}`).digest("hex");
}

export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export function scryptHash(secret: string): Promise<string> {
  const salt = randomBytes(16);
  return new Promise((resolve, reject) =>
    scrypt(secret.normalize("NFKC"), salt, 32, SCRYPT, (err, key) =>
      err ? reject(err) : resolve(`scrypt$${SCRYPT.N}$${salt.toString("base64")}$${key.toString("base64")}`),
    ),
  );
}

export function scryptVerify(secret: string, stored: string): Promise<boolean> {
  const [alg, n, saltB64, keyB64] = stored.split("$");
  if (alg !== "scrypt") return Promise.resolve(false);
  const salt = Buffer.from(saltB64, "base64");
  const expected = Buffer.from(keyB64, "base64");
  return new Promise((resolve) =>
    scrypt(secret.normalize("NFKC"), salt, expected.length, { ...SCRYPT, N: Number(n) }, (err, key) =>
      resolve(!err && key.length === expected.length && timingSafeEqual(key, expected)),
    ),
  );
}
