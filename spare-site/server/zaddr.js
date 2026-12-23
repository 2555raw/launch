import { createHash } from 'node:crypto';

// ---- t1 address check: base58check with the Zcash mainnet P2PKH prefix 0x1cb8 ----
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function b58decode(s) {
  let n = 0n;
  for (const c of s) { const i = B58.indexOf(c); if (i < 0) return null; n = n * 58n + BigInt(i); }
  let hex = n.toString(16);
  if (hex.length % 2) hex = '0' + hex;
  const lead = s.match(/^1*/)[0].length;
  return Buffer.concat([Buffer.alloc(lead), Buffer.from(hex, 'hex')]);
}
const sha256 = b => createHash('sha256').update(b).digest();
export function isTAddress(a) {
  if (!/^t1[1-9A-HJ-NP-Za-km-z]{33}$/.test(a || '')) return false;
  const raw = b58decode(a);
  if (!raw || raw.length !== 26 || raw[0] !== 0x1c || raw[1] !== 0xb8) return false;
  return sha256(sha256(raw.subarray(0, 22))).subarray(0, 4).equals(raw.subarray(22));
}

