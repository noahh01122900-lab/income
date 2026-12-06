"use client";

import { useEffect, useMemo, useState, type Ref } from "react";
import { cleanNumberInput, fmt, fmtPlain, parseNumber, round } from "@/lib/money";
import { uuid } from "@/lib/queue";
import type { NameInfo } from "@/lib/useBook";
import type { Entry, Kind, Shop } from "@/lib/types";
import type { DateStr } from "@/lib/dates";

const PRESETS: Record<Kind, string[]> = {
  repair: [
    "ប្តូរប្រេងម៉ាស៊ីន",
    "ប៉ះកង់",
    "ប្តូរសំបកកង់",
    "ជួសជុលហ្វ្រាំង",
    "លាងកាបួរ៉ាទ័រ",
    "ប្តូរច្រវ៉ាក់",
    "ជួសជុលភ្លើង",
  ],
  sale: ["ប្រេងម៉ាស៊ីន", "ពោងកង់", "សំបកកង់", "អាគុយ", "ប៊ូហ្ស៊ី", "ផ្ទាំងហ្វ្រាំង", "អំពូលភ្លើង"],
};

/** Job names the shop added to the "ជ្រើសការងារ" buttons, kept on this phone. */
const savedKey = (shopId: string, kind: Kind) => `income-tiles:${shopId}:${kind}`;

function loadSaved(shopId: string): Record<Kind, string[]> {
  const read = (k: Kind) => {
    try {
      const v: unknown = JSON.parse(localStorage.getItem(savedKey(shopId, k)) ?? "[]");
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    } catch {
      return [];
    }
  };
  return { repair: read("repair"), sale: read("sale") };
}

const QUICK = { KHR: [5000, 10000, 20000, 50000], USD: [1, 2, 5, 10] };

interface Props {
  ref?: Ref<HTMLElement>;
  shop: Shop;
  date: DateStr;
  isToday: boolean;
  editing: Entry | null;
  names: Map<string, NameInfo>;
  nameList: NameInfo[];
  onSave: (e: Entry, wasEdit: boolean) => void;
  onCancelEdit: () => void;
}

