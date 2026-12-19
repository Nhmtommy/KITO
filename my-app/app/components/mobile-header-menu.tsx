"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export default function MobileHeaderMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); }
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return <div ref={root} className="relative lg:hidden">
    <button ref={trigger} type="button" aria-label={open ? "Close navigation menu" : "Open navigation menu"}
      aria-expanded={open} aria-controls="mobile-header-menu" onClick={() => setOpen(!open)}
      className="grid h-11 w-11 place-items-center rounded-xl border border-border-subtle bg-card text-primary">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5">
        {open ? <path d="m6 6 12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
      </svg>
    </button>
    {open && <div id="mobile-header-menu" className="absolute right-0 top-[calc(100%+8px)] z-30 max-h-[calc(100dvh-80px)] w-[min(21rem,calc(100vw-24px))] overflow-y-auto rounded-2xl border border-border-subtle bg-surface p-3 shadow-xl"
      onClick={(event) => { if ((event.target as Element).closest("a")) setOpen(false); }}>
      {children}
    </div>}
  </div>;
}
