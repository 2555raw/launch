import pg from 'pg';
import { config } from './config.js';

// numeric columns come back as strings; keep them that way and convert at the edges
let pool = null;
export function db() {
  if (!pool) {
    const local = /localhost|127\.0\.0\.1|\.railway\.internal/.test(config.databaseUrl);
    pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10, ssl: local ? false : { rejectUnauthorized: false } });
  }
  return pool;
}

export async function migrate() {
  await db().query(`
    create table if not exists users (
      address text primary key,
      credits numeric(20, 6) not null default 0 check (credits >= 0),
      created_at timestamptz not null default now()
    );
    create table if not exists nonces (
      nonce text primary key,
      address text not null,
      message text not null,
      expires_at timestamptz not null
    );
    create table if not exists sessions (
      token_hash text primary key,
      address text not null references users(address),
      expires_at timestamptz not null
    );
    create table if not exists ledger (
      id bigserial primary key,
      address text not null references users(address),
      delta numeric(20, 6) not null,
      reason text not null,
      ref text,
      created_at timestamptz not null default now()
    );
    create table if not exists deposits (
      tx_hash text primary key,
      address text not null references users(address),
      asset text not null,
      amount numeric(38, 18) not null,
      usd numeric(20, 6) not null,
      block bigint not null,
      created_at timestamptz not null default now()
    );
    create table if not exists jobs (
      id uuid primary key,
      address text not null references users(address),
      model text not null,
      kind text not null,
      input jsonb not null,
      cost numeric(20, 6) not null,
      free boolean not null default false,
      status text not null,
      fal_status_url text,
      fal_response_url text,
      output jsonb,
      error text,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );
    create index if not exists jobs_address_idx on jobs (address, created_at desc);
    create index if not exists jobs_pending_idx on jobs (status) where status in ('queued', 'running');
    create index if not exists ledger_address_idx on ledger (address, created_at desc);
  `);
}

export async function tx(fn) {
  const c = await db().connect();
  try {
    await c.query('begin');
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

export async function ensureUser(address, q = db()) {
  await q.query('insert into users (address) values ($1) on conflict do nothing', [address]);
}

export async function credits(address) {
  const r = await db().query('select credits from users where address = $1', [address]);
  return r.rows[0]?.credits ?? '0';
}

// move credits; a debit fails (returns null) instead of going below zero
export async function addCredits(q, address, delta, reason, ref) {
  const r = await q.query(
    'update users set credits = credits + $2 where address = $1 and credits + $2 >= 0 returning credits',
    [address, delta]
  );
  if (!r.rowCount) return null;
  await q.query('insert into ledger (address, delta, reason, ref) values ($1, $2, $3, $4)', [address, delta, reason, ref ?? null]);
  return r.rows[0].credits;
}
