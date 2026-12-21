"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";

export default function PwaRuntime() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    if (!resolvedTheme) return;
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
      meta.content = resolvedTheme === "dark" ? "#0b1b17" : "#f3f7f5";
    });
  }, [resolvedTheme]);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Installing the app remains available; offline support is optional.
    });
  }, []);

  return null;
}
