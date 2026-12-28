import "server-only";
import { randomBytes } from "node:crypto";

/**
 * Technical logging. By design a log entry can only hold the fields below:
 * no message text, no file names, no IP address, no user identifier.
 * Entries go to stdout (your host may keep those) and to a small in-memory
 * ring buffer that the privacy page shows, so anyone can see exactly what is
 * recorded.
 */
export type TechLogEntry = {
  ts: string;
  rid: string;
  method: string;
  route: string;
  status: number;
  ms: number;
  inBytes?: number;
  outBytes?: number;
  provider?: string;
  model?: string;
  note?: string;
};

const RING_SIZE = 40;
const ring: TechLogEntry[] = [];

export function newRequestId() {
  return randomBytes(16).toString("hex");
}

export function techLog(e: Omit<TechLogEntry, "ts">) {
  const entry: TechLogEntry = { ts: new Date().toISOString(), ...e };
  ring.push(entry);
  if (ring.length > RING_SIZE) ring.shift();
  // One JSON line, content-free.
  process.stdout.write(JSON.stringify({ level: "info", ...entry }) + "\n");
}

export function formatLogLine(e: TechLogEntry) {
  const parts = [e.method, e.route, String(e.status), `${e.ms}ms`];
  if (e.inBytes != null) parts.push(`in=${e.inBytes}B`);
  if (e.outBytes != null) parts.push(`out=${e.outBytes}B`);
  if (e.provider) parts.push(`provider=${e.provider}`);
  parts.push(`rid=${e.rid}`);
  return parts.join(" ");
}

export function recentLogs(): TechLogEntry[] {
  return ring.slice().reverse();
}

export function clearLogRing() {
  ring.length = 0;
}
