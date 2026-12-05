"use client";

import { useEffect, useMemo, useState } from "react";
import { addMonths, daysInMonth, khmerMonth, make, monthOf, type DateStr } from "@/lib/dates";
import { KH_MONTHS } from "@/lib/khmer";
import { fmt, lineTotal, round } from "@/lib/money";
import type { Book } from "@/lib/useBook";
import type { Currency } from "@/lib/types";

export default function MonthSummary({
  book,
  currency: c,
  selected,
  today,
  onPickDay,
}: {
  book: Book;
  currency: Currency;
  selected: DateStr;
  today: DateStr;
  onPickDay: (d: DateStr) => void;
}) {
  const [mk, setMk] = useState(monthOf(selected));
  // Follow the day picker when it moves into another month.
  const selMonth = monthOf(selected);
  useEffect(() => setMk(selMonth), [selMonth]);

  const { ensureMonth, entriesForMonth } = book;
  useEffect(() => ensureMonth(mk), [ensureMonth, mk]);
  const entries = entriesForMonth(mk);

  const s = useMemo(() => {
    const n = daysInMonth(mk);
    const perDay = new Array<number>(n).fill(0);
    let income = 0;
    let cost = 0;
    const items = new Map<string, { name: string; kind: string; income: number; count: number }>();
    for (const e of entries ?? []) {
      const t = lineTotal(e);
      income += t;
      cost += e.cost;
      const d = Number(e.work_date.slice(8, 10));
      perDay[d - 1] += t;
      const it = items.get(e.name) ?? { name: e.name, kind: e.kind, income: 0, count: 0 };
      it.income += t;
      it.count += e.qty;
      items.set(e.name, it);
    }
    income = round(income, c);
    cost = round(cost, c);
    const worked = new Set((entries ?? []).map((e) => e.work_date)).size;
    return {
      perDay: perDay.map((v) => round(v, c)),
      income,
      profit: round(income - cost, c),
      worked,
      avg: worked ? round(income / worked, c) : 0,
      max: Math.max(...perDay, 0),
      top: [...items.values()].sort((a, b) => b.income - a.income).slice(0, 6),
    };
  }, [entries, mk, c]);

  const [y, m] = mk.split("-").map(Number);
  const isFuture = mk >= monthOf(today);

  return (
    <section className="card" aria-labelledby="month-title">
      <h2 id="month-title" className="card-title">
        សរុបខែ{KH_MONTHS[m - 1]} {y}
      </h2>
      <div className="month-nav">
        <button className="btn btn-outline" onClick={() => setMk(addMonths(mk, -1))}>
          ‹ ខែមុន
        </button>
        <button
          className="btn btn-outline"
          onClick={() => setMk(addMonths(mk, 1))}
          disabled={isFuture}
        >
          ខែក្រោយ ›
        </button>
      </div>

      {entries === undefined ? (
        <p className="empty">កំពុងបើក…</p>
      ) : (
        <>
          <div className="stats4">
            <div className="stat">
              <span className="stat-label">ចំណូល</span>
              <span className="stat-val">{fmt(s.income, c)}</span>
            </div>
            <div className="stat">
              <span className="stat-label">ចំណេញ</span>
              <span className="stat-val stat-green">{fmt(s.profit, c)}</span>
            </div>
            <div className="stat">
              <span className="stat-label">ថ្ងៃធ្វើការ</span>
              <span className="stat-val">{s.worked} ថ្ងៃ</span>
            </div>
            <div className="stat">
              <span className="stat-label">មធ្យមក្នុងមួយថ្ងៃ</span>
              <span className="stat-val">{fmt(s.avg, c)}</span>
            </div>
          </div>

          <h3 className="sub-title">ចំណូលប្រចាំថ្ងៃ</h3>
          <div className="chart" role="list" aria-label={`ចំណូលប្រចាំថ្ងៃ ខែ${khmerMonth(mk)}`}>
            {s.perDay.map((v, i) => {
              const d = make(y, m, i + 1);
              const h = s.max > 0 ? Math.max(v > 0 ? 4 : 0, (v / s.max) * 100) : 0;
              const future = d > today;
              return (
                <button
                  key={d}
                  role="listitem"
                  className={`bar ${d === selected ? "sel" : ""} ${d === today ? "today" : ""}`}
                  disabled={future}
                  onClick={() => onPickDay(d)}
                  aria-label={`${i + 1} ${KH_MONTHS[m - 1]}: ${fmt(v, c)}`}
                >
                  <span className="bar-fill" style={{ height: `${h}%` }} />
                  <span className="bar-day">{(i + 1) % 5 === 0 || i === 0 ? i + 1 : ""}</span>
                </button>
              );
            })}
          </div>
          <p className="hint">ចុចលើសសរ ដើម្បីមើលថ្ងៃនោះ</p>

          <h3 className="sub-title">លក់ដាច់ជាងគេ</h3>
          {s.top.length === 0 ? (
            <p className="empty">មិនទាន់មានទិន្នន័យទេ</p>
          ) : (
            <ol className="top">
              {s.top.map((t, i) => (
                <li key={t.name} className="top-row">
                  <span className="top-rank">{i + 1}</span>
                  <span className="top-name">
                    {t.kind === "repair" ? "🔧" : "🛒"} {t.name}
                    <span className="top-count"> × {round(t.count, "USD")}</span>
                  </span>
                  <span className="top-val">{fmt(round(t.income, c), c)}</span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
