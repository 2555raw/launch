import 'server-only'
import { Pool } from 'pg'

let pool: Pool | null = null
let ready: Promise<void> | null = null

export const hasDb = () => !!process.env.DATABASE_URL

/** Wallets allowed to hide posts, from ADMIN_ADDRESSES (comma separated). */
export const isAdmin = (a?: string | null) =>
  !!a && (process.env.ADMIN_ADDRESSES ?? '').toLowerCase().split(/[\s,]+/).filter(Boolean).includes(a.toLowerCase())

function db(): Pool {
  if (!process.env.DATABASE_URL) throw new Error('Community storage is not configured')
  if (!pool) {
    const url = process.env.DATABASE_URL
    pool = new Pool({ connectionString: url, max: 5, ssl: /railway\.internal|localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false } })
  }
  return pool
}

export async function q<T = any>(text: string, params: unknown[] = []): Promise<T[]> {
  if (!ready) ready = migrate().catch((e) => ((ready = null), Promise.reject(e)))
  await ready
  return (await db().query(text, params)).rows as T[]
}

async function migrate() {
  await db().query(`
    create table if not exists profiles (
      address text primary key,
      name text not null default '',
      handle text unique,
      bio text not null default '',
      avatar text,
      header text,
      updated_at timestamptz not null default now()
    );
    create table if not exists posts (
      id bigserial primary key,
      address text not null,
      kind text not null check (kind in ('post','trade')),
      body text not null default '',
      coin text,
      side text,
      amount double precision,
      paid double precision,
      pay_sym text,
      price double precision,
      tx text unique,
      created_at timestamptz not null default now()
    );
    create index if not exists posts_created on posts (id desc);
    create index if not exists posts_coin on posts (coin, id desc);
    create index if not exists posts_addr on posts (address, id desc);
    alter table posts add column if not exists hidden boolean not null default false;
    create table if not exists reports (
      post_id bigint not null references posts(id) on delete cascade,
      reporter text not null,
      reason text not null default '',
      created_at timestamptz not null default now(),
      primary key (post_id, reporter)
    );
    create table if not exists visits (
      day date not null,
      path text not null,
      visitor text not null,
      ref text not null default '',
      views int not null default 1,
      primary key (day, path, visitor)
    );
    create table if not exists errors (
      id bigserial primary key,
      sig text not null unique,
      source text not null,
      message text not null,
      stack text not null default '',
      url text not null default '',
      count int not null default 1,
      first_at timestamptz not null default now(),
      last_at timestamptz not null default now(),
      alerted_at timestamptz
    );
  `)
}
