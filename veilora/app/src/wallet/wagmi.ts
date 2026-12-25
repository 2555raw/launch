import { createConfig, fallback, http } from 'wagmi';
import { injected, walletConnect } from 'wagmi/connectors';
import { bsc, bscTestnet } from 'viem/chains';
import { env } from '../config/env';

const connectors = [injected({ shimDisconnect: true })];
if (env.walletConnectProjectId) {
  connectors.push(
    walletConnect({
      projectId: env.walletConnectProjectId,
      showQrModal: true,
      metadata: {
        name: 'VEILORA',
        description: 'Private trading on BNB Smart Chain',
        url: typeof window !== 'undefined' ? window.location.origin : 'https://veilora.app',
        icons: [typeof window !== 'undefined' ? `${window.location.origin}/veilora.svg` : ''],
      },
    }) as unknown as ReturnType<typeof injected>,
  );
}

export const wagmiConfig = createConfig({
  chains: [bsc, bscTestnet],
  connectors,
  transports: {
    [bsc.id]: fallback(env.bscRpc.map((u) => http(u))),
    [bscTestnet.id]: fallback(env.bscTestnetRpc.map((u) => http(u))),
  },
});

declare module 'wagmi' {
  interface Register {
    config: typeof wagmiConfig;
  }
}
