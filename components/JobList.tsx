"use client";

import { timeOf } from "@/lib/dates";
import { fmt, fmtPlain, lineProfit, lineTotal } from "@/lib/money";
import type { Currency, Entry } from "@/lib/types";

export default function JobList({
  entries,
  loading,
  currency: c,
  isToday,
  editingId,
  onEdit,
  onDelete,
}: {
  entries: Entry[];
  loading: boolean;
  currency: Currency;
  isToday: boolean;
  editingId: string | null;
  onEdit: (e: Entry) => void;
  onDelete: (e: Entry) => void;
}) {
  return (
    <section className="card" aria-labelledby="list-title">
      <h2 id="list-title" className="card-title">
        ការងារ{isToday ? "ថ្ងៃនេះ" : "ថ្ងៃនោះ"}
      </h2>
      {loading ? (
        <p className="empty">កំពុងបើក…</p>
      ) : entries.length === 0 ? (
        <p className="empty">មិនទាន់មានការងារនៅ{isToday ? "ថ្ងៃនេះ" : "ថ្ងៃនោះ"}ទេ</p>
      ) : (
        <ul className="jobs">
          {entries.map((e) => {
            const unit = c === "USD" ? `$${fmtPlain(e.price, c)}` : fmtPlain(e.price, c);
            const sub = [`${e.qty} × ${unit}`, e.note, timeOf(e.created_at)]
              .filter(Boolean)
              .join(" · ");
            return (
              <li key={e.id} className={`job ${editingId === e.id ? "editing" : ""}`}>
                <div className="job-row">
                  <span className="job-icon" aria-hidden>
                    {e.kind === "repair" ? "🔧" : "🛒"}
                  </span>
                  <div className="job-main">
                    <div className="job-name">{e.name}</div>
                    <div className="job-sub">{sub}</div>
                  </div>
                  <div className="job-right">
                    <div className="job-total">{fmt(lineTotal(e), c)}</div>
                    {e.cost > 0 && (
                      <div className="job-profit">ចំណេញ {fmt(lineProfit(e), c)}</div>
                    )}
                  </div>
                </div>
                <div className="job-actions">
                  <button className="btn btn-edit" onClick={() => onEdit(e)}>
                    ✏️ កែ
                  </button>
                  <button className="btn btn-del" onClick={() => onDelete(e)}>
                    🗑 លុប
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
