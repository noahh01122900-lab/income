export type Currency = "KHR" | "USD";
export type Kind = "repair" | "sale";

export interface Shop {
  id: string;
  owner_id: string;
  name: string;
  currency: Currency;
}

export interface Entry {
  id: string;
  shop_id: string;
  work_date: string; // YYYY-MM-DD
  kind: Kind;
  name: string;
  qty: number;
  price: number;
  cost: number;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export const ENTRY_COLUMNS =
  "id,shop_id,work_date,kind,name,qty,price,cost,note,created_at,updated_at";

/** Postgres `numeric` comes back as string or number depending on size: normalise. */
export function normalizeEntry(r: Record<string, unknown>): Entry {
  return {
    id: String(r.id),
    shop_id: String(r.shop_id),
    work_date: String(r.work_date),
    kind: r.kind === "sale" ? "sale" : "repair",
    name: String(r.name ?? ""),
    qty: Number(r.qty),
    price: Number(r.price),
    cost: Number(r.cost ?? 0),
    note: (r.note as string | null) ?? null,
    created_at: String(r.created_at),
    updated_at: String(r.updated_at ?? r.created_at),
  };
}
