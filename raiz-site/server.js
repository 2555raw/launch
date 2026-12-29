/* Servidor estático de Raíz (sin dependencias).
 * Railway define PORT. Sirve los archivos de esta carpeta, admite URLs limpias
 * (/tienda → tienda.html), comprime con gzip y devuelve 404.html si no existe. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const vm = require('vm');

const ROOT = __dirname;
const PORT = process.env.PORT || 8080;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.xml': 'application/xml'
};
const COMPRESS = new Set(['.html', '.css', '.js', '.json', '.svg', '.txt', '.xml']);
const PRIVATE = /^\/(server\.js|package\.json|package-lock\.json|README\.md|PENDIENTES\.md|node_modules|\.gitignore)/;

function send(req, res, file, status) {
  fs.readFile(file, (err, body) => {
    if (err) {
      if (status === 404) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('404'); }
      return send(req, res, path.join(ROOT, '404.html'), 404);
    }
    const ext = path.extname(file).toLowerCase();
    const headers = {
      'content-type': TYPES[ext] || 'application/octet-stream',
      'cache-control': ext === '.html' ? 'no-cache' : (/\.(webp|woff2|svg|png|jpg)$/.test(ext) ? 'public, max-age=2592000' : 'public, max-age=3600'),
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'x-frame-options': 'SAMEORIGIN',
      'permissions-policy': 'camera=(), microphone=(), geolocation=()'
    };
    if (COMPRESS.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      headers['content-encoding'] = 'gzip'; headers['vary'] = 'Accept-Encoding';
      body = zlib.gzipSync(body);
    }
    res.writeHead(status || 200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  });
}

/* ---------------------------------------------------------------- Asistente
 * Si existe ANTHROPIC_API_KEY, /api/assistant responde con Claude usando el
 * catálogo de assets/js/data.js como contexto. Sin clave, devuelve
 * {enabled:false} y el chat usa sus respuestas locales.
 * Modelo configurable con ANTHROPIC_MODEL (por defecto claude-opus-5-6). */
const AI_MODEL = process.env.ANTHROPIC_MODEL || 'claude-opus-5-6';
let anthropic = null;
if (process.env.ANTHROPIC_API_KEY) {
  try { const Anthropic = require('@anthropic-ai/sdk'); anthropic = new Anthropic(); }
  catch (e) { console.warn('Asistente IA desactivado: falta @anthropic-ai/sdk (npm install).'); }
}

function loadCatalog() {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/js/data.js'), 'utf8'), sandbox);
  return sandbox.window.RAIZ_DATA;
}

function systemPrompt() {
  const D = loadCatalog(), C = D.CONFIG, sh = C.shipping;
  const products = D.PRODUCTS.map(p => [
    `- ${p.name} (url: /producto?id=${p.id}) · ${p.price} € · categoría ${p.category}`,
    `  Composición: ${p.composition.map(c => `${c.fiber} ${c.pct == null ? '' : c.pct + ' %'}${c.note ? ' [' + c.note + ']' : ''}`).join(', ')}`,
    `  Material: ${p.material} Diseño: ${p.design || ''}`,
    `  Certificaciones: ${(p.certs || []).map(id => (D.CERTS.find(c => c.id === id) || {}).name).join(', ')} `,
    `  Colores: ${p.colors.map(c => D.COLORS[c].name).join(', ')} · Tallas ${p.sizes.join('/')} · Stock: ${Object.entries(p.stock).map(([k, v]) => k + '=' + (v <= 0 ? 'agotada' : v <= 3 ? 'pocas' : 'sí')).join(' ')}`,
    `  ${p.isNew ? 'Novedad' : ''}${p.bestseller ? ' · más vendido' : ''}`,
    `  ${p.description}`
  ].join('\n')).join('\n');
  const sizes = D.SIZE_CHART.rows.map(r => `${r[0]}: pecho ${r[1]}, cintura ${r[2]}, cadera ${r[3]}, EU ${r[4]}`).join('; ');
  return `Eres el asistente de atención al cliente de Raíz, una tienda online española de ropa deportiva hecha con fibras naturales. Toda la ropa es UNA sola colección de lanzamiento (Colección 01): ninguna prenda es para un deporte concreto, todas sirven para cualquier entrenamiento (pilates, yoga, fuerza, correr...) y para el día a día. Responde en español, salvo que la persona escriba en inglés o el contexto diga que la web está en inglés: entonces responde en inglés. Tono cercano y breve (2 a 5 frases, o una lista corta). Usa **negrita** con moderación y enlaces markdown solo a rutas de esta web (/tienda, /guia-tallas, /envios, /contacto, /faq, /nosotros, /carrito o la url de cada producto).

Reglas:
- Usa SOLO los datos de abajo. Si algo no está o está marcado como pendiente, dilo claramente; no inventes plazos, políticas, datos de empresa, descuentos ni porcentajes.
- Cuando recomiendes un producto, escribe su nombre exacto (por ejemplo "Leggings deportivos RAÍZ") para que la web muestre su tarjeta.
- No clasifiques las prendas por deporte ni digas que una es «para yoga» u otra «para pilates»; si preguntan por un deporte, explica que cualquier prenda sirve.
- Todas las prendas tienen certificación GOTS (Global Organic Textile Standard) y OEKO-TEX® STANDARD 100. No des números de licencia.
- La pasarela de pago no está conectada: todavía no se pueden completar compras.
- No des consejos médicos. Si preguntan por algo ajeno a la tienda, redirige con amabilidad.

Empresa: ${C.company.name}, ${C.company.legalForm}, ${C.company.founders}, sede inicial en ${C.company.city}. Email, teléfono, NIF y dirección: pendientes.
Envíos: estándar ${sh.standard} € (2 a 4 días laborables), gratis desde ${sh.freeFrom} €, exprés ${sh.express} € (24 a 48 horas laborables), solo España peninsular. Devoluciones: 30 días naturales, prenda sin usar y con etiquetas; cambio de talla gratis una vez por pedido; devolución 4,95 € descontados del reembolso; reembolso por el mismo método de pago en máximo 14 días; se solicita desde el formulario de contacto (asunto «Devoluciones»). Cuidados: lavar del revés a 30 °C sin suavizante, secar al aire, sin secadora ni lejía, no planchar el logotipo. Atención al cliente: lunes a viernes de 9:00 a 18:00, respuesta en 24-48 h laborables, por el formulario de contacto. Pedidos: se pueden modificar o cancelar en las 2 horas siguientes. No hace falta cuenta para comprar.
Guía de tallas (provisional, cm): ${sizes}.
Packaging: ${D.PACKAGING_NOTE} Bolsa de bioplástico vegetal y papel reciclado.

Catálogo:
${products}`;
}

