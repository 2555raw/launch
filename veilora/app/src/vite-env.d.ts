/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_WALLETCONNECT_PROJECT_ID?: string;
  readonly VITE_API_BASE?: string;
  readonly VITE_BSC_RPC?: string;
  readonly VITE_BSC_TESTNET_RPC?: string;
  readonly VITE_RAILGUN_POI_NODES?: string;
  readonly VITE_AGENT_FACTORY_56?: string;
  readonly VITE_AGENT_FACTORY_97?: string;
}
declare const __APP_VERSION__: string;
declare module 'level-js';
declare module 'snarkjs';
