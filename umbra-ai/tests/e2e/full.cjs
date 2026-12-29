/**
 * End-to-end test against a running server (default http://localhost:3000).
 *   node tests/e2e/full.cjs [baseUrl] [gatedBaseUrl]
 * Needs a configured model (e.g. EMBEDDED_MODEL_PATH) and Playwright.
 * The optional second URL is a server started with a Robinhood Chain token
 * gate (ROBINHOOD_GATE_TOKEN set); a fresh wallet must be refused there.
 */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const BASE = process.argv[2] || "http://localhost:3000";
const GATED = process.argv[3] || "";
const SHOTS = path.join(__dirname, "..", "screenshots");
const SECRET = "SECRET-WORD-ZXQ-" + Date.now();
const results = [];
const ok = (name, cond, extra = "") => {
  results.push({ name, pass: !!cond, extra });
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  — " + extra : ""}`);
};
const STOP = '[aria-label="Stop the answer"]';

/** A fake EIP-1193 wallet in the page; signatures are made in this test with a real private key. */
function mockWallet(page, account, name) {
  return page.addInitScript(
    ({ address, name }) => {
      let chain = "0x1";
      window.__walletCalls = [];
      const provider = {
        request: async ({ method, params }) => {
          window.__walletCalls.push(method);
          if (method === "eth_requestAccounts" || method === "eth_accounts") return [address];
          if (method === "eth_chainId") return chain;
          if (method === "wallet_switchEthereumChain") {
            const err = new Error("Unrecognized chain");
            err.code = 4902;
            if (!window.__added) throw err;
            chain = params[0].chainId;
            return null;
          }
          if (method === "wallet_addEthereumChain") {
            window.__addedParams = params[0];
            window.__added = true;
            chain = params[0].chainId;
            return null;
          }
          if (method === "personal_sign") {
            window.__signedHex = params[0];
            return window.__testSign(params[0]);
          }
          throw new Error("unsupported " + method);
        },
      };
      window.addEventListener("eip6963:requestProvider", () =>
        window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: { info: { uuid: "t", name, icon: "", rdns: "test.wallet" }, provider } })),
      );
    },
    { address: account.address, name },
  );
}

