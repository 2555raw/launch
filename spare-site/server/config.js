// Everything the server reads from the environment, in one place.
// Nothing here has a secret default: a feature whose key is missing stays off, and /api/config says so.

import { isTAddress } from './zaddr.js';

const env = process.env;
const addr = v => (/^0x[0-9a-fA-F]{40}$/.test(v || '') ? v : '');

export const config = {
  port: Number(env.PORT) || 8080,
  databaseUrl: env.DATABASE_URL || '',
  // wallet that receives top-ups; credits are only added for transfers to this address
  treasury: addr(env.TREASURY_ADDRESS),
  bscRpcUrl: env.BSC_RPC_URL || 'https://bsc-dataseed.bnbchain.org',
  falKey: env.FAL_KEY || '',
  // only tests change this, to point at a stand-in for fal.ai
  falQueueUrl: env.FAL_QUEUE_URL || 'https://queue.fal.run',
  figxiToken: addr(env.FIGXI_CA),
  // holders with at least this many $FIGXI get the daily free quota
  holderMin: Number(env.FIGXI_HOLDER_MIN) || 1000,
  freePerDay: { image: Number(env.FREE_IMAGES_PER_DAY) || 50, video: Number(env.FREE_VIDEOS_PER_DAY) || 2 },
  // Zcash: a transparent t1 address that receives ZEC top-ups (its keys stay in your wallet)
  zecAddress: isTAddress(env.ZEC_ADDRESS) ? env.ZEC_ADDRESS : '',
  zecConfirmations: Number(env.ZEC_CONFIRMATIONS) || 5,
  zecExplorer: env.ZEC_EXPLORER_URL || 'https://api.blockchair.com',
  blockchairKey: env.BLOCKCHAIR_KEY || '',
  zecScanMs: Number(env.ZEC_SCAN_MS) || 60000,
  minDepositUsd: Number(env.MIN_DEPOSIT_USD) || 1,
  confirmations: Number(env.DEPOSIT_CONFIRMATIONS) || 5,
  // the host names a sign-in message may name; the request's own host is always accepted
  siteHosts: (env.SITE_HOSTS || 'figxi.run').split(',').map(s => s.trim()).filter(Boolean),
  sessionDays: 30,
};

export const features = () => ({
  accounts: Boolean(config.databaseUrl),
  deposits: Boolean(config.databaseUrl && config.treasury),
  zec: Boolean(config.databaseUrl && config.zecAddress),
  outputs: Boolean(config.databaseUrl && config.falKey),
  holderPerks: Boolean(config.databaseUrl && config.figxiToken),
});
