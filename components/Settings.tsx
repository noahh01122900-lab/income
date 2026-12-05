"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { timeOf, today } from "@/lib/dates";
import { lineProfit, lineTotal, round } from "@/lib/money";
import type { Book } from "@/lib/useBook";
import type { Currency, Entry, Shop } from "@/lib/types";
import type { ToastMsg } from "./Toast";

function csvCell(v: string | number | null): string {
  const s = v === null ? "" : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function buildCsv(rows: Entry[], c: Currency): string {
  const head = [
    "ថ្ងៃ",
    "ប្រភេទ",
    "ឈ្មោះ",
    "ចំនួន",
    "តម្លៃ",
    "សរុប",
    "ថ្លៃដើមគ្រឿង",
    "ចំណេញ",
    "ផ្លាកលេខ / ឈ្មោះភ្ញៀវ",
    "ម៉ោង",
    c === "USD" ? "រូបិយប័ណ្ណ: ដុល្លារ" : "រូបិយប័ណ្ណ: រៀល",
  ];
  const lines = [head.map(csvCell).join(",")];
  for (const e of rows) {
    lines.push(
      [
        e.work_date,
        e.kind === "repair" ? "ជួសជុល" : "លក់គ្រឿង",
        e.name,
        e.qty,
        e.price,
        round(lineTotal(e), c),
        e.cost,
        round(lineProfit(e), c),
        e.note,
        timeOf(e.created_at),
        "",
      ]
        .map(csvCell)
        .join(","),
    );
  }
  // BOM so Excel opens Khmer text as UTF-8; CRLF line endings for Excel.
  return "﻿" + lines.join("\r\n") + "\r\n";
}

export default function Settings({
  shop,
  book,
  onShopChange,
  showToast,
}: {
  shop: Shop;
  book: Book;
  onShopChange: (s: Shop) => void;
  showToast: (t: ToastMsg) => void;
}) {
  const sb = supabase();
  const [name, setName] = useState(shop.name);
  const [busy, setBusy] = useState<"" | "name" | "cur" | "csv" | "out">("");
  const [confirmOut, setConfirmOut] = useState(false);

  async function saveShop(patch: Partial<Pick<Shop, "name" | "currency">>, what: "name" | "cur") {
    setBusy(what);
    const { error } = await sb.from("shops").update(patch).eq("id", shop.id);
    setBusy("");
    if (error) {
      showToast({ text: "មិនអាចរក្សាទុកបានទេ — សូមពិនិត្យអ៊ីនធឺណិត", kind: "error" });
      return;
    }
    onShopChange({ ...shop, ...patch });
    showToast({ text: "✓ បានរក្សាទុក", kind: "ok" });
  }

  async function download() {
    setBusy("csv");
    const rows = await book.fetchAll();
    setBusy("");
    if (!rows) {
      showToast({ text: "មិនអាចទាញយកបានទេ — សូមពិនិត្យអ៊ីនធឺណិត", kind: "error" });
      return;
    }
    const blob = new Blob([buildCsv(rows, shop.currency)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `income-${today()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  async function logout() {
    setBusy("out");
    await sb.auth.signOut({ scope: "local" });
    window.location.href = "/login";
  }

  return (
    <details className="card settings">
      <summary className="settings-sum">⚙️ ការកំណត់</summary>

      <label className="field-label" htmlFor="set-name">
        ឈ្មោះហាង
      </label>
      <input
        id="set-name"
        className="input"
        value={name}
        maxLength={60}
        onChange={(e) => setName(e.target.value)}
      />
      <button
        className="btn btn-primary btn-wide"
        disabled={busy === "name" || !name.trim() || name.trim() === shop.name}
        onClick={() => saveShop({ name: name.trim() }, "name")}
      >
        {busy === "name" ? "កំពុងរក្សាទុក…" : "រក្សាទុកឈ្មោះហាង"}
      </button>

      <p className="field-label">រូបិយប័ណ្ណ</p>
      <div className="toggle">
        {(["KHR", "USD"] as Currency[]).map((cur) => (
          <button
            key={cur}
            className={`btn toggle-btn ${shop.currency === cur ? "on" : ""}`}
            aria-pressed={shop.currency === cur}
            disabled={busy === "cur"}
            onClick={() => cur !== shop.currency && saveShop({ currency: cur }, "cur")}
          >
            {cur === "KHR" ? "រៀល ៛" : "ដុល្លារ $"}
          </button>
        ))}
      </div>
      <p className="hint">ការប្តូររូបិយប័ណ្ណ មិនប្តូរចំនួនលុយដែលបានកត់ទុករួចទេ។</p>

      <button className="btn btn-outline btn-wide" disabled={busy === "csv"} onClick={download}>
        {busy === "csv" ? "កំពុងទាញយក…" : "⬇️ ទាញយកទិន្នន័យ"}
      </button>
      <p className="hint">ឯកសារនេះបើកបានក្នុងកម្មវិធី អិចសែល។</p>

      <div className="logout">
        {!confirmOut ? (
          <button className="btn btn-ghost btn-wide" onClick={() => setConfirmOut(true)}>
            ចាកចេញ
          </button>
        ) : (
          <>
            <p className="field-label">
              ពិតជាចង់ចាកចេញមែនទេ?
              {book.pending > 0 && (
                <span className="error"> មានការងារ {book.pending} មិនទាន់រក្សាទុក — សូមភ្ជាប់អ៊ីនធឺណិតសិន។</span>
              )}
            </p>
            <div className="toggle">
              <button className="btn btn-del" disabled={busy === "out"} onClick={logout}>
                ចាកចេញ
              </button>
              <button className="btn btn-outline" onClick={() => setConfirmOut(false)}>
                ទេ
              </button>
            </div>
          </>
        )}
      </div>
    </details>
  );
}
