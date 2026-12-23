// Everything the site needs to know about its brand and the chain, in one place.
// To rename the launchpad, change BRAND and TICKER here.
export const BRAND = "Zelly";
export const TICKER = "ZELLY";
export const TAGLINE = "The private launchpad paired with $ZEC.";
export const SUBLINE = "Launch your token, trade against Zcash, keep your wallet to yourself.";

export const RAYDIUM_DEFAULT_PLATFORM = "4Bu96XjU84XjPDSpveTVf6LYGCkfW5FK7SNkREWcEfV4";
export const PLATFORM_ID = process.env.NEXT_PUBLIC_PLATFORM_ID || RAYDIUM_DEFAULT_PLATFORM;
export const HAS_OWN_PLATFORM = !!process.env.NEXT_PUBLIC_PLATFORM_ID;

// Raydium LaunchLab's constant-product config that pairs coins with ZEC on Solana.
export const ZEC_CONFIG_ID = "E2fd24QycuwszEK8WyU8CgtCfp5bUkTMenUthzgShJxA";
export const ZEC_MINT = "A7bdiYdS5GjqGFtxf17ppRHtDKPkkRqbKtR27dxvQXaS";
export const ZEC_DECIMALS = 8;
export const WSOL_MINT = "So11111111111111111111111111111111111111112";

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://zelly.fun";
export const TOKEN_MINT = process.env.NEXT_PUBLIC_TOKEN_MINT || "9eMR7ybUdrpL5khAN7byGUYbJcE1JVVWcSmsXxWBpump";
export const X_HANDLE = "zellyfun";

// Curve of every Zelly coin.
export const SUPPLY = 1_000_000_000;
export const SOLD_ON_CURVE = 793_100_000;
export const GRADUATE_AT_ZEC = 12;

// Fees of the Zelly platform, as set by scripts/create-platform.mjs (parts per million).
export const PLATFORM_FEE_PPM = 10_000; // 1%
export const CREATOR_FEE_PPM = 5_000; // 0.5%
export const RAYDIUM_FEE_PPM = 2_500; // 0.25%

// Launching costs network rent only, paid in SOL.
export const LAUNCH_RENT_SOL = 0.025;

export const LAUNCH_API = "https://launch-mint-v1.raydium.io";

// NEAR Intents 1Click: moves ZEC between Zcash and Solana.
export const INTENTS_API = "https://1click.chaindefuser.com/v0";
export const ASSET_ZEC_ZCASH = "nep141:zec.omft.near";
export const ASSET_ZEC_SOLANA = `1cs_v1:sol:spl:${ZEC_MINT}`;
export const ASSET_SOL = "nep141:sol.omft.near";
