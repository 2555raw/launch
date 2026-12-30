# Documentation

Forgotn is a private AI you can run on your computer or your server. It offers:

- streaming chat, with Markdown and highlighted code;
- files and images;
- swappable models, local or through an API;
- sign-in with a wallet on **Robinhood Chain**, a passkey or a secret phrase;
- no memory and no history.

The interface is in English, with Simplified Chinese as the second language (the 中文 button).

## Install

Requirements: **Node.js 22.5 or later** (it uses Node's built-in SQLite) and 4 GB of free RAM for a small model.

```bash
git clone https://github.com/TryForgotn/forgotn && cd forgotn
npm ci
cp .env.example .env
```

In `.env`, set at least `APP_URL` and one model (see [Models](#models)).

In development, an empty `SESSION_SECRET` and `AUTH_PEPPER` are generated for you and saved in `data/dev-secrets.json`. In production they are **required**:

```bash
openssl rand -base64 48   # SESSION_SECRET
openssl rand -base64 48   # AUTH_PEPPER
```

## Run

```bash
npm run dev                 # development, http://localhost:3000
npm run build && npm start  # production
npm test                    # end-to-end tests (needs the server running and a model configured)
```

## Robinhood Chain

Wallet sign-in targets **Robinhood Chain**, chain ID `4663`, with ETH as the gas token. The app uses these defaults:

| | |
|---|---|
| RPC | `https://rpc.mainnet.chain.robinhood.com/` |
| Explorer | `https://robin.etherscan.io` |
| USDG (shown in the Wallet panel) | `0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168` |

**Signing in needs no smart contract and no gas.**

1. The browser finds the installed EVM wallets (EIP-6963).
2. It asks the wallet to switch to Robinhood Chain, adding the network first if needed (EIP-3085).
3. The server issues a one-time *Sign-In with Ethereum* (EIP-4361) message with `Chain ID: 4663`, valid for 5 minutes.
4. The wallet signs the message (`personal_sign`), and the server verifies the signature itself.
5. Only an HMAC of the address is stored.

**Optional token gate.** Only wallets that hold a token on Robinhood Chain can sign in:

```env
ROBINHOOD_GATE_TOKEN=0x...        # ERC-20 address on Robinhood Chain, or "native" for ETH
ROBINHOOD_GATE_MIN=1              # minimum balance, in whole tokens
ROBINHOOD_GATE_NAME=              # optional display name (else the token's symbol)
```

- The balance is read live from the RPC (`balanceOf`) when the user signs in.
- With a gate set, the passphrase, passkey and Solana sign-ins are turned off, so the gate cannot be bypassed.
- `ROBINHOOD_ONLY=1` gives you that wallet-only mode without a gate.
- `ROBINHOOD_RPC_URL` replaces the public RPC, for example with your own node or a paid endpoint.

The gate is checked only at sign-in. A session stays valid until it expires (`SESSION_TTL_HOURS`), even if the wallet sells the token in the meantime.

**Live data.** These routes read the chain:

- `GET /api/chain/status` returns the chain ID, latest block and gas price, cached for 10 s. The landing page shows it.
- `POST /api/chain/balances` (signed-in users only) returns ETH, USDG and the gate token for an address the browser sends. It feeds the **Wallet** panel in the chat.

The address is used for that single RPC read and is not stored or logged. The RPC operator sees the server's IP and the address queried.

## Models

Configure at least one. With **Auto**, the app picks a local model first.

### Built-in engine (recommended to start)

llama.cpp runs inside the app itself (the `node-llama-cpp` package). There is nothing else to install, and no data leaves the server.

```bash
mkdir -p models
curl -L -o models/qwen2.5-0.5b-instruct-q4_k_m.gguf \
  https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf
```

```env
EMBEDDED_MODEL_PATH=./models/qwen2.5-0.5b-instruct-q4_k_m.gguf
```

That model (0.5 B parameters, 490 MB) is fast on a CPU but limited. For better answers use a larger GGUF:

- Qwen2.5-7B-Instruct Q4_K_M (about 4.7 GB, needs about 8 GB of RAM);
- or Llama 3.1 8B Instruct.

The engine generates one answer at a time; the next ones wait their turn.

### Ollama

```bash
curl -fsSL https://ollama.com/install.sh | sh
ollama pull qwen2.5:7b        # or llama3.2, mistral, gemma3, deepseek-r1…
```

```env
OLLAMA_URL=http://127.0.0.1:11434
```

- The app lists the installed models and detects which ones accept images (for example `llama3.2-vision` or `gemma3`).
- When the URL is localhost or a private IP, its models count as **local**.

### OpenAI-compatible API

This works with local servers on your network (llama.cpp server, LM Studio, vLLM, LocalAI) and with external services (OpenRouter, OpenAI, Groq, Together…).

```env
OPENAI_COMPAT_BASE_URL=https://openrouter.ai/api/v1
OPENAI_COMPAT_API_KEY=sk-...
OPENAI_COMPAT_MODELS=meta-llama/llama-3.3-70b-instruct,mistralai/mistral-large
OPENAI_COMPAT_VISION_MODELS=
```

### Paid plans (NOWPayments)

After the free messages, users can buy a plan (Pro $20, Pro+ $50, Max $100, 30 days, no renewal) and pay with any crypto through NOWPayments. Plans give unlimited private-model messages and credit for external models, spent at the provider's real cost. Payments stay off until both secrets are set:

```env
NOWPAYMENTS_API_KEY=...
NOWPAYMENTS_IPN_SECRET=...
```

A plan starts only after the payment notification's HMAC-SHA512 signature checks out and the payment, read back from NOWPayments, is confirmed for the right order and price.

### Anthropic (Claude)

```env
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODELS=claude-opus-5-6,claude-sonnet-5-6,claude-haiku-5-5
```

- It uses the official SDK with streaming.
- Current Claude models do not accept `temperature`, so that setting is ignored for them.
- Requests turn on server-side fallback (beta `server-side-fallback-2026-07-01`, `fallbacks: "default"`): if Claude declines a request, the API retries it on an alternative model.

External models can only be used with **Private** mode turned off.

### Adding a provider

1. Implement the `Provider` interface in `lib/ai/types.ts` (`configured`, `policy`, `listModels`, `stream`).
2. Add it to the list in `lib/ai/registry.ts`.

The frontend needs no change: it reads the models from `/api/models`.

## Sign-in

| Method | What you need | What is stored |
|---|---|---|
| EVM wallet on Robinhood Chain (MetaMask, Rabby, Coinbase…) | Nothing | HMAC of the address |
| Secret phrase | Nothing (on by default) | HMAC of the phrase + scrypt verifier |
| Solana wallet (Phantom, Solflare, Backpack) | Nothing (off when a gate is set) | HMAC of the public key |
| Passkey (WebAuthn) | Nothing (on by default; `PASSKEY_LOGIN=false` turns it off) | HMAC of the passkey ID, plus its public key and signature counter |

**Passkeys:** the passkey is bound to the domain in `APP_URL`. If you change the domain, existing passkeys stop working there, so set `APP_URL` before people create accounts.

**Wallets:** the server verifies signatures from regular accounts (EOAs). Smart wallets that only sign through ERC-1271 are not supported.

For a private instance, set `ALLOW_REGISTRATION=false` once you have created your accounts.

## Languages

English is the default. The **中文** button switches to Simplified Chinese, and **English** switches back. The choice is stored in an HttpOnly cookie, `umbra_lang`, which holds only `en` or `zh`.

The interface strings are in English in the code. `lib/i18n/zh.ts` maps each one to Chinese. The legal and docs pages use `docs/NAME.zh.md` when it exists.

The model replies in the language you write in.

## Deploy

### Railway

1. Create a service from the repository.
2. **Root Directory**: leave it empty (the app is at the root of the repository). Branch: `main`.
3. Add a **volume** mounted at `/data`.
4. Set the variables:

```env
APP_URL=https://your-domain.up.railway.app
SESSION_SECRET=<openssl rand -base64 48>
AUTH_PEPPER=<openssl rand -base64 48>
TRUST_PROXY=1
DATA_DIR=/data
EMBEDDED_MODEL_PATH=/data/models/Qwen3-4B-Instruct-2507-Q4_K_M.gguf
EMBEDDED_MODEL_URL=https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/main/Qwen3-4B-Instruct-2507-Q4_K_M.gguf
# optional: ROBINHOOD_GATE_TOKEN=0x...  ROBINHOOD_GATE_MIN=1
```

`railway.json` already defines the build and start commands. On first start it downloads the model to the volume, then starts the app.

For a larger model you need a plan with more RAM. You can also run Ollama in another service: set `OLLAMA_URL=http://ollama.railway.internal:11434`, which counts as a private network.

### Any other server (VPS, Docker, your PC)

1. On any machine with Node 22.5+, run `npm ci && npm run build && npm start`.
2. Put it behind an HTTPS proxy (Caddy, Nginx) and set `TRUST_PROXY=1`.
3. Make sure the `DATA_DIR` folder persists.

With several instances, the message limit (kept in memory) applies per instance, so also set a limit at the proxy.

### Production security

- Always serve over **HTTPS**, with `APP_URL` on `https://`. This turns on `Secure` cookies, the `__Host-` prefix and HSTS.
- Never commit `.env`. API keys are only read on the server.
- Back up `auth.db` if you want to keep the accounts. It holds sign-in data only.

## Architecture

```
app/                Next.js 15 (App Router)
  page.tsx          landing page
  chat/             the app (protected route)
  api/chat          NDJSON streaming → chosen provider
  api/models        available models
  api/auth/*        wallet (SIWE on Robinhood Chain), passkey (WebAuthn), phrase
  api/chain/*       Robinhood Chain status and balances (read-only RPC)
  api/lang          language preference cookie
  api/session       current session / sign out and wipe
  api/account       sign out everywhere / delete account
  api/files/extract PDF text in memory
  api/privacy/*     live privacy status and logs
lib/
  ai/               swappable provider layer
  auth/             logic for each sign-in method
  chain.ts          Robinhood Chain constants (shared with the browser)
  chain-server.ts   RPC reads and the token gate
  i18n/             English / Chinese strings
  db.ts             SQLite: sign-in tables only
  session.ts        sessions (random token, only its hash is stored)
  log.ts            technical logs without content
  ratelimit.ts      in-memory limits
middleware.ts       CSP with nonce and security headers
components/         interface (React + Tailwind)
```

**How a message flows:**

1. The browser sends the active conversation, which exists only in its memory, to `POST /api/chat`.
2. The server checks the session, the origin (CSRF), the size and the hourly limit.
3. It resolves the model (Private mode excludes external ones) and streams the answer back.
4. The stop button aborts the request, and the server cuts the generation.
5. At the end, one log line without content is written.

**Security:**

- **Headers:** strict CSP with a per-request nonce, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy: no-referrer`, COOP/CORP and HSTS.
- **Answers:** Markdown does not render HTML, and external images are shown as links.
- **Inputs:** every input is validated with zod.
- **Sign-in:** every method has attempt limits.
- **Cookies:** `HttpOnly`, `SameSite=Lax`, and `Secure` over HTTPS.
- **CSRF:** `Origin` is checked on every request that changes something.

## Tests

`npm test` runs `tests/e2e/full.cjs`, which drives the app in Chromium against a real server and checks:

- the landing page and the Chinese language switch;
- creating an account with a phrase;
- a real answer from the local model, with Markdown and highlighted code;
- stop, retry and attachments;
- that the browser stores nothing and the cookie is HttpOnly;
- the privacy panel, search and the light theme;
- that the logs never contain the chat text;
- that reloading clears the chat;
- "Wipe the whole session";
- signing back in with the phrase, then deleting the account;
- wallet sign-in with a real EIP-4361 signature for chain 4663;
- the Robinhood Chain status API;
- CSRF, access without a session, CSP and the mobile layout.

It saves screenshots in `tests/screenshots/` and the results in `tests/RESULTS.json`.

## Limitations

- **Ollama, OpenAI-compatible APIs and Anthropic** are implemented with their official protocols. In the development environment only the built-in engine was tested end to end (there were no API keys and no Ollama binary).
- **Robinhood Chain:** the token gate was not tested against a real token balance in a real wallet. The automated test signs with a generated key, which holds no tokens.
- The default small model (0.5 B) is fast but makes mistakes. Use a larger one for real work.
- **PDF:** only the text is extracted (scanned PDFs without OCR are not read). Images work only with vision models.
- **Wallets:** ERC-1271 smart-wallet signatures are not supported.
- Rate limits live in memory (per instance) and reset when the server restarts.
- Your hosting provider, the RPC operator and external AI providers have their own logs and policies, which this app does not control.
