import { describe, expect, it } from 'vitest';
import { en } from './en';
import { zh } from './zh';
import { es } from './es';
import { fmt } from './index';

type Leaf = { path: string; value: string };
function leaves(o: unknown, path = ''): Leaf[] {
  if (typeof o === 'string') return [{ path, value: o }];
  if (Array.isArray(o)) return o.flatMap((v, i) => leaves(v, `${path}[${i}]`));
  if (o && typeof o === 'object') return Object.entries(o).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k));
  throw new Error(`Unexpected value at ${path}`);
}
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('translations', () => {
  const base = leaves(en);
  for (const [name, dict] of [['zh', zh], ['es', es]] as const) {
    const other = new Map(leaves(dict).map((l) => [l.path, l.value]));
    it(`${name} has exactly the English keys`, () => {
      expect([...other.keys()].sort()).toEqual(base.map((l) => l.path).sort());
    });
    it(`${name} keeps every placeholder`, () => {
      for (const l of base) expect(placeholders(other.get(l.path) ?? ''), l.path).toEqual(placeholders(l.value));
    });
    it(`${name} has no empty or untranslated strings`, () => {
      // Brand, protocol and unit names may stay identical across languages.
      const same = new Set(['WalletConnect', 'BNB Smart Chain', 'BSC Testnet', 'Token', 'RAILGUN Relay Adapt → 0x', 'English', '简体中文', 'Español']);
      for (const l of base) {
        const v = other.get(l.path) ?? '';
        expect(v.trim().length, l.path).toBeGreaterThan(0);
        if (name !== 'zh' && v === l.value && !same.has(v) && /[a-z]{4,}/i.test(v)) {
          // es shares some words with en (e.g. "Token"); flag only full sentences.
          expect(v.split(' ').length, `${l.path} looks untranslated`).toBeLessThan(3);
        }
      }
    });
  }
  it('zh strings are in Chinese where English ones are prose', () => {
    const zhMap = new Map(leaves(zh).map((l) => [l.path, l.value]));
    for (const l of base) {
      if (l.value.split(' ').length >= 4 && !l.path.startsWith('lang.') && l.path !== 'app.trade.routeValue') {
        expect(/[\u4e00-\u9fff]/.test(zhMap.get(l.path) ?? ''), l.path).toBe(true);
      }
    }
  });
  it('fmt fills placeholders and leaves unknown ones visible', () => {
    expect(fmt('Block {n}', { n: 5 })).toBe('Block 5');
    expect(fmt('{a} {b}', { a: 1 })).toBe('1 {b}');
  });
});