export default function AddJobForm({
  ref,
  shop,
  date,
  isToday,
  editing,
  names,
  nameList,
  onSave,
  onCancelEdit,
}: Props) {
  const c = shop.currency;
  const usd = c === "USD";
  const [kind, setKind] = useState<Kind>("repair");
  const [name, setName] = useState("");
  const [typing, setTyping] = useState(false);
  const [price, setPrice] = useState("");
  const [qty, setQty] = useState("1");
  const [cost, setCost] = useState("");
  const [note, setNote] = useState("");
  const [more, setMore] = useState(false);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState<Record<Kind, string[]>>({ repair: [], sale: [] });

  useEffect(() => {
    setSaved(loadSaved(shop.id));
  }, [shop.id]);

  function updateSaved(k: Kind, list: string[]) {
    setSaved((s) => ({ ...s, [k]: list }));
    try {
      localStorage.setItem(savedKey(shop.id, k), JSON.stringify(list));
    } catch {}
  }

  function reset() {
    setName("");
    setPrice("");
    setQty("1");
    setCost("");
    setNote("");
    setMore(false);
    setErr("");
    setTyping(false);
  }

  // Load a job into the form when "កែ" is pressed.
  useEffect(() => {
    if (!editing) {
      reset();
      return;
    }
    setKind(editing.kind);
    setName(editing.name);
    setPrice(fmtPlain(editing.price, c));
    setQty(String(editing.qty));
    setCost(editing.cost ? fmtPlain(editing.cost, c) : "");
    setNote(editing.note ?? "");
    setMore(editing.qty !== 1 || editing.cost > 0 || !!editing.note);
    setErr("");
  }, [editing, c]);

  function pickName(n: string) {
    setName(n);
    setTyping(false);
    setErr("");
    const last = names.get(n);
    if (last && !editing) setPrice(fmtPlain(last.price, c));
  }

  const suggestions = useMemo(() => {
    const q = name.trim().toLowerCase();
    if (!typing || !q) return [];
    return nameList
      .filter((n) => n.name.toLowerCase().includes(q) && n.name !== name.trim())
      .sort((a, b) => Number(b.kind === kind) - Number(a.kind === kind))
      .slice(0, 6);
  }, [nameList, name, typing, kind]);

  const p = parseNumber(price);
  const q = parseNumber(qty);
  const total = round((p ?? 0) * (q && q > 0 ? q : 1), c);
  const tiles = [...PRESETS[kind], ...saved[kind]];
  const isPreset = tiles.includes(name);
  const canAdd = name.trim() !== "" && !tiles.includes(name.trim());
  const isSaved = saved[kind].includes(name);

  function addTile() {
    const n = name.trim().slice(0, 80);
    if (!n || tiles.includes(n)) return;
    updateSaved(kind, [...saved[kind], n]);
    setName(n);
    setTyping(false);
  }

  function removeTile() {
    updateSaved(
      kind,
      saved[kind].filter((t) => t !== name),
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return setErr("សូមជ្រើសការងារ ឬ សរសេរឈ្មោះ");
    if (p === null || p < 0) return setErr("សូមដាក់តម្លៃ");
    if (q === null || q <= 0) return setErr("ចំនួនត្រូវតែធំជាង 0");
    const k = parseNumber(cost) ?? 0;
    if (k < 0) return setErr("ថ្លៃដើមមិនត្រឹមត្រូវ");
    const nowIso = new Date().toISOString();
    const entry: Entry = {
      id: editing?.id ?? uuid(),
      shop_id: shop.id,
      work_date: editing?.work_date ?? date,
      kind,
      name: n.slice(0, 80),
      qty: q,
      price: round(p, c),
      cost: round(k, c),
      note: note.trim() ? note.trim().slice(0, 80) : null,
      created_at: editing?.created_at ?? nowIso,
      updated_at: nowIso,
    };
    onSave(entry, !!editing);
    reset();
  }

  return (
    <section ref={ref} className="card form-card" aria-labelledby="add-title">
      <h2 id="add-title" className="card-title">
        {editing ? "✏️ កែការងារ" : "បញ្ចូលការងារថ្មី"}
      </h2>
      {!isToday && !editing && <p className="note-past">សម្រាប់ថ្ងៃដែលបានជ្រើសខាងលើ</p>}

      <form onSubmit={submit} noValidate>
        <div className="toggle" role="radiogroup">
          {(["repair", "sale"] as Kind[]).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              className={`btn toggle-btn ${kind === k ? "on" : ""}`}
              onClick={() => setKind(k)}
            >
              {k === "repair" ? "🔧 ជួសជុល" : "🛒 លក់គ្រឿង"}
            </button>
          ))}
        </div>

        <h3 className="step">
          <span className="step-num">1</span> ជ្រើសការងារ
        </h3>
        <div className="tiles">
          {tiles.map((t) => (
            <button
              key={t}
              type="button"
              className={`btn tile ${name === t ? "on" : ""}`}
              aria-pressed={name === t}
              onClick={() => pickName(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <label className="field-label small" htmlFor="other-name">
          ឬ សរសេរឈ្មោះផ្សេង
        </label>
        <input
          id="other-name"
          className={`input ${name && !isPreset ? "filled" : ""}`}
          value={isPreset ? "" : name}
          maxLength={80}
          autoComplete="off"
          onChange={(e) => {
            setName(e.target.value);
            setTyping(true);
            setErr("");
          }}
          onBlur={() => setTimeout(() => setTyping(false), 200)}
          onFocus={() => setTyping(true)}
        />
        {canAdd && (
          <button
            type="button"
            className="btn chip add-tile"
            onMouseDown={(e) => e.preventDefault()}
            onClick={addTile}
          >
            ＋ ដាក់ «{name.trim()}» ក្នុងប៊ូតុងជ្រើសការងារ
          </button>
        )}
        {isSaved && !editing && (
          <button type="button" className="btn btn-ghost remove-tile" onClick={removeTile}>
            ដក «{name}» ចេញពីប៊ូតុង
          </button>
        )}
        {suggestions.length > 0 && (
          <div className="suggest">
            {suggestions.map((s) => (
              <button
                key={s.name}
                type="button"
                className="btn chip"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pickName(s.name)}
              >
                {s.kind === "repair" ? "🔧" : "🛒"} {s.name}
              </button>
            ))}
          </div>
        )}

        <h3 className="step">
          <span className="step-num">2</span> តម្លៃ
        </h3>
        <div className="price-wrap">
          <input
            className="input input-price"
            inputMode="decimal"
            autoComplete="off"
            value={price}
            placeholder="0"
            aria-label="តម្លៃ"
            onChange={(e) => {
              setPrice(cleanNumberInput(e.target.value, usd));
              setErr("");
            }}
          />
          <span className="price-unit">{usd ? "$" : "៛"}</span>
        </div>
        <div className="quick">
          {QUICK[c].map((v) => (
            <button
              key={v}
              type="button"
              className="btn quick-btn"
              onClick={() => {
                setPrice(fmtPlain(v, c));
                setErr("");
              }}
            >
              {usd ? `$${v}` : fmtPlain(v, c)}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn more-toggle"
          aria-expanded={more}
          onClick={() => setMore((m) => !m)}
        >
          {more ? "− ព័ត៌មានបន្ថែម" : "+ ព័ត៌មានបន្ថែម (មិនបាច់ក៏បាន)"}
        </button>
        {more && (
          <div className="more">
            <label className="field-label small" htmlFor="qty">
              ចំនួន
            </label>
            <div className="qty-row">
              <button
                type="button"
                className="btn qty-btn"
                aria-label="ដក"
                onClick={() => setQty(String(Math.max(1, (q ?? 1) - 1)))}
              >
                −
              </button>
              <input
                id="qty"
                className="input input-center"
                inputMode="decimal"
                value={qty}
                onChange={(e) => setQty(cleanNumberInput(e.target.value, true).replace(/,/g, ""))}
              />
              <button
                type="button"
                className="btn qty-btn"
                aria-label="បូក"
                onClick={() => setQty(String((q ?? 0) + 1))}
              >
                +
              </button>
            </div>
            <label className="field-label small" htmlFor="cost">
              ថ្លៃដើមគ្រឿង
            </label>
            <div className="price-wrap">
              <input
                id="cost"
                className="input"
                inputMode="decimal"
                autoComplete="off"
                value={cost}
                placeholder="0"
                onChange={(e) => setCost(cleanNumberInput(e.target.value, usd))}
              />
              <span className="price-unit">{usd ? "$" : "៛"}</span>
            </div>
            <label className="field-label small" htmlFor="note">
              ផ្លាកលេខ / ឈ្មោះភ្ញៀវ
            </label>
            <input
              id="note"
              className="input"
              value={note}
              maxLength={80}
              autoComplete="off"
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        )}

        {err && (
          <p className="error" role="alert">
            {err}
          </p>
        )}

        {editing && (
          <button type="button" className="btn btn-ghost btn-wide" onClick={onCancelEdit}>
            បោះបង់ការកែ
          </button>
        )}

        <div className="save-bar">
          <div className="save-total">
            <span className="save-total-label">សរុប</span>
            <span className="save-total-val">{fmt(total, c)}</span>
          </div>
          <button type="submit" className="btn btn-save">
            {editing ? (
              "✓ រក្សាទុកការកែ"
            ) : (
              <>
                <span className="step-num step-num-light">3</span> រក្សាទុក
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
