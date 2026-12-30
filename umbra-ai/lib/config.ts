import "server-only";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**
 * All configuration comes from environment variables (see .env.example).
 * Secrets are only ever read on the server; nothing here is sent to the browser.
 */

const env = process.env;
const isProd = env.NODE_ENV === "production";

function bool(v: string | undefined, def: boolean) {
  if (v == null || v === "") return def;
  return ["1", "true", "yes", "on"].includes(v.toLowerCase());
}
function int(v: string | undefined, def: number, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const n = v ? Number.parseInt(v, 10) : NaN;
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}
function list(v: string | undefined, def: string[] = []) {
  if (!v) return def;
  return v.split(",").map((s) => s.trim()).filter(Boolean);
}

export const DATA_DIR = path.resolve(env.DATA_DIR || "./data");

/**
 * SESSION_SECRET signs short-lived OAuth state cookies.
 * AUTH_PEPPER keys the HMAC used to turn identifiers (passkey ID, wallet
 * address, passphrase) into opaque lookup hashes, so the database never
 * holds them in clear text.
 * In development, if unset, random values are generated once and kept in
 * DATA_DIR/dev-secrets.json so logins survive a restart. In production they
 * are required.
 */
function loadSecrets() {
  let session = env.SESSION_SECRET || "";
  let pepper = env.AUTH_PEPPER || "";
  if (session.length >= 32 && pepper.length >= 32) return { session, pepper };
  if (isProd && env.NEXT_PHASE !== "phase-production-build") {
    throw new Error(
      "SESSION_SECRET and AUTH_PEPPER must be set (32+ characters each) in production. Generate them with: openssl rand -base64 48",
    );
  }
  const file = path.join(DATA_DIR, "dev-secrets.json");
  try {
    const saved = JSON.parse(fs.readFileSync(file, "utf8"));
    session ||= saved.session;
    pepper ||= saved.pepper;
  } catch {
    session ||= randomBytes(48).toString("base64url");
    pepper ||= randomBytes(48).toString("base64url");
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(file, JSON.stringify({ session, pepper }), { mode: 0o600 });
    } catch {
      /* read-only FS during build: use in-memory values */
    }
  }
  return { session, pepper };
}

const secrets = loadSecrets();

export const config = {
  isProd,
  appUrl: (env.APP_URL || "http://localhost:3000").replace(/\/$/, ""),
  appName: env.APP_NAME || "Forgotn",
  /** The token's contract address on Robinhood Chain, shown on the home page. Hidden when empty. */
  token: {
    address: /^0x[0-9a-fA-F]{40}$/.test((env.TOKEN_CA || "").trim()) ? (env.TOKEN_CA || "").trim() : "",
    symbol: (env.TOKEN_SYMBOL || "").trim().replace(/^\$/, "").slice(0, 12),
  },
  social: {
    x: env.SOCIAL_X_URL || "https://x.com/tryForgotn",
    github: env.SOCIAL_GITHUB_URL || "",
  },
  /** Coming-soon mode: only the launch page, the language switch and wallet connect. COMING_SOON=0 opens the full site. */
  comingSoon: env.COMING_SOON !== "0",
  trustProxy: bool(env.TRUST_PROXY, false),
  sessionSecret: secrets.session,
  authPepper: secrets.pepper,
  sessionTtlHours: int(env.SESSION_TTL_HOURS, 24, 1, 24 * 30),
  allowRegistration: bool(env.ALLOW_REGISTRATION, true),
  /** Free messages per account, in total (not per hour). Stored as a counter. */
  freeMessages: int(env.FREE_MESSAGES, 10, 1, 1000000),
  /**
   * Free messages may use the private model, or an external model no dearer
   * than these prices (US dollars per million tokens), with shorter answers.
   * Dearer models need a plan or the user's own key.
   */
  freeModelMaxPriceIn: Number(env.FREE_MAX_PRICE_IN ?? 2) || 0,
  freeModelMaxPriceOut: Number(env.FREE_MAX_PRICE_OUT ?? 5) || 0,
  freeMaxTokens: int(env.FREE_MAX_TOKENS, 2048, 16, 128000),
  /** Burst guard, in memory: messages per minute per account. */
  messagesPerMinute: int(env.RATE_LIMIT_MESSAGES_PER_MINUTE, 6, 1, 1000),
  maxInputChars: int(env.MAX_INPUT_CHARS, 200_000, 1000, 2_000_000),

  /** Paid plans through NOWPayments (any crypto). Off until both secrets are set. */
  billing: {
    apiKey: env.NOWPAYMENTS_API_KEY || "",
    ipnSecret: env.NOWPAYMENTS_IPN_SECRET || "",
    baseUrl: bool(env.NOWPAYMENTS_SANDBOX, false) ? "https://api-sandbox.nowpayments.io/v1" : (env.NOWPAYMENTS_BASE_URL || "https://api.nowpayments.io/v1").replace(/\/$/, ""),
    /** Share of the price that becomes credit for external models; the rest covers fees. */
    creditShare: Math.min(1, Math.max(0.1, Number(env.PLAN_CREDIT_SHARE ?? 0.7) || 0.7)),
    get enabled() {
      return Boolean(config.billing.apiKey && config.billing.ipnSecret);
    },
  },

  passkey: {
    enabled: bool(env.PASSKEY_LOGIN, true),
  },
  wallet: {
    enabled: bool(env.WALLET_LOGIN, true),
    /** With a token gate (ROBINHOOD_GATE_TOKEN), only Robinhood Chain wallets can sign in. */
    get evmOnly() {
      return Boolean((env.ROBINHOOD_GATE_TOKEN || "").trim()) || bool(env.ROBINHOOD_ONLY, false);
    },
  },
  passphrase: {
    get enabled() {
      return bool(env.PASSPHRASE_LOGIN, true) && !config.wallet.evmOnly;
    },
  },

  ai: {
    defaultTemperature: Number(env.DEFAULT_TEMPERATURE ?? 0.7),
    defaultMaxTokens: int(env.DEFAULT_MAX_TOKENS, 2048, 16, 128000),
    maxMaxTokens: int(env.MAX_MAX_TOKENS, 16384, 16, 128000),
    embedded: {
      modelPath: env.EMBEDDED_MODEL_PATH || "",
      modelName: env.EMBEDDED_MODEL_NAME || "",
      contextSize: int(env.EMBEDDED_CONTEXT_SIZE, 4096, 512, 131072),
      threads: int(env.EMBEDDED_THREADS, 0, 0, 256),
    },
    ollama: {
      url: (env.OLLAMA_URL || "http://127.0.0.1:11434").replace(/\/$/, ""),
      enabled: bool(env.OLLAMA_ENABLED, true),
    },
    openaiCompat: {
      baseUrl: (env.OPENAI_COMPAT_BASE_URL || "").replace(/\/$/, ""),
      apiKey: env.OPENAI_COMPAT_API_KEY || "",
      label: env.OPENAI_COMPAT_LABEL || "",
      models: list(env.OPENAI_COMPAT_MODELS),
      visionModels: list(env.OPENAI_COMPAT_VISION_MODELS),
    },
    anthropic: {
      apiKey: env.ANTHROPIC_API_KEY || "",
      baseUrl: (env.ANTHROPIC_API_BASE_URL || "https://api.anthropic.com").replace(/\/$/, ""),
      models: list(env.ANTHROPIC_MODELS, ["claude-opus-5-6", "claude-sonnet-5-6", "claude-haiku-5-5"]),
    },
  },
};

export type AppConfig = typeof config;
