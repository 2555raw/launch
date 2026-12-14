export type Coin = { symbol: string; name: string; available: boolean; last?: number; change_24h_pct?: number;
  high_24h?: number; low_24h?: number; volume_24h_usd?: number };

export type TP = { price: number; portion: number; hit: boolean };

export type Position = { id: number; side: "long" | "short"; qty: number; initial_qty: number; entry_price: number;
  leverage: number; margin: number; stop_loss: number | null; initial_stop: number | null; take_profits: TP[];
  liq_price: number; status: string; close_reason: string | null; realized_pnl: number; fees: number; funding: number;
  initial_risk: number | null; opened_at: number; closed_at: number | null; source: string; mark: number;
  unrealized_pnl: number; net_pnl: number; roe_pct: number; r_multiple: number | null; state?: string };

export type Order = { id: number; side: string; type: string; qty: number; limit_price: number | null;
  leverage: number; stop_loss: number | null; take_profits: TP[]; status: string; created_at: number };

export type Account = { mode: string; halted: boolean; start_balance: number; balance: number; equity: number;
  unrealized: number; used_margin: number; reserved_margin: number; available: number; exposure: number;
  pnl_day: number; pnl_week: number; pnl_month: number; positions: Position[]; open_orders: Order[];
  risk: Record<string, number | boolean>; price: { last: number; mark: number; age_s: number } };

export type Alert = { level: "info" | "warn" | "alert"; kind: string; message: string; position_id?: number };

export type Check = { stage: string; name: string; ok: boolean; detail: string };

export type Signal = { action: "LONG" | "SHORT" | "ESPERAR"; created_at: number; price: number | null; summary: string;
  rules_version: string; direction_bias: string | null; entry_low: number | null; entry_high: number | null;
  stop_loss: number | null; take_profits: number[]; rr: number[]; max_leverage: number | null;
  confidence: number | null; confirm_tf: string | null; reasons: string[]; invalidation: string | null;
  risk: { note: string; risk_pct: number; stop_distance_pct: number } | null; review_at: number | null;
  checks: Check[]; levels_to_watch: { tf: string; price: number; price_high?: number; kind: string; touches?: number }[] };

export type TF = { tf: string; ok: boolean; reason: string | null; fresh: boolean; close: number | null;
  rsi: number | null; macd_hist: number | null; ema9: number | null; ema21: number | null; ema50: number | null;
  ema200: number | null; vwap: number | null; atr_pct: number | null; bb_upper: number | null; bb_lower: number | null;
  volume_z: number | null; ema_stack: string | null; trend: string | null; bias: string | null;
  structure: { events: { kind: string; direction: string; level: number }[];
    fvgs: { direction: string; low: number; high: number }[]; order_blocks: { direction: string; low: number; high: number }[];
    sweeps: { direction: string; level: number }[]; levels: { price: number; touches: number; kind: string }[] } | null };

export type Snapshot = { created_at: number; price: { last: number; change_24h_pct: number; high_24h: number;
  low_24h: number; volume_24h_btc: number } | null; price_check: { ok: boolean; deviation_pct?: number; reason?: string };
  timeframes: Record<string, TF>; funding: { rate: number; next_funding_time: number } | null;
  open_interest: { oi_btc: number; oi_usd: number; change_24h_pct: number | null } | null;
  long_short: { ratio: number } | null; order_book: Record<string, number | [number, number] | null> | null;
  liquidations: { long_btc: number; short_btc: number; window: string } | null;
  fear_greed: { value: number; label: string; previous: number | null } | null;
  services: Record<string, { status: string; source?: string; reason?: string | null }> };
