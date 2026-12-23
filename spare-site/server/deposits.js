import { db, tx, addCredits } from './db.js';
import { checkDeposit } from './chain.js';
import { config } from './config.js';

const fail = code => Object.assign(new Error(code), { code });

// Credit a top-up once its transaction is confirmed on BNB Smart Chain.
// The same transaction can never be credited twice (tx_hash is the primary key).
export async function claim(address, hash) {
  if (!/^0x[0-9a-fA-F]{64}$/.test(hash || '')) throw fail('bad_tx');
  hash = hash.toLowerCase();
  const seen = await db().query('select address, usd from deposits where tx_hash = $1', [hash]);
  if (seen.rows[0]) {
    if (seen.rows[0].address !== address) throw fail('tx_taken');
    return { status: 'credited', usd: Number(seen.rows[0].usd), already: true };
  }
  let d;
  try {
    d = await checkDeposit(hash, address);
  } catch (e) {
    throw fail(['tx_failed', 'not_a_deposit'].includes(e.message) ? e.message : 'chain_unavailable');
  }
  if (d.status === 'pending') return { status: 'pending', confirmations: config.confirmations };
  if (d.usd < config.minDepositUsd) throw fail('below_minimum');
  const usd = Number(d.usd.toFixed(6));
  const credited = await tx(async q => {
    const ins = await q.query('insert into deposits (tx_hash, address, asset, amount, usd, block) values ($1, $2, $3, $4, $5, $6) on conflict do nothing',
      [hash, address, d.asset, d.amount, usd, d.block]);
    if (!ins.rowCount) return false;
    await addCredits(q, address, usd, 'deposit', hash);
    return true;
  });
  return { status: 'credited', asset: d.asset, amount: d.amount, usd, already: !credited };
}

export async function list(address) {
  const r = await db().query('select tx_hash, asset, amount, usd, created_at from deposits where address = $1 order by created_at desc limit 30', [address]);
  return r.rows.map(x => ({ tx: x.tx_hash, asset: x.asset, amount: x.amount, usd: Number(x.usd), createdAt: x.created_at }));
}
