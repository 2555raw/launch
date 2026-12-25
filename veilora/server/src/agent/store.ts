// Strategies, persisted as one JSON file. Small by design: one record per vault strategy.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

export type Strategy = {
  id: string;
  chainId: 56 | 97;
  vault: `0x${string}`;
  owner: `0x${string}`;
  sell: `0x${string}`;
  buy: `0x${string}`;
  amount: string; // wei of `sell` per trade
  intervalMin: number;
  createdAt: number;
  lastRunAt?: number;
  lastTx?: string;
  lastError?: string;
};

export class Store {
  private file: string;
  private items: Strategy[] = [];
  constructor(dir: string) {
    mkdirSync(dir, { recursive: true });
    this.file = join(dir, 'strategies.json');
    try {
      this.items = JSON.parse(readFileSync(this.file, 'utf8')) as Strategy[];
    } catch {
      this.items = [];
    }
  }
  private save() {
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.items, null, 2));
    renameSync(tmp, this.file);
  }
  all() {
    return [...this.items];
  }
  forVault(vault: string) {
    return this.items.filter((s) => s.vault.toLowerCase() === vault.toLowerCase());
  }
  add(s: Omit<Strategy, 'id' | 'createdAt'>) {
    if (this.forVault(s.vault).length >= 5) throw new Error('at most 5 strategies per vault');
    const item: Strategy = { ...s, id: randomUUID(), createdAt: Date.now() };
    this.items.push(item);
    this.save();
    return item;
  }
  remove(id: string, vault: string) {
    const before = this.items.length;
    this.items = this.items.filter((s) => !(s.id === id && s.vault.toLowerCase() === vault.toLowerCase()));
    if (this.items.length !== before) this.save();
    return before !== this.items.length;
  }
  update(id: string, patch: Partial<Strategy>) {
    this.items = this.items.map((s) => (s.id === id ? { ...s, ...patch } : s));
    this.save();
  }
}
