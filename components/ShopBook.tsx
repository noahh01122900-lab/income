"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addDays, khmerDate, monthOf, today, type DateStr } from "@/lib/dates";
import { dayTotals, fmt } from "@/lib/money";
import { useBook } from "@/lib/useBook";
import type { Entry, Shop } from "@/lib/types";
import AddJobForm from "./AddJobForm";
import JobList from "./JobList";
import MonthSummary from "./MonthSummary";
import Settings from "./Settings";
import Toast, { type ToastMsg } from "./Toast";
import SyncBar from "./SyncBar";

export default function ShopBook({
  shop,
  userId,
  onShopChange,
}: {
  shop: Shop;
  userId: string;
  onShopChange: (s: Shop) => void;
}) {
  const book = useBook(shop, userId);
  const [now, setNow] = useState<DateStr>(() => today());
  const [date, setDate] = useState<DateStr>(now);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const formRef = useRef<HTMLElement>(null);
  const c = shop.currency;

  // Keep "today" correct if the app stays open past midnight.
  useEffect(() => {
    const t = setInterval(() => {
      const d = today();
      setNow((prev) => {
        if (prev !== d) setDate((cur) => (cur === prev ? d : cur));
        return d;
      });
    }, 30000);
    return () => clearInterval(t);
  }, []);

  const mk = monthOf(date);
  const { ensureMonth } = book;
  useEffect(() => ensureMonth(mk), [ensureMonth, mk]);

  const dayEntries = useMemo(
    () => (book.entriesForMonth(mk) ?? []).filter((e) => e.work_date === date),
    [book, mk, date],
  );
  const loadingDay = book.entriesForMonth(mk) === undefined;
  const totals = dayTotals(dayEntries, c);
  const isToday = date === now;

  const showToast = useCallback((t: ToastMsg) => setToast({ ...t, key: Date.now() }), []);
  const hideToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (book.rejected) {
      showToast({ text: `មិនអាចរក្សាទុក ${book.rejected.name} បានទេ`, kind: "error" });
      book.clearRejected();
    }
  }, [book, showToast]);

  function goto(d: DateStr) {
    setDate(d);
    setEditing(null);
  }

  function onSaved(e: Entry, wasEdit: boolean) {
    book.save(e);
    setEditing(null);
    showToast({
      text: `✓ ${wasEdit ? "បានកែ" : "បានរក្សាទុក"} ${e.name} — ${fmt(e.qty * e.price, c)}`,
      kind: "ok",
    });
  }

  function onEdit(e: Entry) {
    setEditing(e);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function onDelete(e: Entry) {
    if (editing?.id === e.id) setEditing(null);
    book.remove(e);
    showToast({
      text: `បានលុប ${e.name}`,
      kind: "info",
      ms: 6000,
      action: { label: "ត្រឡប់វិញ", run: () => book.save(e) },
    });
  }

  return (
    <>
      <Toast msg={toast} onClose={hideToast} />
      <header className="band">
        <div className="band-inner">
          <h1 className="shop-name">{shop.name}</h1>
          <p className="band-date">{khmerDate(date)}</p>
          <div className="day-nav">
            <button className="btn btn-band" onClick={() => goto(addDays(date, -1))}>
              ‹ មុន
            </button>
            <button
              className="btn btn-today"
              onClick={() => goto(now)}
              aria-pressed={isToday}
            >
              ថ្ងៃនេះ
            </button>
            <button
              className="btn btn-band"
              onClick={() => goto(addDays(date, 1))}
              disabled={date >= now}
            >
              បន្ទាប់ ›
            </button>
          </div>
          <p className="income-label">{isToday ? "ចំណូលថ្ងៃនេះ" : "ចំណូលថ្ងៃនោះ"}</p>
          <p className="income-big" aria-live="polite">
            {fmt(totals.income, c)}
          </p>
          <div className="mini-stats">
            <div className="mini">
              <span className="mini-label">ចំណេញ</span>
              <span className="mini-val">{fmt(totals.profit, c)}</span>
            </div>
            <div className="mini">
              <span className="mini-label">ថ្លៃដើមគ្រឿង</span>
              <span className="mini-val">{fmt(totals.cost, c)}</span>
            </div>
            <div className="mini">
              <span className="mini-label">ចំនួនការងារ</span>
              <span className="mini-val">{totals.jobs}</span>
            </div>
          </div>
        </div>
      </header>

      <SyncBar status={book.status} pending={book.pending} onRetry={() => void book.retry()} />

      <main className="page">
        <AddJobForm
          ref={formRef}
          shop={shop}
          date={date}
          isToday={isToday}
          editing={editing}
          names={book.names}
          nameList={book.nameList}
          onSave={onSaved}
          onCancelEdit={() => setEditing(null)}
        />

        <JobList
          entries={dayEntries}
          loading={loadingDay}
          currency={c}
          isToday={isToday}
          editingId={editing?.id ?? null}
          onEdit={onEdit}
          onDelete={onDelete}
        />

        <MonthSummary
          book={book}
          currency={c}
          selected={date}
          today={now}
          onPickDay={(d) => {
            goto(d);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />

        <Settings shop={shop} book={book} onShopChange={onShopChange} showToast={showToast} />
      </main>
    </>
  );
}
