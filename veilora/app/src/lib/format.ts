import { formatUnits, parseUnits } from 'viem';

export const short = (a?: string, n = 4) => (a ? `${a.slice(0, 2 + n)}…${a.slice(-n)}` : '');

/** Human amount with up to `max` decimals, trimmed, in the user's locale. */
export function fmtAmount(v: bigint, decimals: number, locale: string, max = 6) {
  const s = formatUnits(v, decimals);
  const n = Number(s);
  if (!Number.isFinite(n)) return s;
  return new Intl.NumberFormat(locale, { maximumFractionDigits: n !== 0 && Math.abs(n) < 0.0001 ? 10 : max }).format(n);
}

/** Parses what the user typed. Accepts "," as the decimal mark. Returns null when it is not a number. */
export function parseAmount(input: string, decimals: number): bigint | null {
  const s = input.trim().replace(',', '.');
  if (!/^\d*\.?\d*$/.test(s) || s === '' || s === '.') return null;
  const [, frac = ''] = s.split('.');
  if (frac.length > decimals) return null;
  try {
    return parseUnits(s, decimals);
  } catch {
    return null;
  }
}

export const timeAgo = (ms: number, locale: string) => {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const s = Math.round((ms - Date.now()) / 1000);
  const abs = Math.abs(s);
  if (abs < 60) return rtf.format(s, 'second');
  if (abs < 3600) return rtf.format(Math.round(s / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(s / 3600), 'hour');
  return rtf.format(Math.round(s / 86400), 'day');
};
