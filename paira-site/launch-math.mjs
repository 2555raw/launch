// Launch price maths shared by the page and the contract tests.
// A launch price is "quote tokens per launched token". The contract takes its tick (as if the
// token were token0) and the pool's starting sqrtPriceX96 in the pool's own token order.

export const SUPPLY = 1_000_000_000;
export const TICK_SPACING = 200;
const LN_BASE = Math.log(1.0001);
const Q96 = 2 ** 96;

/** Tick for a starting market cap in USD, given the quote token's USD price. Rounded down to the spacing. */
export function launchTickFor(marketCapUsd, quoteUsd) {
  const price = marketCapUsd / SUPPLY / quoteUsd; // quote per token (both 18 decimals)
  const t = Math.floor(Math.log(price) / LN_BASE / TICK_SPACING) * TICK_SPACING;
  return Math.max(-887000, Math.min(887000, t));
}

/**
 * sqrtPriceX96 for the pool at the launch price. tokenIs0: whether the launched token sorts
 * before the quote token. The value is nudged just below the exact tick boundary when the token
 * is token0 and just above it when it is token1, so the whole supply sits on one side of the
 * price; the contract reverts if the pool ends up anywhere else.
 */
export function sqrtPriceX96For(launchTick, tokenIs0) {
  const poolTick = tokenIs0 ? launchTick : -launchTick;
  const exact = Math.exp((poolTick * LN_BASE) / 2) * Q96;
  const nudged = exact * (tokenIs0 ? 1 - 1e-9 : 1 + 1e-9);
  return BigInt(Math.floor(nudged));
}

/** Launch price in quote per token for a tick. */
export const priceAtTick = (tick) => Math.exp(tick * LN_BASE);

// CLI for the Foundry tests (vm.ffi): node launch-math.mjs sqrt <launchTick> <0|1>
if (typeof process !== "undefined" && process.argv?.[1]?.endsWith("launch-math.mjs")) {
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === "sqrt") process.stdout.write("0x" + sqrtPriceX96For(Number(a), b === "1").toString(16).padStart(64, "0"));
  if (cmd === "tick") process.stdout.write(String(launchTickFor(Number(a), Number(b))));
}
