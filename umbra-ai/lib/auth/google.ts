import "server-only";
import { createRemoteJWKSet, jwtVerify, SignJWT } from "jose";
import { createHash } from "node:crypto";
import { config } from "../config";
import { randomToken } from "../crypto";

/**
 * Google sign-in with OAuth 2.0 authorization code + PKCE. We ask only for the
 * "openid" scope: Google tells us an opaque account id ("sub") and nothing
 * else - no email, no name, no photo. We keep only an HMAC of that id.
 */

const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const key = () => new TextEncoder().encode(config.sessionSecret);
export const OAUTH_COOKIE = "umbra_oauth";
const redirectUri = () => `${config.appUrl}/api/auth/google/callback`;

export async function buildAuthUrl() {
  const state = randomToken(24);
  const verifier = randomToken(48);
  const nonce = randomToken(24);
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const cookie = await new SignJWT({ state, verifier, nonce })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("10m")
    .sign(key());
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: config.google.clientId,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: "openid",
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return { url: u.toString(), cookie };
}

export async function finishAuth(code: string, state: string, cookie: string | undefined) {
  if (!cookie) throw new Error("Falta el estado de la sesión de Google. Vuelve a intentarlo.");
  const { payload } = await jwtVerify(cookie, key());
  if (payload.state !== state) throw new Error("El estado de Google no coincide.");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.google.clientId,
      client_secret: config.google.clientSecret,
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
      code_verifier: String(payload.verifier),
    }),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`Google rechazó el código (${r.status}).`);
  const tok = (await r.json()) as { id_token?: string };
  if (!tok.id_token) throw new Error("Google no devolvió un id_token.");
  const { payload: id } = await jwtVerify(tok.id_token, JWKS, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: config.google.clientId,
  });
  if (id.nonce !== payload.nonce) throw new Error("El nonce de Google no coincide.");
  if (!id.sub) throw new Error("Google no devolvió un identificador.");
  return String(id.sub);
}
