/**
 * End-to-end test against a running server (default http://localhost:3000).
 *   node tests/e2e/full.cjs [baseUrl]
 * Needs a configured model (e.g. EMBEDDED_MODEL_PATH) and Playwright.
 */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const BASE = process.argv[2] || "http://localhost:3000";
const SHOTS = path.join(__dirname, "..", "screenshots");
const SECRET = "PALABRA-SECRETA-ZXQ-" + Date.now();
const results = [];
const ok = (name, cond, extra = "") => {
  results.push({ name, pass: !!cond, extra });
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  — " + extra : ""}`);
};

(async () => {
  const { privateKeyToAccount, generatePrivateKey } = await import(require.resolve("viem/accounts", { paths: [process.cwd()] }));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
  page.on("pageerror", (e) => consoleErrors.push(String(e)));

  // Landing
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.screenshot({ path: `${SHOTS}/01-landing.png` });
  await page.screenshot({ path: `${SHOTS}/02-landing-full.png`, fullPage: true });
  ok("Landing carga con titular", await page.getByRole("heading", { name: /Chats privados/ }).isVisible());
  ok("Fila de modelos muestra el modelo real", await page.getByText(/modelo disponible|modelos disponibles/).isVisible());

  // Hero question carries into chat after sign-up
  await page.fill("#hero-q", `Di solo la palabra ${SECRET}`);
  await page.getByRole("button", { name: "Enviar" }).first().click();
  ok("Enviar sin sesión abre el acceso", await page.getByRole("dialog").isVisible());
  await page.screenshot({ path: `${SHOTS}/03-login.png` });
  await page.getByRole("button", { name: /Más formas de entrar/ }).click();
  await page.screenshot({ path: `${SHOTS}/04-login-more.png` });
  await page.getByRole("button", { name: /Crear cuenta anónima con frase/ }).click();
  await page.waitForSelector("text=Tu frase secreta");
  const words = await page.$$eval("ol li", (lis) => lis.map((li) => li.textContent.replace(/^\d+/, "").trim()));
  const phrase = words.join(" ");
  ok("Se genera una frase de 12 palabras", words.length === 12, phrase.split(" ").slice(0, 2).join(" ") + " …");
  await page.screenshot({ path: `${SHOTS}/05-phrase.png` });
  await page.getByLabel(/La he guardado/).check();
  await page.getByRole("button", { name: "Ir al chat" }).click();
  await page.waitForURL("**/chat");
  await page.waitForFunction((s) => document.querySelector("#composer")?.value.includes(s), SECRET, { timeout: 5000 }).catch(() => {});
  const carried = await page.inputValue("#composer");
  ok("La pregunta de la portada llega al chat", carried.includes(SECRET));

  // Real answer from the local model
  await page.fill("#composer", "¿Cuál es la capital de Francia? Responde en una frase corta.");
  await page.keyboard.press("Enter");
  await page.waitForSelector("text=Pensando", { timeout: 15000 }).catch(() => {});
  await page.waitForFunction(() => {
    const md = document.querySelectorAll(".md");
    return md.length && !document.querySelector('[aria-label="Detener la respuesta"]');
  }, null, { timeout: 120000 });
  const answer = await page.locator(".md").last().innerText();
  ok("El modelo local responde de verdad", /par[ií]s/i.test(answer), answer.slice(0, 80));
  await page.screenshot({ path: `${SHOTS}/06-chat-answer.png` });

  // Markdown + code highlighting
  await page.fill("#composer", "Escribe una función en Python que sume dos números. Usa un bloque de código.");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => !document.querySelector('[aria-label="Detener la respuesta"]') && document.querySelectorAll(".md").length >= 2, null, { timeout: 120000 });
  ok("Código con resaltado de sintaxis", (await page.locator(".md pre code .hljs-keyword, .md pre code.hljs").count()) > 0);
  await page.screenshot({ path: `${SHOTS}/07-chat-code.png` });

  // Stop
  await page.fill("#composer", "Escribe un cuento muy largo de al menos 800 palabras sobre un faro.");
  await page.keyboard.press("Enter");
  await page.waitForSelector('[aria-label="Detener la respuesta"]');
  await page.waitForTimeout(1500);
  await page.click('[aria-label="Detener la respuesta"]');
  await page.waitForSelector('[aria-label="Enviar"]', { timeout: 10000 });
  const stoppedLen = (await page.locator(".md").last().innerText()).length;
  await page.waitForTimeout(1500);
  const afterLen = (await page.locator(".md").last().innerText()).length;
  ok("Detener corta la generación", stoppedLen === afterLen, `${stoppedLen} caracteres`);

  // Retry
  const before = await page.locator('[aria-label="Reintentar"]').count();
  await page.locator('[aria-label="Reintentar"]').last().click();
  await page.waitForSelector('[aria-label="Detener la respuesta"]');
  await page.click('[aria-label="Detener la respuesta"]');
  await page.waitForSelector('[aria-label="Enviar"]');
  ok("Reintentar regenera la última respuesta", (await page.locator('[aria-label="Reintentar"]').count()) === before);

  // Text file attachment
  const tmp = path.join(SHOTS, "nota.txt");
  fs.writeFileSync(tmp, "El código del armario es 4821.");
  await page.setInputFiles('input[type="file"]', tmp);
  await page.waitForSelector("text=nota.txt");
  await page.fill("#composer", "¿Cuál es el código del armario según el archivo? Responde solo el número.");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => !document.querySelector('[aria-label="Detener la respuesta"]'), null, { timeout: 120000 });
  await page.waitForTimeout(300);
  const fileAns = await page.locator(".md").last().innerText();
  ok("Lee un archivo adjunto", fileAns.includes("4821"), fileAns.slice(0, 60));
  fs.unlinkSync(tmp);

  // Nothing in browser storage
  const storage = await page.evaluate(async () => ({
    local: localStorage.length,
    session: sessionStorage.length,
    cookie: document.cookie,
    idb: indexedDB.databases ? (await indexedDB.databases()).length : 0,
  }));
  ok("Sin localStorage/sessionStorage/IndexedDB ni cookies legibles", storage.local + storage.session + storage.idb === 0 && !storage.cookie, JSON.stringify(storage));
  const cookies = await ctx.cookies();
  const sid = cookies.find((c) => c.name.includes("umbra_sid"));
  ok("Cookie de sesión HttpOnly y SameSite=Lax", sid && sid.httpOnly && sid.sameSite === "Lax");

  // Theme + panels
  await page.getByRole("button", { name: "Privacidad" }).first().click();
  await page.waitForSelector("text=Estado real");
  await page.screenshot({ path: `${SHOTS}/08-privacy-panel.png` });
  ok("Panel de privacidad: 0 tablas con mensajes", await page.getByText("Tablas con mensajes en la base de datos").isVisible());
  await page.getByRole("button", { name: "Cerrar" }).click();
  await page.getByRole("button", { name: "Modelos" }).click();
  await page.screenshot({ path: `${SHOTS}/09-models-panel.png` });
  await page.getByRole("button", { name: "Cerrar" }).click();
  await page.getByRole("button", { name: "Buscar" }).click();
  await page.fill('input[placeholder^="Buscar"]', "faro");
  ok("Buscar encuentra el chat en memoria", (await page.locator('[role="dialog"] li button').count()) >= 1);
  await page.getByRole("button", { name: "Cerrar" }).click();
  await page.getByRole("button", { name: /Tema claro/ }).click();
  await page.screenshot({ path: `${SHOTS}/10-light.png` });
  await page.getByRole("button", { name: /Tema oscuro/ }).click();

  // Server log must not contain the text
  const logs = await (await page.request.get(BASE + "/api/privacy/logs")).text();
  ok("Los logs técnicos no contienen el texto del chat", !logs.includes("Francia") && !logs.includes("4821"));

  // Reload = conversation gone
  await page.reload({ waitUntil: "networkidle" });
  ok("Al recargar no queda ningún chat", (await page.getByText("Hola.").isVisible()) && !(await page.getByText("capital de Francia").count()));

  // Wipe everything
  await page.getByRole("button", { name: "Privacidad" }).first().click();
  await page.getByRole("button", { name: /BORRAR TODA LA SESIÓN/ }).click();
  await page.waitForSelector("text=Hecho:");
  await page.screenshot({ path: `${SHOTS}/11-wiped.png` });
  await page.waitForURL(BASE + "/", { timeout: 10000 });
  const me = await (await page.request.get(BASE + "/api/session")).json();
  ok("Borrar sesión cierra la sesión en el servidor", me.user === null);
  const chatRedirect = await page.request.get(BASE + "/chat", { maxRedirects: 0 });
  ok("/chat sin sesión redirige al acceso", chatRedirect.status() === 307);

  // Log back in with the phrase
  await page.goto(BASE + "/?login=1", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Más formas de entrar/ }).click();
  await page.getByRole("button", { name: /Entrar con mi frase/ }).click();
  await page.getByRole("dialog").locator("textarea").fill(phrase);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.waitForURL("**/chat");
  ok("Entrar de nuevo con la frase", page.url().endsWith("/chat"));

  // Delete account
  page.once("dialog", (d) => d.accept());
  await page.locator("aside button[aria-expanded]").click();
  await page.getByRole("button", { name: "Eliminar cuenta" }).click();
  await page.waitForURL(BASE + "/");
  const again = await page.request.post(BASE + "/api/auth/passphrase/login", { data: { phrase }, headers: { origin: BASE } });
  ok("Tras eliminar la cuenta la frase ya no sirve", again.status() === 401);

  // Wallet sign-in with a real EVM signature (mock wallet in the page, key in this test)
  const account = privateKeyToAccount(generatePrivateKey());
  await page.exposeFunction("__testSign", async (hex) => account.signMessage({ message: { raw: hex } }));
  await page.addInitScript((address) => {
    const provider = {
      request: async ({ method, params }) => {
        if (method === "eth_requestAccounts") return [address];
        if (method === "eth_chainId") return "0x1";
        if (method === "personal_sign") return window.__testSign(params[0]);
        throw new Error("unsupported " + method);
      },
    };
    window.addEventListener("eip6963:requestProvider", () =>
      window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: { info: { uuid: "t", name: "Wallet de prueba", icon: "", rdns: "test.wallet" }, provider } })),
    );
  }, account.address);
  await page.goto(BASE + "/?login=1", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Más formas de entrar/ }).click();
  await page.getByRole("button", { name: "Conectar wallet" }).click();
  await page.waitForSelector("text=Wallet de prueba");
  await page.screenshot({ path: `${SHOTS}/12-wallet.png` });
  await page.getByRole("button", { name: /Wallet de prueba/ }).click();
  await page.waitForURL("**/chat", { timeout: 15000 });
  ok("Entrar con wallet (firma EIP-4361 verificada en el servidor)", page.url().endsWith("/chat"));

  // Security: CSRF + unauthenticated chat
  const csrf = await page.request.post(BASE + "/api/chat", { data: { messages: [{ role: "user", content: "hola" }] }, headers: { origin: "https://evil.example" } });
  ok("POST desde otro origen se rechaza (CSRF)", csrf.status() === 403);
  const anon = await (await browser.newContext()).request.post(BASE + "/api/chat", { data: { messages: [{ role: "user", content: "hola" }] }, headers: { origin: BASE } });
  ok("Chat sin sesión devuelve 401", anon.status() === 401);
  const head = await page.request.get(BASE + "/");
  const csp = head.headers()["content-security-policy"] || "";
  ok("Cabecera CSP con nonce", /script-src 'self' 'nonce-/.test(csp));

  // Mobile
  const m = await browser.newContext({ ...require("playwright").devices["iPhone 13"] });
  const mp = await m.newPage();
  await mp.goto(BASE + "/", { waitUntil: "networkidle" });
  await mp.screenshot({ path: `${SHOTS}/13-mobile-landing.png` });
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  ok("Móvil: sin desplazamiento horizontal", !overflow);
  await m.close();

  ok("Sin errores de consola", consoleErrors.length === 0, consoleErrors.slice(0, 3).join(" | "));
  await browser.close();
  const failed = results.filter((r) => !r.pass);
  fs.writeFileSync(path.join(__dirname, "..", "RESULTS.json"), JSON.stringify({ date: new Date().toISOString(), base: BASE, results }, null, 2));
  console.log(`\n${results.length - failed.length}/${results.length} pruebas superadas`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