function readJson(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0, chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

const hits = new Map();
function rateLimited(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 60000);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 20;
}

function json(res, status, obj) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(JSON.stringify(obj));
}

async function assistant(req, res) {
  if (req.method === 'GET') return json(res, 200, { enabled: !!anthropic });
  if (req.method !== 'POST') return json(res, 405, { error: 'method' });
  if (!anthropic) return json(res, 503, { error: 'disabled' });
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  if (rateLimited(ip)) return json(res, 429, { error: 'rate' });
  let body;
  try { body = await readJson(req, 32 * 1024); } catch (e) { return json(res, 400, { error: 'body' }); }
  const messages = (Array.isArray(body.messages) ? body.messages : [])
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-12).map(m => ({ role: m.role, content: m.content.slice(0, 1500) }));
  while (messages.length && messages[0].role !== 'user') messages.shift();
  if (!messages.length || messages[messages.length - 1].role !== 'user') return json(res, 400, { error: 'messages' });
  if (typeof body.context === 'string' && body.context) {
    messages[messages.length - 1] = { role: 'user', content: `${messages[messages.length - 1].content}\n\n(Contexto de la web: ${body.context.slice(0, 300)})` };
  }
  try {
    const response = await anthropic.beta.messages.create({
      model: AI_MODEL,
      max_tokens: 2000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      system: [{ type: 'text', text: systemPrompt(), cache_control: { type: 'ephemeral' } }],
      messages
    });
    if (response.stop_reason === 'refusal') return json(res, 200, { reply: 'Eso no puedo responderlo. ¿Te ayudo con tallas, materiales o envíos?' });
    const reply = response.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
    if (!reply) return json(res, 502, { error: 'empty' });
    return json(res, 200, { reply });
  } catch (e) {
    console.error('Asistente IA:', e.status || '', e.message);
    return json(res, 502, { error: 'upstream' });
  }
}

/* -------------------------------------------------------------- Newsletter
 * Si existen BREVO_API_KEY y BREVO_LIST_ID, guarda el email en esa lista de
 * Brevo. Sin ellas responde {enabled:false} y la web avisa de que no se ha
 * guardado (no se almacena nada en este servidor). */
async function newsletter(req, res) {
  const key = process.env.BREVO_API_KEY, list = Number(process.env.BREVO_LIST_ID);
  if (req.method === 'GET') return json(res, 200, { enabled: !!(key && list) });
  if (req.method !== 'POST') return json(res, 405, { error: 'method' });
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  if (rateLimited('nl:' + ip)) return json(res, 429, { error: 'rate' });
  let body;
  try { body = await readJson(req, 4 * 1024); } catch (e) { return json(res, 400, { error: 'body' }); }
  const email = String(body.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) return json(res, 400, { error: 'email' });
  if (body.consent !== true) return json(res, 400, { error: 'consent' });
  if (!(key && list)) return json(res, 200, { ok: false, enabled: false });
  try {
    const r = await fetch('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ email, listIds: [list], updateEnabled: true, attributes: { SOURCE: 'web', LANG: body.lang === 'en' ? 'en' : 'es' } })
    });
    if (r.ok || r.status === 204) return json(res, 200, { ok: true });
    console.error('Newsletter Brevo:', r.status, (await r.text()).slice(0, 200));
    return json(res, 502, { error: 'upstream' });
  } catch (e) {
    console.error('Newsletter:', e.message);
    return json(res, 502, { error: 'upstream' });
  }
}

http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400); return res.end(); }
  if (rel === '/api/assistant') return assistant(req, res);
  if (rel === '/api/newsletter') return newsletter(req, res);
  if (PRIVATE.test(rel)) return send(req, res, path.join(ROOT, '404.html'), 404);
  if (rel.endsWith('/')) rel += 'index.html';
  else if (!path.extname(rel)) rel += '.html';
  const file = path.join(ROOT, path.normalize(rel));
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end('Forbidden'); }
  send(req, res, file);
}).listen(PORT, () => console.log(`Raíz en :${PORT} · asistente IA ${anthropic ? 'activo (' + AI_MODEL + ')' : 'local (sin ANTHROPIC_API_KEY)'}`));
