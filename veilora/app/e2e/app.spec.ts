import { test, expect, type Page } from '@playwright/test';
import { installWallet } from './wallet';

// Hardhat/Anvil public default account 1: known to everyone, so never fund it. These tests send no transactions.
const TEST_KEY = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d';

async function connect(page: Page) {
  // wagmi reconnects on its own when the provider already reports accounts; click only if needed.
  const connected = page.getByTestId('wallet-connected');
  await page.waitForTimeout(1500);
  if (await connected.isVisible()) return;
  await connect(page);
  await expect(connected).toBeVisible();
}

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

test('landing renders in all three languages without errors or overflow', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.locator('h1')).toBeVisible();
  for (const [code, htmlLang, word] of [['zh', 'zh-Hans', '隐私'], ['es', 'es', 'privad'], ['en', 'en', 'rivate']] as const) {
    await page.getByTestId('lang-button').click();
    await page.getByTestId(`lang-${code}`).click();
    await expect(page.locator('html')).toHaveAttribute('lang', htmlLang);
    await expect(page.locator('body')).toContainText(word);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `horizontal overflow in ${code}`).toBeLessThanOrEqual(0);
  }
  // The language choice survives a reload.
  await page.getByTestId('lang-button').click();
  await page.getByTestId('lang-zh').click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  expect(errors).toEqual([]);
});

test('the live RAILGUN fee on the landing comes from the chain', async ({ page }) => {
  await page.goto('/');
  // 0.25% is what the RAILGUN proxy on BNB Chain returns today; the page must show a number, not a placeholder.
  await expect(page.getByTestId('fee-line')).toContainText('%', { timeout: 60_000 });
});

test('app: the privacy engine starts under the production CSP', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/app');
  await expect(page.getByTestId('engine-status')).toHaveAttribute('data-state', 'ready', { timeout: 90_000 });
  expect(errors.filter((e) => /Content Security Policy|CSP|wasm/i.test(e))).toEqual([]);
});

test('app: every page opens and gates ask for a wallet', async ({ page, isMobile }) => {
  const errors = watchErrors(page);
  await page.goto('/app');
  for (const path of ['deposit', 'trade', 'withdraw', 'activity', 'agent', 'settings']) {
    await page.goto(`/app/${path}`);
    await expect(page.locator('h1')).toBeVisible();
    if (path !== 'settings') await expect(page.getByTestId('gate-connect')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `overflow on ${path}`).toBeLessThanOrEqual(0);
  }
  if (isMobile) {
    await page.getByTestId('menu').click();
    await expect(page.locator('.side')).toHaveClass(/is-open/);
  }
  expect(errors).toEqual([]);
});

test('wallet: connect, wrong-network gate, switch, and agent not deployed', async ({ page }) => {
  const errors = watchErrors(page);
  const w = await installWallet(page, TEST_KEY, 97);
  await page.goto('/app/deposit');
  await connect(page);
  await expect(page.getByTestId('wallet-connected')).toContainText(w.address.slice(2, 6));
  // Deposits are on BNB Smart Chain (56); the test wallet starts on testnet, so the gate asks to switch.
  await expect(page.getByTestId('gate-switch')).toBeVisible();
  await page.getByTestId('gate-switch').click();
  await expect(page.getByTestId('gate-switch')).toHaveCount(0);
  // Without a private account the gate offers to open one; nothing is signed until the user clicks.
  await expect(page.getByTestId('account-new')).toBeVisible();
  expect(w.signed).toEqual([]);
  // With no factory configured the page says so instead of faking one.
  // A reload re-installs the test wallet on testnet; the agent vault is on BNB Smart Chain, so it asks to switch.
  await page.goto('/app/agent');
  await page.getByTestId('gate-switch').click();
  await expect(page.getByTestId('agent-not-deployed')).toBeVisible();
  // History without an API key: an honest "unavailable", not an empty list pretending to be real.
  await page.goto('/app/activity');
  await expect(page.getByTestId('history-unavailable')).toBeVisible();
  expect(errors).toEqual([]);
});

test('private account: same signature twice opens the same 0zk address', async ({ page }) => {
  test.slow();
  const w = await installWallet(page, TEST_KEY, 56);
  await page.goto('/app');
  await connect(page);
  await expect(page.getByTestId('engine-status')).toHaveAttribute('data-state', 'ready', { timeout: 90_000 });
  await page.getByTestId('account-new').click();
  await page.getByTestId('open-account').click();
  await expect(page.getByTestId('railgun-address')).toContainText('0zk', { timeout: 90_000 });
  const first = await page.getByTestId('railgun-address').getAttribute('title');
  // The wallet signed the derivation message twice (determinism check) and nothing else.
  expect(w.signed.length).toBe(2);
  expect(new Set(w.signed).size).toBe(1);
  // Same wallet, browser storage cleared: restoring gives the same private address from the signature alone.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await connect(page);
  await page.getByTestId('account-restore').click();
  await page.getByTestId('open-account').click();
  await expect(page.getByTestId('railgun-address')).toHaveAttribute('title', first!, { timeout: 90_000 });
});
