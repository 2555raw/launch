# Documentación

Umbra es una IA privada que puedes ejecutar en tu ordenador o en tu servidor: chat con streaming, Markdown y código resaltado, archivos e imágenes, modelos intercambiables (locales o por API), acceso con Google, email, frase secreta o wallet, y ni memoria ni historial.

## Instalación

Requisitos: **Node.js 22.5 o superior** (usa el SQLite integrado de Node) y 4 GB de RAM libres para un modelo pequeño.

```bash
git clone <tu-repo> && cd umbra-ai
npm ci
cp .env.example .env
```

Edita `.env`: como mínimo `APP_URL`, y un modelo (ver [Modelos](#modelos)). En desarrollo, si `SESSION_SECRET` y `AUTH_PEPPER` están vacíos se generan solos y se guardan en `data/dev-secrets.json`. En producción son **obligatorios**:

```bash
openssl rand -base64 48   # SESSION_SECRET
openssl rand -base64 48   # AUTH_PEPPER
```

## Ejecución

```bash
npm run dev                 # desarrollo, http://localhost:3000
npm run build && npm start  # producción
npm test                    # pruebas end-to-end (con el servidor arrancado y un modelo configurado)
```

## Modelos

Configura al menos uno. Con **Auto**, la app elige primero un modelo local.

### Motor integrado (recomendado para empezar)

llama.cpp corre dentro de la propia app (paquete `node-llama-cpp`). No hay que instalar nada más y ningún dato sale del servidor.

```bash
mkdir -p models
curl -L -o models/qwen2.5-0.5b-instruct-q4_k_m.gguf \
  https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf
```

```env
EMBEDDED_MODEL_PATH=./models/qwen2.5-0.5b-instruct-q4_k_m.gguf
```

Ese modelo (0,5 B, 490 MB) es rápido en CPU pero limitado. Para mejores respuestas usa un GGUF mayor, por ejemplo Qwen2.5-7B-Instruct Q4_K_M (~4,7 GB, necesita ~8 GB de RAM) o Llama 3.1 8B Instruct. Se procesa una respuesta a la vez; las siguientes esperan su turno.

### Ollama

```bash
curl -fsSL https://ollama.com/install.sh | sh
ollama pull qwen2.5:7b        # o llama3.2, mistral, gemma3, deepseek-r1…
```

```env
OLLAMA_URL=http://127.0.0.1:11434
```

La app lista automáticamente los modelos instalados y detecta cuáles admiten imágenes (p. ej. `llama3.2-vision`, `gemma3`). Si la URL es localhost o una IP privada, se consideran **locales**.

### API compatible con OpenAI

Sirve para llama.cpp server, LM Studio, vLLM, LocalAI (locales si están en tu red) y para OpenRouter, OpenAI, Groq, Together… (externos).

```env
OPENAI_COMPAT_BASE_URL=https://openrouter.ai/api/v1
OPENAI_COMPAT_API_KEY=sk-...
OPENAI_COMPAT_MODELS=meta-llama/llama-3.3-70b-instruct,mistralai/mistral-large
OPENAI_COMPAT_VISION_MODELS=
```

### Anthropic (Claude)

```env
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODELS=claude-opus-5-6,claude-sonnet-5-6,claude-haiku-5-5
```

Usa el SDK oficial con streaming. Los modelos Claude actuales no aceptan `temperature`, así que ese ajuste se ignora con ellos. Las peticiones incluyen el *fallback* del servidor (beta `server-side-fallback-2026-07-01`, `fallbacks: "default"`): si Claude declina una petición, la API la reintenta con un modelo alternativo.

Los modelos externos solo se pueden usar con el modo **Privado** desactivado.

### Añadir un proveedor nuevo

Implementa la interfaz `Provider` de `lib/ai/types.ts` (`configured`, `policy`, `listModels`, `stream`) y añádelo a la lista de `lib/ai/registry.ts`. El frontend no necesita cambios: lee los modelos de `/api/models`.

## Acceso

| Método | Qué necesitas | Qué se guarda |
|---|---|---|
| Frase secreta | Nada (activado por defecto) | HMAC de la frase + verificador scrypt |
| Wallet EVM (MetaMask, Rabby, Coinbase…) | Nada. Descubre las wallets con EIP-6963 | HMAC de la dirección |
| Wallet Solana (Phantom, Solflare, Backpack) | Nada | HMAC de la clave pública |
| Google | `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` | HMAC del id opaco de Google (solo se pide el scope `openid`: ni email ni nombre) |
| Email (enlace mágico) | `SMTP_URL` y `SMTP_FROM` | HMAC del email |

**Google**: en Google Cloud Console → APIs y servicios → Credenciales → *Crear ID de cliente OAuth* (aplicación web). Origen autorizado: tu `APP_URL`. URI de redirección: `APP_URL/api/auth/google/callback`.

**Wallet**: se firma un mensaje de texto con el formato *Sign-In with Ethereum* (EIP-4361), de un solo uso y válido 5 minutos. No es una transacción. Se verifican firmas de cuentas normales (EOA); las *smart wallets* que solo firman con ERC-1271 no están soportadas.

Para una instancia privada, pon `ALLOW_REGISTRATION=false` cuando hayas creado tus cuentas.

## Despliegue

### Railway

1. Crea un servicio desde el repositorio.
2. **Root Directory**: `umbra-ai`. La rama, la que quieras desplegar.
3. Añade un **volumen** montado en `/data`.
4. Variables:

```env
APP_URL=https://tu-dominio.up.railway.app
SESSION_SECRET=<openssl rand -base64 48>
AUTH_PEPPER=<openssl rand -base64 48>
TRUST_PROXY=1
DATA_DIR=/data
EMBEDDED_MODEL_PATH=/data/models/qwen2.5-0.5b-instruct-q4_k_m.gguf
EMBEDDED_MODEL_URL=https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf
```

`railway.json` ya define la compilación y el arranque: la primera vez descarga el modelo al volumen y después arranca la app. Para un modelo mayor necesitas un plan con más RAM, o usa Ollama en otro servicio (`OLLAMA_URL=http://ollama.railway.internal:11434`, que cuenta como red privada).

### Otro servidor (VPS, Docker, tu PC)

Cualquier sitio con Node 22.5+: `npm ci && npm run build && npm start`, detrás de un proxy con HTTPS (Caddy, Nginx) y `TRUST_PROXY=1`. La carpeta `DATA_DIR` debe persistir. Con varias instancias, el límite de mensajes (en memoria) se aplica por instancia: pon también un límite en el proxy.

### Seguridad en producción

- Sirve siempre por **HTTPS** y con `APP_URL` en `https://` (cookies `Secure` y prefijo `__Host-`; HSTS activado).
- No subas `.env` al repositorio. Las claves de API solo se leen en el servidor.
- Haz copia de seguridad de `auth.db` si quieres conservar las cuentas (solo contiene datos de acceso).

## Arquitectura

```
app/                Next.js 15 (App Router)
  page.tsx          portada
  chat/             la aplicación (ruta protegida)
  api/chat          streaming NDJSON → proveedor elegido
  api/models        modelos disponibles
  api/auth/*        Google (OAuth + PKCE), email, frase, wallet
  api/session       sesión actual / cerrar y borrar
  api/account       cerrar todas las sesiones / eliminar cuenta
  api/files/extract texto de PDF en memoria
  api/privacy/*     estado de privacidad y logs en vivo
lib/
  ai/               capa de proveedores intercambiables
  auth/             lógica de cada método de acceso
  db.ts             SQLite: solo tablas de acceso
  session.ts        sesiones (token aleatorio, se guarda su hash)
  log.ts            logs técnicos sin contenido
  ratelimit.ts      límites en memoria
middleware.ts       CSP con nonce y cabeceras de seguridad
components/         interfaz (React + Tailwind)
```

**Flujo de un mensaje**: el navegador envía la conversación activa (que solo existe en su memoria) a `POST /api/chat`. El servidor comprueba la sesión, el origen (CSRF), el tamaño y el límite por hora; resuelve el modelo (el modo Privado excluye los externos) y devuelve la respuesta en streaming. El botón de parar aborta la petición y el servidor corta la generación. Al terminar se escribe una línea de log sin contenido.

**Seguridad**: CSP estricta con nonce por petición (sin scripts inline ajenos), `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy: no-referrer`, COOP/CORP, HSTS. El Markdown de las respuestas no renderiza HTML y las imágenes externas se muestran como enlaces. Validación de todas las entradas con zod. Límites de intentos en todos los métodos de acceso. Cookies `HttpOnly`, `SameSite=Lax`, `Secure` en HTTPS. Comprobación de `Origin` en todas las peticiones que modifican algo.

## Pruebas

`npm test` (`tests/e2e/full.cjs`) recorre la app en Chromium contra un servidor real y comprueba 26 puntos: portada, creación de cuenta con frase, respuesta real del modelo local, Markdown con código resaltado, parar, reintentar, archivos adjuntos, que el navegador no guarda nada, cookie HttpOnly, panel de privacidad, búsqueda, tema claro, que los logs no contienen el texto, que recargar borra el chat, «Borrar toda la sesión», volver a entrar con la frase, eliminar la cuenta, acceso con wallet con una firma EIP-4361 real, CSRF, acceso sin sesión, CSP y diseño móvil. Guarda capturas en `tests/screenshots/` y el resultado en `tests/RESULTS.json`.

## Limitaciones

- **Google y email** están implementados pero solo funcionan cuando configuras sus credenciales (OAuth de Google, servidor SMTP). Sin ellas, la pantalla de acceso lo indica y desactiva el botón.
- **Ollama, las APIs compatibles con OpenAI y Anthropic** están implementados con sus protocolos oficiales, pero en el entorno de desarrollo solo se probó de punta a punta el motor integrado (no había claves de API ni binario de Ollama).
- El modelo pequeño por defecto (0,5 B) es rápido pero comete errores (p. ej. puede mezclar idiomas). Usa uno mayor para uso real.
- **PDF**: solo se extrae el texto (no se leen PDF escaneados sin OCR). Imágenes: solo con modelos con visión.
- **Wallets**: no se admiten las firmas ERC-1271 de *smart wallets*.
- Los límites de peticiones están en memoria (por instancia) y se reinician al reiniciar el servidor.
- Tu hosting y los proveedores externos tienen sus propios registros y políticas, que esta app no controla.
