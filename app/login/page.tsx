"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { toLatinDigits } from "@/lib/khmer";
import { toE164 } from "@/lib/phone";

function errorText(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("expired") || m.includes("invalid") || m.includes("token"))
    return "លេខកូដមិនត្រឹមត្រូវ ឬ ហួសពេល។ សូមពិនិត្យម្តងទៀត។";
  if (m.includes("rate") || m.includes("too many") || m.includes("seconds"))
    return "សូមរង់ចាំបន្តិច ហើយព្យាយាមម្តងទៀត។";
  if (m.includes("fetch") || m.includes("network"))
    return "គ្មានអ៊ីនធឺណិត។ សូមពិនិត្យអ៊ីនធឺណិត ហើយព្យាយាមម្តងទៀត។";
  return "មានបញ្ហា។ សូមព្យាយាមម្តងទៀត។";
}

export default function LoginPage() {
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [local, setLocal] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function sendCode(target: string) {
    setBusy(true);
    setErr("");
    const { error } = await supabase().auth.signInWithOtp({ phone: target });
    setBusy(false);
    if (error) {
      setErr(errorText(error.message));
      return false;
    }
    setWait(60);
    return true;
  }

  async function onPhone(e: React.FormEvent) {
    e.preventDefault();
    const p = toE164(local);
    if (!p) {
      setErr("លេខទូរស័ព្ទមិនត្រឹមត្រូវ។ ឧ. 012 345 678");
      return;
    }
    setPhone(p);
    if (await sendCode(p)) {
      setStep("code");
      setCode("");
      setTimeout(() => codeRef.current?.focus(), 50);
    }
  }

  async function onCode(e?: React.FormEvent) {
    e?.preventDefault();
    const token = toLatinDigits(code).replace(/\D/g, "");
    if (token.length !== 6) {
      setErr("សូមវាយលេខកូដ 6 ខ្ទង់");
      return;
    }
    setBusy(true);
    setErr("");
    const { error } = await supabase().auth.verifyOtp({ phone, token, type: "sms" });
    if (error) {
      setBusy(false);
      setErr(errorText(error.message));
      return;
    }
    window.location.replace("/");
  }

  return (
    <main className="page login">
      <div className="login-head">
        <div className="login-logo" aria-hidden>🔧</div>
        <h1 className="login-title">សៀវភៅចំណូលហាងម៉ូតូ</h1>
      </div>

      {step === "phone" ? (
        <form className="card" onSubmit={onPhone}>
          <label className="field-label" htmlFor="phone">
            លេខទូរស័ព្ទ
          </label>
          <div className="phone-wrap">
            <span className="phone-prefix">+855</span>
            <input
              id="phone"
              className="input phone-input"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="012 345 678"
              value={local}
              autoFocus
              onChange={(e) => {
                setLocal(e.target.value);
                setErr("");
              }}
            />
          </div>
          {err && (
            <p className="error" role="alert">
              {err}
            </p>
          )}
          <button className="btn btn-save btn-wide" type="submit" disabled={busy}>
            {busy ? "កំពុងផ្ញើ…" : "ផ្ញើលេខកូដ"}
          </button>
          <p className="hint">យើងនឹងផ្ញើសារ ដែលមានលេខកូដ 6 ខ្ទង់ ទៅទូរស័ព្ទរបស់អ្នក។</p>
        </form>
      ) : (
        <form className="card" onSubmit={onCode}>
          <p className="field-label">
            បានផ្ញើលេខកូដទៅ <b className="nowrap">{phone.replace(/^\+855/, "0")}</b>
          </p>
          <label className="field-label" htmlFor="code">
            លេខកូដ 6 ខ្ទង់
          </label>
          <input
            ref={codeRef}
            id="code"
            className="input input-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            value={code}
            onChange={(e) => {
              const v = toLatinDigits(e.target.value).replace(/\D/g, "").slice(0, 6);
              setCode(v);
              setErr("");
            }}
          />
          {err && (
            <p className="error" role="alert">
              {err}
            </p>
          )}
          <button className="btn btn-save btn-wide" type="submit" disabled={busy}>
            {busy ? "កំពុងចូល…" : "ចូល"}
          </button>
          <button
            type="button"
            className="btn btn-outline btn-wide"
            disabled={wait > 0 || busy}
            onClick={() => void sendCode(phone)}
          >
            {wait > 0 ? `ផ្ញើម្តងទៀត (${wait})` : "ផ្ញើម្តងទៀត"}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-wide"
            onClick={() => {
              setStep("phone");
              setErr("");
            }}
          >
            ‹ ប្តូរលេខទូរស័ព្ទ
          </button>
        </form>
      )}
    </main>
  );
}
