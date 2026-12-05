import { toLatinDigits } from "./khmer";

/** "012 345 678" → "+85512345678" (strips spaces, a leading 0, or a typed 855). */
export function toE164(local: string): string | null {
  let d = toLatinDigits(local).replace(/\D/g, "");
  if (d.startsWith("855")) d = d.slice(3);
  d = d.replace(/^0+/, "");
  if (d.length < 8 || d.length > 9) return null;
  return `+855${d}`;
}
