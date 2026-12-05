"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./supabase/client";
import { monthOf, monthRange, type MonthKey } from "./dates";
import { dequeue, enqueue, overlay, parkFailed, readQueue, uuid, type Op } from "./queue";
import { ENTRY_COLUMNS, normalizeEntry, type Entry, type Kind, type Shop } from "./types";

export type SyncStatus = "idle" | "saving" | "saved" | "offline" | "error";

export interface NameInfo {
  name: string;
  kind: Kind;
  price: number;
  count: number;
  last: string; // created_at of most recent use
}

type PgError = { code?: string; message?: string } | null;

function isNetworkError(err: PgError | unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const e = err as { code?: string; message?: string; name?: string } | null;
  const msg = (e?.message ?? "").toLowerCase();
  return (
    !e?.code ||
    msg.includes("fetch") ||
    msg.includes("network") ||
    msg.includes("load failed") ||
    e?.name === "TypeError"
  );
}

/** Invalid data (22xxx) or a broken constraint (23xxx): retrying will never work. */
function isPermanent(err: PgError): boolean {
  const c = err?.code ?? "";
  return c.startsWith("22") || c.startsWith("23");
}

export function useBook(shop: Shop, userId: string) {
  const sb = supabase();
  const [months, setMonths] = useState<Record<MonthKey, Entry[]>>({});
  const [queue, setQueue] = useState<Op[]>([]);
  const [status, setStatus] = useState<SyncStatus>("idle");
  const [rejected, setRejected] = useState<Entry | null>(null);
  const [names, setNames] = useState<Map<string, NameInfo>>(new Map());

  const loaded = useRef(new Set<MonthKey>());
  const flushing = useRef(false);
  const again = useRef(false);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const namesKey = `income-names:${userId}`;

  // ---------- names used before (for suggestions + last price) ----------
  const rememberName = useCallback(
    (e: Pick<Entry, "name" | "kind" | "price" | "created_at">) => {
      setNames((prev) => {
        const next = new Map(prev);
        const old = next.get(e.name);
        next.set(e.name, {
          name: e.name,
          kind: e.kind,
          price: e.price,
          count: (old?.count ?? 0) + 1,
          last: e.created_at,
        });
        try {
          localStorage.setItem(namesKey, JSON.stringify([...next.values()]));
        } catch {}
        return next;
      });
    },
    [namesKey],
  );

  const loadNames = useCallback(async () => {
    const { data, error } = await sb
      .from("entries")
      .select("name,kind,price,created_at")
      .eq("shop_id", shop.id)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error || !data) return;
    const map = new Map<string, NameInfo>();
    for (const r of data) {
      const name = String(r.name);
      const old = map.get(name);
      if (old) old.count += 1;
      else
        map.set(name, {
          name,
          kind: r.kind as Kind,
          price: Number(r.price),
          count: 1,
          last: String(r.created_at),
        });
    }
    setNames(map);
    try {
      localStorage.setItem(namesKey, JSON.stringify([...map.values()]));
    } catch {}
  }, [sb, shop.id, namesKey]);

  // ---------- month loading ----------
  const fetchMonth = useCallback(
    async (mk: MonthKey) => {
      const { from, to } = monthRange(mk);
      const rows: Entry[] = [];
      for (let start = 0; ; start += 1000) {
        const { data, error } = await sb
          .from("entries")
          .select(ENTRY_COLUMNS)
          .eq("shop_id", shop.id)
          .gte("work_date", from)
          .lte("work_date", to)
          .order("created_at", { ascending: false })
          .range(start, start + 999);
        if (error || !data) return false;
        rows.push(...data.map((r) => normalizeEntry(r as Record<string, unknown>)));
        if (data.length < 1000) break;
      }
      setMonths((m) => ({ ...m, [mk]: rows }));
      try {
        localStorage.setItem(`income-month:${shop.id}:${mk}`, JSON.stringify(rows));
      } catch {}
      return true;
    },
    [sb, shop.id],
  );

  const ensureMonth = useCallback(
    (mk: MonthKey) => {
      if (loaded.current.has(mk)) return;
      loaded.current.add(mk);
      // Show the last copy we saw straight away (works offline), then refresh.
      try {
        const raw = localStorage.getItem(`income-month:${shop.id}:${mk}`);
        if (raw) {
          const cached = JSON.parse(raw) as Entry[];
          setMonths((m) => (m[mk] ? m : { ...m, [mk]: cached }));
        }
      } catch {}
      void fetchMonth(mk);
    },
    [fetchMonth, shop.id],
  );

  const refreshAll = useCallback(() => {
    loaded.current.forEach((mk) => void fetchMonth(mk));
  }, [fetchMonth]);

  // ---------- sending queued changes ----------
  const applyToCache = useCallback((op: Op) => {
    const mk = monthOf(op.row.work_date);
    setMonths((m) => {
      if (!m[mk]) return m;
      const rest = m[mk].filter((e) => e.id !== op.id);
      return { ...m, [mk]: op.op === "upsert" ? [op.row, ...rest] : rest };
    });
  }, []);

  const flush = useCallback(async () => {
    if (flushing.current) {
      again.current = true;
      return;
    }
    flushing.current = true;
    try {
      do {
        again.current = false;
        let ops = readQueue(userId);
        if (ops.length === 0) break;
        setStatus("saving");
        while (ops.length > 0) {
          const op = ops[0];
          let error: PgError = null;
          try {
            if (op.op === "upsert") {
              const { id, shop_id, work_date, kind, name, qty, price, cost, note, created_at } =
                op.row;
              const res = await sb.from("entries").upsert(
                { id, shop_id, work_date, kind, name, qty, price, cost, note, created_at },
                { onConflict: "id" },
              );
              error = res.error;
            } else {
              const res = await sb.from("entries").delete().eq("id", op.id);
              error = res.error;
            }
          } catch (e) {
            error = { message: String(e) };
          }

          if (error) {
            if (isPermanent(error)) {
              parkFailed(userId, op);
              ops = dequeue(userId, op.opId);
              setQueue(ops);
              setRejected(op.row);
              continue;
            }
            setStatus(isNetworkError(error) ? "offline" : "error");
            return;
          }
          applyToCache(op);
          ops = dequeue(userId, op.opId);
          setQueue(ops);
        }
        setStatus("saved");
        if (savedTimer.current) clearTimeout(savedTimer.current);
        savedTimer.current = setTimeout(
          () => setStatus((s) => (s === "saved" ? "idle" : s)),
          2500,
        );
      } while (again.current);
    } finally {
      flushing.current = false;
    }
  }, [sb, userId, applyToCache]);

  // ---------- public actions ----------
  const save = useCallback(
    (row: Entry) => {
      setQueue(enqueue(userId, { op: "upsert", opId: uuid(), id: row.id, row }));
      rememberName(row);
      void flush();
    },
    [userId, flush, rememberName],
  );

  const remove = useCallback(
    (row: Entry) => {
      setQueue(enqueue(userId, { op: "delete", opId: uuid(), id: row.id, row }));
      void flush();
    },
    [userId, flush],
  );

  // ---------- start-up, reconnect, realtime ----------
  useEffect(() => {
    setQueue(readQueue(userId));
    try {
      const raw = localStorage.getItem(namesKey);
      if (raw) setNames(new Map((JSON.parse(raw) as NameInfo[]).map((n) => [n.name, n])));
    } catch {}
    void loadNames();
    void flush();

    const onOnline = () => {
      void flush();
      refreshAll();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") onOnline();
    };
    const onOffline = () => {
      if (readQueue(userId).length > 0) setStatus("offline");
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("focus", onOnline);
    document.addEventListener("visibilitychange", onVisible);

    // Keep retrying while something is waiting to be sent.
    const timer = setInterval(() => {
      if (readQueue(userId).length > 0) void flush();
    }, 20000);

    // Another phone logged into the same shop adds a job → refresh.
    let debounce: ReturnType<typeof setTimeout> | null = null;
    const channel = sb
      .channel(`entries-${shop.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "entries", filter: `shop_id=eq.${shop.id}` },
        () => {
          if (debounce) clearTimeout(debounce);
          debounce = setTimeout(() => {
            refreshAll();
            void loadNames();
          }, 400);
        },
      )
      .subscribe();

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("focus", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
      if (debounce) clearTimeout(debounce);
      void sb.removeChannel(channel);
    };
  }, [sb, shop.id, userId, namesKey, flush, refreshAll, loadNames]);

  // ---------- reading ----------
  const entriesForMonth = useCallback(
    (mk: MonthKey): Entry[] | undefined => {
      const rows = months[mk];
      const mine = queue.filter((o) => monthOf(o.row.work_date) === mk);
      if (!rows && mine.length === 0) return undefined;
      return overlay(rows ?? [], mine, (e) => monthOf(e.work_date) === mk).sort((a, b) =>
        b.created_at.localeCompare(a.created_at),
      );
    },
    [months, queue],
  );

  /** Every entry of the shop (for the spreadsheet download). */
  const fetchAll = useCallback(async (): Promise<Entry[] | null> => {
    const rows: Entry[] = [];
    for (let start = 0; ; start += 1000) {
      const { data, error } = await sb
        .from("entries")
        .select(ENTRY_COLUMNS)
        .eq("shop_id", shop.id)
        .order("work_date", { ascending: true })
        .order("created_at", { ascending: true })
        .range(start, start + 999);
      if (error || !data) return null;
      rows.push(...data.map((r) => normalizeEntry(r as Record<string, unknown>)));
      if (data.length < 1000) break;
    }
    return overlay(rows, readQueue(userId), () => true).sort(
      (a, b) =>
        a.work_date.localeCompare(b.work_date) || a.created_at.localeCompare(b.created_at),
    );
  }, [sb, shop.id, userId]);

  const nameList = useMemo(
    () =>
      [...names.values()].sort((a, b) => b.count - a.count || b.last.localeCompare(a.last)),
    [names],
  );

  return {
    status,
    pending: queue.length,
    rejected,
    clearRejected: () => setRejected(null),
    ensureMonth,
    entriesForMonth,
    save,
    remove,
    fetchAll,
    names,
    nameList,
    retry: flush,
  };
}

export type Book = ReturnType<typeof useBook>;
