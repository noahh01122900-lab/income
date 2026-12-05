"use client";

import { useEffect } from "react";

export interface ToastMsg {
  text: string;
  kind: "ok" | "info" | "error";
  ms?: number;
  action?: { label: string; run: () => void };
  key?: number;
}

export default function Toast({ msg, onClose }: { msg: ToastMsg | null; onClose: () => void }) {
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(onClose, msg.ms ?? 3000);
    return () => clearTimeout(t);
  }, [msg, onClose]);

  if (!msg) return null;
  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      <div className={`toast toast-${msg.kind}`} key={msg.key}>
        <span className="toast-text">{msg.text}</span>
        {msg.action && (
          <button
            className="btn toast-action"
            onClick={() => {
              msg.action!.run();
              onClose();
            }}
          >
            {msg.action.label}
          </button>
        )}
      </div>
    </div>
  );
}
