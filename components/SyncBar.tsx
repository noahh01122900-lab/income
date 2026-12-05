"use client";

import type { SyncStatus } from "@/lib/useBook";

export default function SyncBar({
  status,
  pending,
  onRetry,
}: {
  status: SyncStatus;
  pending: number;
  onRetry: () => void;
}) {
  if (status === "idle" && pending === 0) return null;

  let text = "";
  let cls = "sync";
  if (status === "saving") text = "កំពុងរក្សាទុក…";
  else if (status === "saved") {
    text = "✓ បានរក្សាទុក";
    cls += " sync-ok";
  } else if (status === "offline") {
    text = "គ្មានអ៊ីនធឺណិត — នឹងរក្សាទុកពេលមានអ៊ីនធឺណិតវិញ";
    cls += " sync-warn";
  } else if (status === "error") {
    text = "មិនទាន់រក្សាទុកបាន — នឹងព្យាយាមម្តងទៀត";
    cls += " sync-warn";
  } else if (pending > 0) {
    text = "កំពុងរង់ចាំរក្សាទុក…";
    cls += " sync-warn";
  }

  const waiting = (status === "offline" || status === "error" || status === "idle") && pending > 0;

  return (
    <div className={cls} role="status" aria-live="polite">
      <span>
        {text}
        {waiting && <> ({pending} ការងាររង់ចាំ)</>}
      </span>
      {waiting && (
        <button className="btn btn-small" onClick={onRetry}>
          ព្យាយាម
        </button>
      )}
    </div>
  );
}
