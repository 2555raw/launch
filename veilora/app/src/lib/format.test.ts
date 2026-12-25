import { describe, expect, it } from 'vitest';
import { parseAmount, fmtAmount, short } from './format';

describe('parseAmount', () => {
  it('parses dots and commas', () => {
    expect(parseAmount('1.5', 18)).toBe(1500000000000000000n);
    expect(parseAmount('1,5', 18)).toBe(1500000000000000000n);
    expect(parseAmount('0.000001', 6)).toBe(1n);
  });
  it('refuses junk, negatives and too many decimals', () => {
    for (const s of ['', '.', 'abc', '-1', '1e18', '1.2.3', '0.0000001']) expect(parseAmount(s, 6), s).toBeNull();
  });
});

describe('fmtAmount', () => {
  it('formats with the locale and trims', () => {
    expect(fmtAmount(1500000000000000000n, 18, 'en-US')).toBe('1.5');
    expect(fmtAmount(1500000000000000000n, 18, 'es-ES')).toBe('1,5');
    expect(fmtAmount(0n, 18, 'en-US')).toBe('0');
  });
  it('keeps tiny amounts visible', () => {
    expect(fmtAmount(10n ** 12n, 18, 'en-US')).toBe('0.000001');
    expect(fmtAmount(10n ** 9n, 18, 'en-US')).toBe('0.000000001');
  });
});

it('shortens addresses', () => {
  expect(short('0x1234567890abcdef1234567890abcdef12345678')).toBe('0x1234…5678');
});
