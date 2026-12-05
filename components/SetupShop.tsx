"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase/client";

export default function SetupShop({ userId, onDone }: { userId: string; onDone: () => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) {
      setErr("សូមសរសេរឈ្មោះហាង");
      return;
    }
    setBusy(true);
    setErr("");
    const { error } = await supabase().from("shops").insert({ owner_id: userId, name: n });
    setBusy(false);
    // 23505 = this account already has a shop: just continue.
    if (error && error.code !== "23505") {
      setErr("មិនអាចរក្សាទុកបានទេ។ សូមពិនិត្យអ៊ីនធឺណិត ហើយព្យាយាមម្តងទៀត។");
      return;
    }
    onDone();
  }

  return (
    <main className="page">
      <div className="login-head">
        <div className="login-logo" aria-hidden>🔧</div>
        <h1 className="login-title">សូមស្វាគមន៍!</h1>
      </div>
      <form className="card" onSubmit={submit}>
        <label className="field-label" htmlFor="shopname">
          ឈ្មោះហាង
        </label>
        <input
          id="shopname"
          className="input"
          value={name}
          maxLength={60}
          autoFocus
          onChange={(e) => setName(e.target.value)}
          placeholder="ឧ. ហាងជួសជុលម៉ូតូ សុខា"
        />
        {err && <p className="error">{err}</p>}
        <button className="btn btn-save btn-wide" disabled={busy} type="submit">
          {busy ? "កំពុងរក្សាទុក…" : "ចាប់ផ្តើម ›"}
        </button>
      </form>
    </main>
  );
}
