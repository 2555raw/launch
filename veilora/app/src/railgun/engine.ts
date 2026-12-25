// The RAILGUN privacy engine, running in this browser tab. Nothing here talks to a VEILORA server:
// keys, notes and proofs stay on the device. The engine reads the chain through public RPCs and
// RAILGUN's own indexer, and checks Private Proofs of Innocence against the POI nodes in env.
import LevelDB from 'level-js';
import localforage from 'localforage';
import {
  ArtifactStore,
  getProver,
  loadProvider,
  setLoggers,
  setOnTXIDMerkletreeScanCallback,
  setOnUTXOMerkletreeScanCallback,
  startRailgunEngine,
  stopRailgunEngine,
} from '@railgun-community/wallet';
import { NetworkName, type MerkletreeScanUpdateEvent } from '@railgun-community/shared-models';
import { env } from '../config/env';

export const RAILGUN_NETWORK = NetworkName.BNBChain;
const WALLET_SOURCE = 'veilora'; // RAILGUN limit: 16 lowercase characters

export type EngineStatus =
  | { state: 'idle' }
  | { state: 'starting' }
  | { state: 'ready'; feesBps: { shield: number; unshield: number } }
  | { state: 'error'; message: string };

export type ScanProgress = { kind: 'utxo' | 'txid'; status: string; progress: number };

type Listener = () => void;
const listeners = new Set<Listener>();
let status: EngineStatus = { state: 'idle' };
let scan: ScanProgress | null = null;
let starting: Promise<void> | null = null;

const emit = () => listeners.forEach((l) => l());
export const subscribeEngine = (l: Listener) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const getEngineStatus = () => status;
export const getScanProgress = () => scan;

const artifactStore = new ArtifactStore(
  async (path) => localforage.getItem(path),
  async (_dir, path, item) => {
    await localforage.setItem(path, item);
  },
  async (path) => (await localforage.getItem(path)) != null,
);

const onScan = (kind: ScanProgress['kind']) => (e: MerkletreeScanUpdateEvent) => {
  scan = { kind, status: String(e.scanStatus), progress: e.progress ?? 0 };
  emit();
};

/** Starts the engine once per tab. Safe to call from several components. */
export function ensureEngine(): Promise<void> {
  if (status.state === 'ready') return Promise.resolve();
  if (starting) return starting;
  starting = (async () => {
    status = { state: 'starting' };
    emit();
    try {
      if (import.meta.env.DEV) {
        setLoggers(
          (m: string) => console.debug('[railgun]', m),
          (e: Error | string) => console.warn('[railgun]', e),
        );
      }
      const db = new LevelDB('veilora-railgun');
      await startRailgunEngine(WALLET_SOURCE, db, import.meta.env.DEV, artifactStore, false, false, [...env.poiNodes], [], false);

      // Groth16 proving runs in WebAssembly through snarkjs, loaded only when the engine starts.
      const snarkjs = await import('snarkjs');
      getProver().setSnarkJSGroth16(snarkjs.groth16);

      setOnUTXOMerkletreeScanCallback(onScan('utxo'));
      setOnTXIDMerkletreeScanCallback(onScan('txid'));

      const res = await loadProvider(
        {
          chainId: 56,
          providers: env.bscRpc.map((provider, i) => ({ provider, priority: i + 1, weight: 2, stallTimeout: 2500, maxLogsPerBatch: 10 })),
        },
        RAILGUN_NETWORK,
        15_000,
      );
      // Fees come from the RAILGUN contract itself, read at load time, never hard-coded.
      const fees = res.feesSerialized;
      status = {
        state: 'ready',
        feesBps: { shield: Number(fees.shieldFeeV2), unshield: Number(fees.unshieldFeeV2) },
      };
    } catch (e) {
      status = { state: 'error', message: e instanceof Error ? e.message : String(e) };
      starting = null;
    }
    emit();
  })();
  return starting;
}

export async function shutdownEngine() {
  await stopRailgunEngine();
  status = { state: 'idle' };
  starting = null;
  emit();
}
