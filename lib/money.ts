import { toLatinDigits } from "./khmer";
import type { Currency, Entry } from "./types";

/** Round to the currency's smallest unit to avoid floating-point noise. */
export function round(n: number, c: Currency): number {
  return c === "USD" ? Math.round(n * 100) / 100 : Math.round(n);
}

export function lineTotal(e: Pick<Entry, "qty" | "price">): number {
  return e.qty * e.price;
}

export function lineProfit(e: Pick<Entry, "qty" | "price" | "cost">): number {
  return lineTotal(e) - e.cost;
}

export function groupDigits(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** KHR → "10,000 ៛", USD → "$12.50" */
export function fmt(n: number, c: Currency): string {
  const neg = n < 0;
  const abs = Math.abs(n);
  if (c === "USD") {
    const [i, f] = abs.toFixed(2).split(".");
    return `${neg ? "-" : ""}$${groupDigits(i)}.${f}`;
  }
  return `${neg ? "-" : ""}${groupDigits(String(Math.round(abs)))} ៛`;
}

/** Number only, no symbol: "10,000" / "12.50" */
export function fmtPlain(n: number, c: Currency): string {
  if (c === "USD") {
    const [i, f] = Math.abs(n).toFixed(2).split(".");
    return `${n < 0 ? "-" : ""}${groupDigits(i)}${f === "00" ? "" : "." + f}`;
  }
  return `${n < 0 ? "-" : ""}${groupDigits(String(Math.round(Math.abs(n))))}`;
}

/**
 * Clean what the user typed into a money/number field and re-format it with
 * thousands separators while typing. Accepts Khmer digits.
 */
export function cleanNumberInput(raw: string, allowDecimal: boolean): string {
  let s = toLatinDigits(raw).replace(/[^\d.]/g, "");
  if (!allowDecimal) s = s.replace(/\./g, "");
  const dot = s.indexOf(".");
  let intPart = dot >= 0 ? s.slice(0, dot) : s;
  let frac = dot >= 0 ? s.slice(dot + 1).replace(/\./g, "").slice(0, 2) : null;
  intPart = intPart.replace(/^0+(?=\d)/, "");
  if (intPart === "" && frac !== null) intPart = "0";
  return groupDigits(intPart) + (frac !== null ? "." + frac : "");
}

/** Parse a formatted number field. Returns null when empty or invalid. */
export function parseNumber(s: string): number | null {
  const t = toLatinDigits(s).replace(/[,\s]/g, "");
  if (t === "" || t === ".") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function dayTotals(entries: Entry[], c: Currency) {
  let income = 0;
  let cost = 0;
  for (const e of entries) {
    income += lineTotal(e);
    cost += e.cost;
  }
  income = round(income, c);
  cost = round(cost, c);
  return { income, cost, profit: round(income - cost, c), jobs: entries.length };
}
