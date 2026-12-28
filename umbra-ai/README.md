# Umbra · IA privada

Chat de IA privado, sin memoria y sin historial. Local por defecto (llama.cpp integrado u Ollama), con proveedores externos opcionales (cualquier API compatible con OpenAI, Anthropic). Acceso con Google, email, frase secreta o wallet (EVM / Solana).

```bash
npm ci
cp .env.example .env          # configura APP_URL y un modelo
npm run build && npm start
```

- Documentación completa: [docs/DOCS.md](docs/DOCS.md) (también en `/docs` dentro de la app)
- Privacidad: [docs/PRIVACIDAD.md](docs/PRIVACIDAD.md)
- Pruebas: `npm test` con el servidor arrancado
