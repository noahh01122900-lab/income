import type { Entry } from "./types";

/**
 * Offline queue of changes not yet confirmed by Supabase, kept in localStorage
 * so a typed job survives losing internet, closing the app or a dead battery.
 *
 * Every change is a full-row upsert or a delete keyed by the entry id, so only
 * the latest change per entry matters: adding a change for an id replaces any
 * older queued change for that id.
 */
export type Op =
  | { op: "upsert"; opId: string; id: string; row: Entry }
  | { op: "delete"; opId: string; id: string; row: Entry };

const key = (userId: string) => `income-queue:${userId}`;
const failedKey = (userId: string) => `income-failed:${userId}`;

export function readQueue(userId: string): Op[] {
  try {
    const raw = localStorage.getItem(key(userId));
    return raw ? (JSON.parse(raw) as Op[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(userId: string, ops: Op[]) {
  localStorage.setItem(key(userId), JSON.stringify(ops));
}

export function enqueue(userId: string, op: Op): Op[] {
  const ops = readQueue(userId).filter((o) => o.id !== op.id);
  ops.push(op);
  writeQueue(userId, ops);
  return ops;
}

/** Remove one op once the server has accepted it (unless a newer op replaced it). */
export function dequeue(userId: string, opId: string): Op[] {
  const ops = readQueue(userId).filter((o) => o.opId !== opId);
  writeQueue(userId, ops);
  return ops;
}

/** An op the server rejected as invalid: keep it aside rather than deleting it. */
export function parkFailed(userId: string, op: Op) {
  try {
    const raw = localStorage.getItem(failedKey(userId));
    const list = raw ? (JSON.parse(raw) as Op[]) : [];
    list.push(op);
    localStorage.setItem(failedKey(userId), JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

export function uuid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Apply queued ops on top of server rows for one month. */
export function overlay(rows: Entry[], ops: Op[], inMonth: (e: Entry) => boolean): Entry[] {
  const map = new Map(rows.map((r) => [r.id, r]));
  for (const o of ops) {
    if (o.op === "delete") map.delete(o.id);
    else if (inMonth(o.row)) map.set(o.id, o.row);
    else map.delete(o.id);
  }
  return [...map.values()];
}
