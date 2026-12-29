# Privacy

Forgotn is built so that it **cannot** store your conversations, not just so that it promises not to. This page explains what happens to each piece of data and how to check it yourself.

## In short

| | Status | How it is guaranteed |
|---|---|---|
| Permanent memory | **Off** | There is no memory feature. Every chat starts empty. |
| Persistent history | **Off** | Chats live only in the tab's memory. They disappear when you reload or close it. |
| Autosave | **Off** | There is no table or file where a message could be saved. |
| Conversation analytics | **Off** | There are no analytics scripts, first-party or third-party. |
| Browser storage | **Not used** | The app does not use localStorage, sessionStorage, IndexedDB, or cookies readable by JavaScript. |
| Files | **Memory only** | Text and images are read in your browser; PDFs are processed in the server's RAM and discarded. |

## What the server stores

The database (SQLite, at `DATA_DIR/auth.db`) has three tables, all for sign-in:

- **users**: a random ID, the sign-in method, an *HMAC* of the identifier, a *scrypt* verifier for phrase accounts, the sign-up and last-seen dates, and how many free messages the account has used (a number, never what was asked). The identifier itself is never stored in clear: not the email, the wallet address, the Google ID or the phrase. A user row is kept until you delete the account.
- **sessions**: the *SHA-256* of the session token, the user ID and the expiry. A session is deleted when you sign out, when you press "Wipe the whole session", or when it expires (24 h by default, purged every 10 minutes).
- **email_tokens**: the *SHA-256* of the sign-in link and an *HMAC* of the email. It expires after 15 minutes and is deleted once used.

No table has a column for messages, prompts, answers or files. The chat's Privacy panel reads the real database schema live and shows it to you.

## Cookies

There are two cookies, both **HttpOnly**, so JavaScript cannot read them:

- **Session cookie**: a random token, only while you are signed in.
- **`umbra_lang`**: your interface language, `en` or `zh`. It is set only when you press the language button, and holds nothing else.

## Logs

Each request writes one technical line. It holds at most:

- time, a random request ID, method and route;
- status code and duration;
- input and output size in bytes;
- the provider, and a note such as `aborted` or `provider_error`.

It **never** holds text, file names, IP addresses or users. The latest 40 lines are visible in the Privacy panel (`/api/privacy/logs`).

Be aware that your **hosting provider** keeps standard output (stdout), and usually its own HTTP access logs (with IP and path, but not request bodies). Check its policy.

## Robinhood Chain

- **Signing in with a wallet** means signing a text message. It sends no transaction and nothing is written to the chain.
- **Your address** is stored only as an HMAC.
- **Token gate and Wallet panel:** the server reads balances from Robinhood Chain's public RPC (`rpc.mainnet.chain.robinhood.com`, or your `ROBINHOOD_RPC_URL`). The operator of that RPC sees the server's IP and the address being queried. The address is not stored or logged by Forgotn.
- **Blockchain data is public:** anyone can see the balances and history of an address on the explorer.

## AI providers

What leaves the server depends on the model you use:

- **Built-in engine** (llama.cpp inside the app): nothing leaves the server. The model context is created for each answer and destroyed afterwards.
- **Ollama** on your machine or private network: the data stays in your infrastructure. Ollama does not write `/api/chat` conversations to disk.
- **OpenAI-compatible API** (OpenRouter, OpenAI, Groq, LM Studio…): if the URL is public, the active conversation is sent to that third party on every message. According to their published policies:
  - OpenAI does not train on API data by default, and keeps it up to 30 days for abuse monitoring unless you have a zero-retention agreement.
  - OpenRouter does not store prompts unless you turn that on, but forwards them to an upstream provider with its own policy.
- **Anthropic (Claude)**: the active conversation is sent to Anthropic. Under its commercial terms, API data is not used for training by default and is kept for a limited time (30 days as standard). Claude Opus 5.6 requires that 30-day retention.

Third-party policies can change: always check the links shown in the Privacy panel.

**Private mode** (on by default): the server refuses any external model. To use one, you have to turn Private off on purpose, and the chat header warns you that the model is external.

## Deleting data

- **Delete this conversation** (trash icon at the top right): removes it from the tab's memory at once.
- **Wipe the whole session** (Privacy panel):
  - stops running answers on the server;
  - deletes every chat and file in the tab;
  - deletes your session from the database and deletes the cookie;
  - sends `Clear-Site-Data` so the browser clears the site's cache and storage;
  - reloads the page.
- **Sign out of all my sessions** and **Delete account** are in your account menu, bottom left.

## Voice dictation

The microphone button uses the browser's speech recognition. In Chrome and Edge the audio is sent to Google or Microsoft to be transcribed, so the app asks you before using it.

## How to verify

1. Open the **Privacy** panel in the chat: it shows the real schema and logs.
2. In the browser's developer tools, *Application* tab: you will see no data stored by the app.
3. Read the code:
   - `lib/db.ts` holds the full schema;
   - `lib/log.ts` lists the only fields a log line can have;
   - `app/api/chat/route.ts` shows that the message lives only in memory.
4. Run the tests: `npm test` checks, among other things, that the chat text never appears in the logs and that the browser stores nothing.
