import { KH_MONTHS, KH_WEEKDAYS } from "./khmer";

export const TZ = "Asia/Phnom_Penh";

/** Dates are handled as plain "YYYY-MM-DD" strings — never as UTC instants. */
export type DateStr = string;

function pad(n: number) {
  return String(n).padStart(2, "0");
}

/** Today's date in Cambodia, e.g. "2026-12-05". */
export function today(now: Date = new Date()): DateStr {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function parts(d: DateStr) {
  const [y, m, day] = d.split("-").map(Number);
  return { y, m, d: day };
}

export function make(y: number, m: number, d: number): DateStr {
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** Pure calendar arithmetic (uses UTC internally only as a calculator). */
export function addDays(d: DateStr, n: number): DateStr {
  const { y, m, d: day } = parts(d);
  const t = new Date(Date.UTC(y, m - 1, day + n));
  return make(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

export function weekday(d: DateStr): number {
  const { y, m, d: day } = parts(d);
  return new Date(Date.UTC(y, m - 1, day)).getUTCDay();
}

/** "YYYY-MM" */
export type MonthKey = string;

export function monthOf(d: DateStr): MonthKey {
  return d.slice(0, 7);
}

export function addMonths(mk: MonthKey, n: number): MonthKey {
  const [y, m] = mk.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}`;
}

export function daysInMonth(mk: MonthKey): number {
  const [y, m] = mk.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function monthRange(mk: MonthKey): { from: DateStr; to: DateStr } {
  return { from: `${mk}-01`, to: `${mk}-${pad(daysInMonth(mk))}` };
}

/** "ថ្ងៃសៅរ៍ 5 ធ្នូ 2026" */
export function khmerDate(d: DateStr): string {
  const { y, m, d: day } = parts(d);
  return `ថ្ងៃ${KH_WEEKDAYS[weekday(d)]} ${day} ${KH_MONTHS[m - 1]} ${y}`;
}

/** "ធ្នូ 2026" */
export function khmerMonth(mk: MonthKey): string {
  const [y, m] = mk.split("-").map(Number);
  return `${KH_MONTHS[m - 1]} ${y}`;
}

/** Time of day in Cambodia, "14:05". */
export function timeOf(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}