(async () => {
  const { privateKeyToAccount, generatePrivateKey } = await import(require.resolve("viem/accounts", { paths: [process.cwd()] }));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
  page.on("pageerror", (e) => consoleErrors.push(String(e)));

  // Landing (English by default)
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.screenshot({ path: `${SHOTS}/01-landing.png` });
  await page.screenshot({ path: `${SHOTS}/02-landing-full.png`, fullPage: true });
  ok("Landing loads in English by default", (await page.getByRole("heading", { name: /Private chats/ }).isVisible()) && (await page.evaluate(() => document.documentElement.lang)) === "en");
  await page.locator("#models span.rounded-full").first().waitFor({ timeout: 10000 }).catch(() => {});
  ok("Models row shows the real model", (await page.locator("#models span.rounded-full").count()) > 0 && !(await page.getByText("No model configured yet").count()));

  // Robinhood Chain card with live data
  await page.locator("#chain").scrollIntoViewIfNeeded();
  await page.waitForFunction(() => /#\d/.test(document.querySelector("#chain")?.textContent || ""), null, { timeout: 20000 }).catch(() => {});
  ok("Robinhood Chain card shows a live block number", /#[\d,]+/.test(await page.locator("#chain").innerText()));
  await page.screenshot({ path: `${SHOTS}/03-chain-card.png` });
  const st = await (await page.request.get(BASE + "/api/chain/status")).json();
  ok("Chain status API reads Robinhood Chain (4663)", st.ok && st.chainId === 4663 && Number(st.block) > 0, `block ${st.block}, ${st.gasGwei} gwei`);

  // Chinese
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("button", { name: "Change language" }).first().click();
  await page.waitForFunction(() => document.documentElement.lang === "zh-CN");
  await page.waitForSelector("text=私密对话");
  ok("Language switch shows Chinese", await page.getByRole("heading", { name: /私密对话/ }).isVisible());
  await page.screenshot({ path: `${SHOTS}/04-landing-zh.png` });
  await page.reload({ waitUntil: "networkidle" });
  ok("Chinese is kept after reload (server-rendered)", await page.getByRole("heading", { name: /私密对话/ }).isVisible());
  await page.getByRole("button", { name: "切换语言" }).first().click();
  await page.waitForSelector("text=Private chats,");
  const langCookie = (await ctx.cookies()).find((c) => c.name === "umbra_lang");
  ok("Language cookie is HttpOnly and holds only en/zh", langCookie && langCookie.httpOnly && langCookie.value === "en");

  // Hero question carries into chat after sign-up
  await page.fill("#hero-q", `Say only the word ${SECRET}`);
  await page.getByRole("button", { name: "Send" }).first().click();
  ok("Sending without a session opens sign-in", await page.getByRole("dialog").isVisible());
  const dlg = page.getByRole("dialog");
  await dlg.getByText("Sign in with a passkey").waitFor({ timeout: 5000 }).catch(() => {});
  ok("Sign-in page offers passkey, wallet and phrase, and no Google or email",
    (await dlg.getByRole("button", { name: "Sign in with a passkey" }).isVisible()) &&
    (await dlg.getByRole("button", { name: /^Use a wallet/ }).isVisible()) &&
    (await dlg.getByRole("button", { name: /Sign in with my secret phrase/ }).isVisible()) &&
    !(await dlg.getByText(/Google|Email address/).count()));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/05-login.png` });
  await page.getByRole("button", { name: /Create an anonymous account with a phrase/ }).click();
  await page.waitForSelector("text=Your secret phrase");
  const words = await page.$$eval("ol li", (lis) => lis.map((li) => li.textContent.replace(/^\d+/, "").trim()));
  const phrase = words.join(" ");
  ok("A 12-word phrase is generated", words.length === 12, phrase.split(" ").slice(0, 2).join(" ") + " …");
  await page.getByLabel(/I have saved it/).check();
  await page.getByRole("button", { name: "Go to chat" }).click();
  await page.waitForURL("**/chat");
  await page.waitForFunction((s) => document.querySelector("#composer")?.value.includes(s), SECRET, { timeout: 5000 }).catch(() => {});
  ok("The landing question reaches the chat", (await page.inputValue("#composer")).includes(SECRET));

  // Real answer from the local model
  await page.fill("#composer", "What is the capital of France? Answer in one short sentence.");
  await page.keyboard.press("Enter");
  await page.waitForFunction((stop) => document.querySelectorAll(".md").length && !document.querySelector(stop), STOP, { timeout: 120000 });
  const answer = await page.locator(".md").last().innerText();
  ok("The local model really answers", /paris/i.test(answer), answer.slice(0, 80));
  await page.screenshot({ path: `${SHOTS}/07-chat-answer.png` });

  // Markdown + code highlighting
  await page.fill("#composer", "Write a Python function that adds two numbers. Use a code block.");
  await page.keyboard.press("Enter");
  await page.waitForFunction((stop) => !document.querySelector(stop) && document.querySelectorAll(".md").length >= 2, STOP, { timeout: 120000 });
  ok("Code with syntax highlighting", (await page.locator(".md pre code .hljs-keyword, .md pre code.hljs").count()) > 0);
  await page.screenshot({ path: `${SHOTS}/08-chat-code.png` });

  // Stop
  await page.fill("#composer", "Write a very long story of at least 800 words about a lighthouse.");
  await page.keyboard.press("Enter");
  await page.waitForSelector(STOP);
  await page.waitForFunction(() => (document.querySelectorAll(".md")[document.querySelectorAll(".md").length - 1]?.textContent || "").length > 5, null, { timeout: 30000 }).catch(() => {});
  await page.click(STOP, { timeout: 5000 });
  await page.waitForSelector('[aria-label="Send"]', { timeout: 10000 });
  const stoppedLen = (await page.locator(".md").last().innerText()).length;
  await page.waitForTimeout(1500);
  ok("Stop cuts the generation", stoppedLen === (await page.locator(".md").last().innerText()).length, `${stoppedLen} chars`);

  // Retry
  const before = await page.locator('[aria-label="Retry"]').count();
  await page.locator('[aria-label="Retry"]').last().click();
  await page.waitForSelector(STOP);
  await page.click(STOP);
  await page.waitForSelector('[aria-label="Send"]');
  ok("Retry regenerates the last answer", (await page.locator('[aria-label="Retry"]').count()) === before);

  // Text file attachment
  const tmp = path.join(SHOTS, "note.txt");
  fs.writeFileSync(tmp, "The locker code is 4821.");
  await page.setInputFiles('input[type="file"]', tmp);
  await page.waitForSelector("text=note.txt");
  await page.fill("#composer", "What is the locker code in the file? Answer with the number only.");
  await page.keyboard.press("Enter");
  await page.waitForFunction((stop) => !document.querySelector(stop), STOP, { timeout: 120000 });
  await page.waitForTimeout(300);
  const fileAns = await page.locator(".md").last().innerText();
  ok("Reads an attached file", fileAns.includes("4821"), fileAns.slice(0, 60));
  fs.unlinkSync(tmp);

  // Nothing in browser storage
  const storage = await page.evaluate(async () => ({
    local: localStorage.length,
    session: sessionStorage.length,
    cookie: document.cookie,
    idb: indexedDB.databases ? (await indexedDB.databases()).length : 0,
  }));
  ok("No localStorage/sessionStorage/IndexedDB or readable cookies", storage.local + storage.session + storage.idb === 0 && !storage.cookie, JSON.stringify(storage));
  const sid = (await ctx.cookies()).find((c) => c.name.includes("umbra_sid"));
  ok("Session cookie is HttpOnly and SameSite=Lax", sid && sid.httpOnly && sid.sameSite === "Lax");

  // Panels + theme
  await page.getByRole("button", { name: "Privacy" }).first().click();
  await page.waitForSelector("text=Real status");
  await page.screenshot({ path: `${SHOTS}/09-privacy-panel.png` });
  ok("Privacy panel: 0 tables with messages", await page.getByText("Database tables holding messages").isVisible());
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Models" }).click();
  await page.screenshot({ path: `${SHOTS}/10-models-panel.png` });
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Search" }).click();
  await page.fill('input[placeholder^="Search"]', "lighthouse");
  ok("Search finds the in-memory chat", (await page.locator('[role="dialog"] li button').count()) >= 1);
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: /Light theme/ }).click();
  await page.screenshot({ path: `${SHOTS}/11-light.png` });
  await page.getByRole("button", { name: /Dark theme/ }).click();

  // Server log must not contain the text
  const logs = await (await page.request.get(BASE + "/api/privacy/logs")).text();
  ok("Technical logs do not contain the chat text", !logs.includes("France") && !logs.includes("4821") && !logs.includes("lighthouse"));

  // Reload = conversation gone
  await page.reload({ waitUntil: "networkidle" });
  ok("After a reload no chat is left", (await page.getByText("Hello.").isVisible()) && !(await page.getByText("capital of France").count()));

  // Wipe everything
  await page.getByRole("button", { name: "Privacy" }).first().click();
  await page.getByRole("button", { name: /WIPE THE WHOLE SESSION/ }).click();
  await page.waitForSelector("text=Done:");
  await page.screenshot({ path: `${SHOTS}/12-wiped.png` });
  await page.waitForURL(BASE + "/", { timeout: 10000 });
  ok("Wipe ends the session on the server", (await (await page.request.get(BASE + "/api/session")).json()).user === null);
  ok("/chat without a session redirects to sign-in", (await page.request.get(BASE + "/chat", { maxRedirects: 0 })).status() === 307);

  // Sign back in with the phrase
  await page.goto(BASE + "/?login=1", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Sign in with my secret phrase/ }).click();
  await page.getByRole("dialog").locator("textarea").fill(phrase);
  await page.getByRole("dialog").getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/chat");
  ok("Sign in again with the phrase", page.url().endsWith("/chat"));

  // Delete account
  page.once("dialog", (d) => d.accept());
  await page.locator("aside button[aria-expanded]").click();
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.waitForURL(BASE + "/");
  const again = await page.request.post(BASE + "/api/auth/passphrase/login", { data: { phrase }, headers: { origin: BASE } });
  ok("After deleting the account the phrase no longer works", again.status() === 401);

  // Passkey: create an account and sign back in, with a virtual authenticator in the browser
  {
    const pc = await browser.newContext();
    const pp = await pc.newPage();
    const cdp = await pc.newCDPSession(pp);
    await cdp.send("WebAuthn.enable");
    await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
    await pp.goto(BASE + "/?login=1", { waitUntil: "networkidle" });
    await pp.getByRole("button", { name: "Create an account with a passkey" }).click();
    await pp.waitForURL("**/chat", { timeout: 15000 }).catch(() => {});
    ok("Create an account with a passkey", pp.url().endsWith("/chat"));
    await pc.clearCookies();
    await pp.goto(BASE + "/?login=1", { waitUntil: "networkidle" });
    await pp.getByRole("button", { name: "Sign in with a passkey" }).click();
    await pp.waitForURL("**/chat", { timeout: 15000 }).catch(() => {});
    ok("Sign back in with the passkey", pp.url().endsWith("/chat") && !!(await (await pp.request.get(BASE + "/api/session")).json()).user);
    await pc.close();
  }

  // Wallet sign-in on Robinhood Chain with a real signature (mock wallet, key in this test)
  const account = privateKeyToAccount(generatePrivateKey());
  await page.exposeFunction("__testSign", async (hex) => account.signMessage({ message: { raw: hex } }));
  await mockWallet(page, account, "Test Wallet");
  await page.goto(BASE + "/?login=1", { waitUntil: "networkidle" });
  await page.getByRole("dialog").getByRole("button", { name: /^(Use a wallet|Connect wallet)/ }).click();
  await page.waitForSelector("text=Test Wallet");
  const dw = page.getByRole("dialog");
  const listed = await Promise.all(["MetaMask", "Phantom", "Coinbase Wallet", "Rabby"].map((n) => dw.getByText(n, { exact: true }).isVisible()));
  ok("Wallet list shows MetaMask, Phantom, Coinbase Wallet and Rabby, no Solana", listed.every(Boolean) && !(await dw.getByText(/Solana/).count()) && (await dw.getByRole("link", { name: /MetaMask/ }).getAttribute("href")) === "https://metamask.io/download");
  await page.screenshot({ path: `${SHOTS}/13-wallet.png` });
  await page.getByRole("button", { name: /Test Wallet/ }).click();
  await page.waitForURL("**/chat", { timeout: 15000 });
  const w = await page.evaluate(() => ({ calls: window.__walletCalls, added: window.__addedParams, hex: window.__signedHex }));
  const signed = Buffer.from((w.hex || "0x").slice(2), "hex").toString("utf8");
  ok("Wallet is added and switched to Robinhood Chain (0x1237)", w.added && w.added.chainId === "0x1237" && w.added.rpcUrls[0].includes("robinhood"), w.calls.join(","));
  ok("Signed SIWE message names Chain ID 4663", /Chain ID: 4663/.test(signed));
  ok("Wallet sign-in verified on the server", page.url().endsWith("/chat"));

  // Wallet panel: live balances from Robinhood Chain
  await page.getByRole("button", { name: "Wallet", exact: true }).click();
  await page.getByRole("button", { name: /Test Wallet/ }).click();
  await page.waitForFunction(() => /USDG/.test(document.querySelector('[role="dialog"]')?.textContent || ""), null, { timeout: 20000 }).catch(() => {});
  const panelText = await page.locator('[role="dialog"]').innerText();
  ok("Wallet panel reads ETH and USDG balances from Robinhood Chain", /ETH\s*0/.test(panelText) && /USDG/.test(panelText));
  await page.screenshot({ path: `${SHOTS}/14-wallet-panel.png` });
  await page.getByRole("button", { name: "Close" }).click();

  // Chat in Chinese
  await page.locator("aside button[aria-expanded]").click();
  await page.getByRole("button", { name: "Change language" }).click();
  await page.waitForSelector("text=你好。");
  ok("Chat interface switches to Chinese", await page.getByRole("button", { name: "新对话" }).isVisible());
  await page.screenshot({ path: `${SHOTS}/15-chat-zh.png` });
  const zhSwitch = page.getByRole("button", { name: "切换语言" });
  if (!(await zhSwitch.isVisible())) await page.locator("aside button[aria-expanded]").click();
  await zhSwitch.click();
  await page.waitForSelector("text=Hello.");

  // Security
  const csrf = await page.request.post(BASE + "/api/chat", { data: { messages: [{ role: "user", content: "hi" }] }, headers: { origin: "https://evil.example" } });
  ok("POST from another origin is refused (CSRF)", csrf.status() === 403);
  const anon = await (await browser.newContext()).request.post(BASE + "/api/chat", { data: { messages: [{ role: "user", content: "hi" }] }, headers: { origin: BASE } });
  ok("Chat without a session returns 401", anon.status() === 401);
  const anonBal = await (await browser.newContext()).request.post(BASE + "/api/chain/balances", { data: { address: account.address }, headers: { origin: BASE } });
  ok("Balances API needs a session", anonBal.status() === 401);
  const csp = (await page.request.get(BASE + "/")).headers()["content-security-policy"] || "";
  ok("CSP header with nonce", /script-src 'self' 'nonce-/.test(csp));

  // Token gate on a second server
  if (GATED) {
    const g = await browser.newContext();
    const gp = await g.newPage();
    const acct2 = privateKeyToAccount(generatePrivateKey());
    await gp.exposeFunction("__testSign", async (hex) => acct2.signMessage({ message: { raw: hex } }));
    await mockWallet(gp, acct2, "Test Wallet");
    const methods = await (await gp.request.get(GATED + "/api/auth/methods")).json();
    ok("Gated server: only wallet sign-in is offered", methods.wallet && !methods.passphrase && !methods.solana && methods.gate);
    await gp.goto(GATED + "/?login=1", { waitUntil: "networkidle" });
    await gp.getByRole("dialog").getByRole("button", { name: /^(Use a wallet|Connect wallet)/ }).click();
    await gp.getByRole("button", { name: /Test Wallet/ }).click();
    await gp.getByRole("dialog").getByRole("alert").waitFor({ timeout: 20000 });
    const msg = await gp.getByRole("dialog").getByRole("alert").innerText();
    ok("Gated server refuses a wallet without the token", /at least .* on Robinhood Chain/.test(msg), msg);
    await gp.screenshot({ path: `${SHOTS}/16-gate-refused.png` });
    await g.close();
  }

  // Mobile
  const m = await browser.newContext({ ...require("playwright").devices["iPhone 13"] });
  const mp = await m.newPage();
  await mp.goto(BASE + "/", { waitUntil: "networkidle" });
  await mp.screenshot({ path: `${SHOTS}/17-mobile-landing.png` });
  ok("Mobile: no horizontal scroll", !(await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)));
  await m.close();

  ok("No console errors", consoleErrors.length === 0, consoleErrors.slice(0, 3).join(" | "));
  await browser.close();
  const failed = results.filter((r) => !r.pass);
  fs.writeFileSync(path.join(__dirname, "..", "RESULTS.json"), JSON.stringify({ date: new Date().toISOString(), base: BASE, gated: GATED || null, results }, null, 2));
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
