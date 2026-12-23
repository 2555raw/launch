import { randomUUID, randomInt } from 'node:crypto';
import { db, tx, addCredits } from './db.js';
import { config } from './config.js';

// Zcash top-ups to one transparent address (t1…), checked on a public explorer.
// The server holds no Zcash key. Each invoice asks for an exact amount in zatoshi that no other
// open invoice uses, so a payment is matched to its invoice by amount, and credited once.
// Senders may pay from a shielded wallet: only the receiving address has to be transparent.

const ZAT = 100_000_000;
const INVOICE_MIN = 60;
const fail = code => Object.assign(new Error(code), { code });

// ---- ZEC/USD: Kraken, with CoinGecko as a fallback; refused if the two disagree by over 3% ----
let priceCache = { at: 0, usd: 0 };
async function getJson(url, ms = 10000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`${new URL(url).host} ${r.status}`);
  return r.json();
}
export async function zecUsd() {
  if (Date.now() - priceCache.at < 60_000) return priceCache.usd;
  const [k, g] = await Promise.allSettled([
    getJson('https://api.kraken.com/0/public/Ticker?pair=ZECUSD').then(d => Number(Object.values(d.result)[0].c[0])),
    getJson('https://api.coingecko.com/api/v3/simple/price?ids=zcash&vs_currencies=usd').then(d => Number(d.zcash.usd)),
  ]);
  const ps = [k, g].filter(x => x.status === 'fulfilled' && x.value > 0).map(x => x.value);
  if (!ps.length) throw fail('price_unavailable');
  if (ps.length === 2 && Math.abs(ps[0] - ps[1]) / Math.min(...ps) > 0.03) throw fail('price_unavailable');
  priceCache = { at: Date.now(), usd: ps[0] };
  return ps[0];
}

// ---- invoices ----
export async function createInvoice(address, usdIn) {
  const usd = Number(usdIn);
  if (!Number.isFinite(usd) || usd < config.minDepositUsd || usd > 10000) throw fail('bad_amount');
  const open = await db().query("select count(*)::int n from zec_invoices where address = $1 and status = 'open' and expires_at > now()", [address]);
  if (open.rows[0].n >= 3) throw fail('too_many_invoices');
  const rate = await zecUsd();
  const base = Math.ceil((usd / rate) * ZAT / 10000) * 10000; // round up to 0.0001 ZEC
  // a unique tail under 0.0001 ZEC (cents at most), retried if an open invoice already uses it
  for (let i = 0; i < 20; i++) {
    const zat = base + randomInt(1, 10000);
    const id = randomUUID();
    try {
      const r = await db().query(
        `insert into zec_invoices (id, address, usd, zat, rate, expires_at)
         values ($1, $2, $3, $4, $5, now() + interval '${INVOICE_MIN} minutes') returning *`,
        [id, address, usd.toFixed(2), zat, rate]
      );
      return view(r.rows[0]);
    } catch (e) {
      if (e.code !== '23505') throw e; // that amount is taken by an open invoice: draw another
    }
  }
  throw fail('try_again');
}

const view = i => ({
  id: i.id, usd: Number(i.usd), zec: (Number(i.zat) / ZAT).toFixed(8), rate: Number(i.rate),
  to: config.zecAddress, uri: `zcash:${config.zecAddress}?amount=${(Number(i.zat) / ZAT).toFixed(8)}`,
  status: i.status, expiresAt: i.expires_at, tx: i.tx_hash || null, confirmations: config.zecConfirmations,
});

export async function getInvoice(address, id) {
  if (!/^[0-9a-f-]{36}$/.test(id || '')) throw fail('not_found');
  await scan().catch(() => {});
  const r = await db().query('select * from zec_invoices where id = $1 and address = $2', [id, address]);
  if (!r.rows[0]) throw fail('not_found');
  const i = r.rows[0];
  if (i.status === 'open' && new Date(i.expires_at) < new Date()) i.status = 'expired_waiting';
  return view(i);
}

// ---- watcher: read the address's outputs from the explorer, match amounts, credit ----
let lastScan = 0, scanning = null;
export function scan() {
  if (scanning) return scanning;
  if (Date.now() - lastScan < config.zecScanMs) return Promise.resolve();
  scanning = (async () => {
    try {
      // anything still payable: open, or expired less than a day ago (paid in time, confirmed late)
      const pend = await db().query("select * from zec_invoices where status = 'open' and expires_at > now() - interval '1 day'");
      if (!pend.rowCount) return;
      lastScan = Date.now();
      const key = config.blockchairKey ? `&key=${encodeURIComponent(config.blockchairKey)}` : '';
      const d = await getJson(`${config.zecExplorer}/zcash/outputs?q=recipient(${config.zecAddress})&limit=100&s=block_id(desc)&fields=block_id,transaction_hash,index,value,time,is_from_coinbase${key}`, 20000);
      const tip = Number(d?.context?.state);
      for (const o of d.data || []) {
        if (o.is_from_coinbase || !(o.block_id > 0) || !tip) continue;
        if (tip - o.block_id + 1 < config.zecConfirmations) continue;
        const inv = pend.rows.find(i => Number(i.zat) === Number(o.value));
        if (!inv) continue;
        const seen = new Date(o.time.replace(' ', 'T') + 'Z');
        // paid between the invoice's creation (minus clock slack) and its expiry
        if (seen < new Date(new Date(inv.created_at).getTime() - 5 * 60000) || seen > new Date(inv.expires_at)) continue;
        await tx(async q => {
          const ins = await q.query('insert into zec_payments (tx_hash, idx, invoice_id) values ($1, $2, $3) on conflict do nothing', [o.transaction_hash, o.index, inv.id]);
          if (!ins.rowCount) return;
          const up = await q.query("update zec_invoices set status = 'paid', tx_hash = $2, paid_at = now() where id = $1 and status = 'open' returning address, usd", [inv.id, o.transaction_hash]);
          if (up.rowCount) await addCredits(q, up.rows[0].address, up.rows[0].usd, 'deposit_zec', o.transaction_hash);
        });
        inv.status = 'paid';
        pend.rows.splice(pend.rows.indexOf(inv), 1);
      }
      await db().query("update zec_invoices set status = 'expired' where status = 'open' and expires_at < now() - interval '1 day'");
    } finally { scanning = null; }
  })();
  return scanning;
}

export function startZecWatcher() {
  setInterval(() => scan().catch(e => console.error('zec scan', e.message)), config.zecScanMs).unref();
}

export async function migrateZec() {
  await db().query(`
    create table if not exists zec_invoices (
      id uuid primary key,
      address text not null references users(address),
      usd numeric(20, 2) not null,
      zat bigint not null,
      rate numeric(20, 6) not null,
      status text not null default 'open',
      tx_hash text,
      created_at timestamptz not null default now(),
      expires_at timestamptz not null,
      paid_at timestamptz
    );
    -- no two payable invoices ask for the same amount
    create unique index if not exists zec_invoices_open_zat on zec_invoices (zat) where status = 'open';
    create table if not exists zec_payments (
      tx_hash text not null,
      idx int not null,
      invoice_id uuid not null references zec_invoices(id),
      primary key (tx_hash, idx)
    );
  `);
}
