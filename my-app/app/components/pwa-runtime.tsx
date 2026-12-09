"use client";

import { useEffect } from "react";

export default function PwaRuntime() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Installing the app remains available; offline support is optional.
    });
  }, []);

  return null;
}
