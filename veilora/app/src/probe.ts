// Development check, not part of the product: starts the RAILGUN engine on BNB Chain in this tab,
// derives an account from a throwaway key's signature, and reports what happened.
import { Wallet, JsonRpcProvider } from 'ethers';
import { ensureEngine, getEngineStatus, getScanProgress, subscribeEngine } from './railgun/engine';
import { openPrivateAccount } from './railgun/account';
import { env } from './config/env';

const out = document.getElementById('out')!;
const log = (m: string) => { out.textContent += '\n' + m; (window as any).__probe.push(m); };
(window as any).__probe = [];
subscribeEngine(() => { const s = getScanProgress(); if (s) log(`scan ${s.kind} ${s.status} ${s.progress.toFixed(3)}`); });

(async () => {
  const t0 = performance.now();
  try {
    await ensureEngine();
    log('engine ' + JSON.stringify(getEngineStatus()) + ` in ${Math.round(performance.now() - t0)}ms`);
    const w = Wallet.createRandom();
    const rpc = new JsonRpcProvider(env.bscRpc[0], 56, { staticNetwork: true });
    const acct = await openPrivateAccount(w.address, (m) => w.signMessage(m), () => rpc.getBlockNumber());
    log('account ' + acct.railgunAddress.slice(0, 16) + '… id ' + acct.walletId.slice(0, 8));
    (window as any).__probeDone = 'ok';
  } catch (e) {
    log('ERROR ' + (e instanceof Error ? e.stack || e.message : String(e)));
    (window as any).__probeDone = 'error';
  }
})();
