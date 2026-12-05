"use client";

import { useEffect } from "react";

/** Registers the service worker so the app opens even without internet. */
export default function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => reg.active?.postMessage("save-pages"))
      .catch(() => {});
  }, []);
  return null;
}
