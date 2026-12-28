# Privacidad

Umbra está construido para que **no pueda** guardar tus conversaciones, no solo para que prometa no hacerlo. Esta página explica qué pasa con cada dato y cómo comprobarlo tú mismo.

## En resumen

| | Estado | Cómo se garantiza |
|---|---|---|
| Memoria permanente | **Desactivada** | No existe ninguna función de memoria. Cada chat empieza vacío. |
| Historial persistente | **Desactivado** | Los chats viven solo en la memoria de la pestaña. Al recargar o cerrar, desaparecen. |
| Guardado automático | **Desactivado** | No hay ninguna tabla ni archivo donde guardar mensajes. |
| Analítica de conversaciones | **Desactivada** | No hay scripts de analítica, ni propios ni de terceros. |
| Almacenamiento del navegador | **Sin uso** | La app no usa localStorage, sessionStorage, IndexedDB ni cookies legibles por JavaScript. |
| Archivos | **Solo en memoria** | El texto y las imágenes se leen en tu navegador; los PDF se procesan en la RAM del servidor y se descartan. |

## Qué guarda el servidor

La base de datos (SQLite, en `DATA_DIR/auth.db`) solo tiene tres tablas, todas de acceso:

- **users**: id aleatorio, método de acceso, *HMAC* del identificador (nunca el email, la dirección de wallet, el id de Google ni la frase en claro), un verificador *scrypt* para cuentas con frase, fecha de alta y de último acceso. Se conserva hasta que eliminas la cuenta.
- **sessions**: *SHA-256* del token de sesión, id de usuario y caducidad. Se borra al cerrar sesión, al pulsar «Borrar toda la sesión» o al caducar (por defecto 24 h; se purga cada 10 minutos).
- **email_tokens**: *SHA-256* del enlace de acceso y *HMAC* del email. Caduca a los 15 minutos y se borra al usarse.

Ninguna tabla tiene columnas para mensajes, prompts, respuestas ni archivos. El panel de Privacidad del chat lee el esquema real de la base de datos en vivo y te lo muestra.

## Logs

Cada petición escribe una línea técnica con, como máximo: hora, id aleatorio de petición, método, ruta, código de estado, duración, tamaño en bytes de entrada y salida, proveedor y una nota (`aborted`, `provider_error`). **Nunca** texto, nombres de archivo, IP ni usuario. Las últimas 40 líneas se pueden ver en el panel de Privacidad (`/api/privacy/logs`).

Sé consciente de que tu **hosting** guarda la salida estándar (stdout) y, normalmente, sus propios registros de acceso HTTP (con IP y ruta, pero no el cuerpo de las peticiones). Revisa su política.

## Proveedores de IA

Lo que sale del servidor depende del modelo que uses:

- **Motor integrado** (llama.cpp dentro de la app): nada sale del servidor. El contexto del modelo se crea para cada respuesta y se destruye al terminar.
- **Ollama** en tu máquina o red privada: los datos no salen de tu infraestructura. Ollama no guarda las conversaciones de `/api/chat` en disco.
- **API compatible con OpenAI** (OpenRouter, OpenAI, Groq, LM Studio…): si la URL es pública, la conversación activa se envía a ese tercero en cada mensaje. Según sus políticas publicadas: OpenAI no entrena con datos de la API por defecto y los conserva hasta 30 días para detectar abusos (salvo acuerdo de retención cero); OpenRouter no guarda los prompts salvo que lo actives, pero los reenvía a un proveedor final con su propia política.
- **Anthropic (Claude)**: la conversación activa se envía a Anthropic. Según sus términos comerciales, los datos de la API no se usan para entrenar por defecto y se conservan un tiempo limitado (30 días de forma estándar). Claude Opus 5.6 exige esa retención de 30 días.

Las políticas de terceros pueden cambiar: comprueba siempre los enlaces que aparecen en el panel de Privacidad.

**Modo Privado** (activado por defecto): el servidor rechaza cualquier modelo externo. Para usar uno tienes que desactivarlo a propósito, y la cabecera del chat te avisa de que el modelo es externo.

## Borrar datos

- **Borrar esta conversación** (icono de papelera arriba a la derecha): la quita de la memoria de la pestaña al instante.
- **Borrar toda la sesión** (panel de Privacidad): detiene las respuestas en curso en el servidor, borra todos los chats y archivos de la pestaña, elimina tu sesión de la base de datos, borra la cookie, envía `Clear-Site-Data` para que el navegador limpie caché y almacenamiento del sitio y recarga la página.
- **Cerrar todas mis sesiones** y **Eliminar cuenta** (menú de tu cuenta, abajo a la izquierda).

## Dictado por voz

El botón de micrófono usa el reconocimiento de voz del navegador. En Chrome y Edge el audio se envía a Google o Microsoft para transcribirlo; por eso la app te lo pregunta antes de usarlo.

## Cómo verificarlo

1. Abre el panel **Privacidad** en el chat: muestra el esquema real y los logs.
2. En las herramientas de desarrollo del navegador, pestaña *Application*: no verás datos guardados por la app.
3. Revisa el código: `lib/db.ts` (esquema completo), `lib/log.ts` (los únicos campos que puede tener un log), `app/api/chat/route.ts` (el mensaje solo vive en memoria).
4. Ejecuta las pruebas: `npm test` comprueba, entre otras cosas, que el texto del chat no aparece en los logs y que el navegador no guarda nada.
