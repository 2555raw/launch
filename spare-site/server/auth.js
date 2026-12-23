import { randomBytes, createHash } from 'node:crypto';
import { getAddress, isAddress } from 'viem';
import { db, ensureUser } from './db.js';
import { client } from './chain.js';
import { config } from './config.js';

// Sign-in with a wallet: the server hands out a one-time message, the wallet signs it,
// the server checks the signature (plain wallets and smart accounts) and sets a session cookie.

const COOKIE = 'figxi_s';
const sha = s => createHash('sha256').update(s).digest('hex');

export async function makeNonce(address, host) {
  if (!isAddress(address)) throw new Error('bad_address');
  const a = getAddress(address);
  const nonce = randomBytes(16).toString('hex');
  const issued = new Date().toISOString();
  const message =
    `${host} wants you to sign in with your wallet.\n\n` +
    `This only proves you own this address. It does not send a transaction or cost gas.\n\n` +
    `Address: ${a}\nChain ID: 56\nNonce: ${nonce}\nIssued At: ${issued}`;
  await db().query("delete from nonces where expires_at < now()");
  await db().query("insert into nonces (nonce, address, message, expires_at) values ($1, $2, $3, now() + interval '10 minutes')", [nonce, a, message]);
  return { message };
}

export async function verify(address, signature, message, host) {
  if (!isAddress(address) || typeof signature !== 'string' || typeof message !== 'string') throw new Error('bad_request');
  const a = getAddress(address);
  const nonce = /Nonce: ([0-9a-f]{32})/.exec(message)?.[1];
  if (!nonce) throw new Error('bad_message');
  // the nonce is used once, whatever happens next
  const r = await db().query('delete from nonces where nonce = $1 and expires_at > now() returning address, message', [nonce]);
  const row = r.rows[0];
  if (!row || row.address !== a || row.message !== message) throw new Error('expired');
  const named = message.split(' wants you')[0];
  if (named !== host && !config.siteHosts.includes(named)) throw new Error('bad_message');
  const ok = await client.verifyMessage({ address: a, message, signature });
  if (!ok) throw new Error('bad_signature');
  await ensureUser(a);
  const token = randomBytes(32).toString('base64url');
  await db().query(`insert into sessions (token_hash, address, expires_at) values ($1, $2, now() + interval '${config.sessionDays} days')`, [sha(token), a]);
  return { address: a, token };
}

export function cookieFor(token, secure) {
  const maxAge = token ? config.sessionDays * 86400 : 0;
  return `${COOKIE}=${token || ''}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

function readCookie(req) {
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(req.headers.cookie || '');
  return m ? m[1] : null;
}

export async function sessionOf(req) {
  const t = readCookie(req);
  if (!t) return null;
  const r = await db().query('select address from sessions where token_hash = $1 and expires_at > now()', [sha(t)]);
  return r.rows[0]?.address || null;
}

export async function logout(req) {
  const t = readCookie(req);
  if (t) await db().query('delete from sessions where token_hash = $1', [sha(t)]);
}
