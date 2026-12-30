<p align="center">
  <img src="docs/banner.jpg" alt="Forgotn" width="100%">
</p>

# Forgotn

**Private AI chat. No history, no memory, no tracking.**

Every conversation lives only in your open tab. Ask anything, close the tab, and it's gone. Sign in with a passkey, a Robinhood Chain wallet or 12 secret words, never an email.

[Website](https://forgotn.xyz) · [Model catalog](https://forgotn.xyz/models) · [Documentation](docs/DOCS.md) · [Roadmap](https://forgotn.xyz/roadmap) · [Privacy policy](docs/PRIVACY.md) · [X](https://x.com/tryForgotn) · [中文文档](docs/DOCS.zh.md)

## How Forgotn handles your chats

In **Private mode**, which is on by default, answers come from a model that runs on Forgotn's own server (llama.cpp with a Qwen model). Your conversation is not sent to any AI company. The server keeps no chat history, the model has no memory between chats, and nothing is written to the browser's storage.

Turn Private mode off to pick from hundreds of models through any OpenAI-compatible API, such as OpenRouter, or through Anthropic. Your messages are then sent to that model's provider, which handles them under its own privacy policy. External models are always labeled.

The database holds only sign-in data and a counter of free messages used. Technical logs record sizes and timings, never message text. The hosting provider keeps its own infrastructure logs.

## Features

| | |
| --- | --- |
| **Models** | A built-in local model, Ollama, any OpenAI-compatible API, or Anthropic. A catalog groups every model by maker, with context size and price. |
| **Your own key** | Users can paste their own OpenRouter key. It stays in the tab, is sent only to the provider, and is never saved or logged. |
| **Sign-in** | Passkeys (WebAuthn), Sign-In with Ethereum on Robinhood Chain (chain 4663) with an optional token gate, or a 12-word secret phrase. Phrases are stored only as salted scrypt hashes. |
| **Privacy panel** | Shows the real database schema and log fields, and wipes the whole session with one button. |
| **Security** | Strict CSP with nonces, origin-checked requests, rate limits and input validation. |
| **Languages** | English and Simplified Chinese. |

## Run it yourself

You need Node.js 22.5 or later.

```bash
git clone https://github.com/TryForgotn/Forgotn && cd Forgotn
npm ci
cp .env.example .env          # set APP_URL and a model
npm run dev                   # http://localhost:3000
```

Set `EMBEDDED_MODEL_PATH` to a GGUF file to run fully local, or point the app at Ollama or an OpenAI-compatible API. Every setting is explained in [docs/DOCS.md](docs/DOCS.md). Run the tests with `npm test` while the server is running.

## License

MIT. See [LICENSE](LICENSE). Third-party notices are in [third_party/](third_party/).
