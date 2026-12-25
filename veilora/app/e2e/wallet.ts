// A test wallet for Playwright: an EIP-1193 provider in the page whose keys live in the Node test
// process. Signing and sending happen there with ethers; reads go to the chain's public RPC.
// It exists only for tests and is never bundled into the app.
import type { Page } from '@playwright/test';
import { JsonRpcProvider, Wallet, getBytes, isHexString, toUtf8String } from 'ethers';

const RPC: Record<number, string> = { 56: 'https://bsc-rpc.publicnode.com', 97: 'https://bsc-testnet-rpc.publicnode.com' };

export async function installWallet(page: Page, key: string, startChain = 56) {
  const wallet = new Wallet(key);
  const providers: Record<number, JsonRpcProvider> = {};
  const prov = (c: number) => (providers[c] ??= new JsonRpcProvider(RPC[c], c, { staticNetwork: true }));
  const signed: string[] = [];

  await page.exposeFunction('__vwSign', async (hexOrText: string) => {
    const msg = isHexString(hexOrText) ? getBytes(hexOrText) : hexOrText;
    signed.push(typeof msg === 'string' ? msg : toUtf8String(msg));
    return wallet.signMessage(msg);
  });
  await page.exposeFunction('__vwSend', async (chainId: number, tx: { to?: string; data?: string; value?: string; gas?: string }) => {
    const res = await wallet.connect(prov(chainId)).sendTransaction({ to: tx.to, data: tx.data, value: tx.value ? BigInt(tx.value) : 0n, gasLimit: tx.gas ? BigInt(tx.gas) : undefined });
    return res.hash;
  });
  await page.exposeFunction('__vwRpc', async (chainId: number, method: string, params: unknown[]) => prov(chainId).send(method, params));

  await page.addInitScript(({ address, startChain }) => {
    let chainId = startChain;
    const listeners: Record<string, ((x: unknown) => void)[]> = {};
    const emit = (e: string, v: unknown) => (listeners[e] ?? []).forEach((f) => f(v));
    const w = window as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>;
    const provider = {
      isMetaMask: true,
      request: async ({ method, params = [] }: { method: string; params?: unknown[] }) => {
        switch (method) {
          case 'eth_requestAccounts':
          case 'eth_accounts':
            return [address];
          case 'eth_chainId':
            return '0x' + chainId.toString(16);
          case 'net_version':
            return String(chainId);
          case 'wallet_switchEthereumChain': {
            const next = parseInt((params[0] as { chainId: string }).chainId, 16);
            if (next !== 56 && next !== 97) throw Object.assign(new Error('Unrecognized chain'), { code: 4902 });
            chainId = next;
            emit('chainChanged', '0x' + next.toString(16));
            return null;
          }
          case 'wallet_requestPermissions':
          case 'wallet_revokePermissions':
            return [{ parentCapability: 'eth_accounts' }];
          case 'personal_sign':
            return w.__vwSign(params[0] as string);
          case 'eth_sendTransaction':
            return w.__vwSend(chainId, params[0]);
          default:
            return w.__vwRpc(chainId, method, params);
        }
      },
      on: (e: string, f: (x: unknown) => void) => ((listeners[e] ??= []).push(f), provider),
      removeListener: (e: string, f: (x: unknown) => void) => ((listeners[e] = (listeners[e] ?? []).filter((g) => g !== f)), provider),
    };
    (window as unknown as { ethereum: unknown }).ethereum = provider;
    const info = { uuid: 'veilora-test-wallet', name: 'Test Wallet', icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>', rdns: 'app.veilora.test' };
    const announce = () => window.dispatchEvent(new CustomEvent('eip6963:announceProvider', { detail: Object.freeze({ info, provider }) }));
    window.addEventListener('eip6963:requestProvider', announce);
    announce();
  }, { address: wallet.address, startChain });

  return { address: wallet.address, signed };
}
