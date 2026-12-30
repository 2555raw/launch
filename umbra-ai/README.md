# Forgotn · Private AI

Private AI chat with no memory and no history.

- **Models:** local by default (built-in llama.cpp or Ollama), with optional external providers (any OpenAI-compatible API, or Anthropic).
- **Sign-in:** a wallet on **Robinhood Chain** (SIWE, chain 4663, optional token gate), a passkey or a secret phrase.
- **Languages:** English (default) and Simplified Chinese.

```bash
npm ci
cp .env.example .env          # set APP_URL and a model
npm run build && npm start
```

- Full documentation: [docs/DOCS.md](docs/DOCS.md) (also at `/docs` in the app) · 中文: [docs/DOCS.zh.md](docs/DOCS.zh.md)
- Privacy: [docs/PRIVACY.md](docs/PRIVACY.md)
- Tests: `npm test` with the server running

## License

MIT. See [LICENSE](LICENSE). Third-party notices are in [third_party/](third_party/).
