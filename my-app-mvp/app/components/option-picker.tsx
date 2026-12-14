"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

export type PickerOption = { value: string; label: string };

export default function OptionPicker({
  label,
  value,
  options,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  options: PickerOption[];
  placeholder: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const id = useId().replaceAll(":", "");
  const searchRef = useRef<HTMLInputElement>(null);
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return normalized ? options.filter((option) => option.label.toLowerCase().includes(normalized)) : options;
  }, [options, query]);
  const selected = options.find((option) => option.value === value);
  const selectedIndex = filtered.length ? Math.min(activeIndex, filtered.length - 1) : 0;

  useEffect(() => {
    if (open) searchRef.current?.focus();
  }, [open]);

  function choose(option: PickerOption) {
    onChange(option.value);
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
  }

  return (
    <div className="relative" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false); }}>
      <button
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-options`}
        onClick={() => { setOpen((current) => !current); setQuery(""); setActiveIndex(0); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") { event.preventDefault(); setOpen(true); setActiveIndex(0); }
          if (event.key === "Escape") setOpen(false);
        }}
        className="field-control flex items-center justify-between gap-3 text-left focus-visible:ring-2 focus-visible:ring-accent"
      >
        <span className={selected ? "truncate text-primary" : "truncate text-muted"}>{selected?.label ?? placeholder}</span>
        <ChevronIcon />
      </button>
      {open && (
        <div className="absolute left-0 top-[calc(100%+8px)] z-30 w-full min-w-[min(22rem,90vw)] overflow-hidden rounded-xl border border-border-active bg-glass p-2 shadow-card backdrop-blur-xl">
          <div className="flex items-center gap-2 rounded-lg border border-border-subtle bg-surface px-3">
            <SearchIcon />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown" && filtered.length) { event.preventDefault(); setActiveIndex((index) => (index + 1) % filtered.length); }
                else if (event.key === "ArrowUp" && filtered.length) { event.preventDefault(); setActiveIndex((index) => (index - 1 + filtered.length) % filtered.length); }
                else if (event.key === "Enter" && filtered.length) { event.preventDefault(); choose(filtered[selectedIndex]); }
                else if (event.key === "Escape") setOpen(false);
              }}
              placeholder={`Search ${label.toLowerCase()}…`}
              aria-label={`Search ${label.toLowerCase()}`}
              className="min-h-11 min-w-0 flex-1 bg-transparent text-sm text-primary outline-none placeholder:text-muted"
            />
          </div>
          <div id={`${id}-options`} role="listbox" aria-label={label} className="mt-2 max-h-56 overflow-y-auto">
            {filtered.length ? filtered.map((option, index) => (
              <button
                key={option.value || "custom"}
                type="button"
                role="option"
                aria-selected={option.value === value}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(option)}
                className={`flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${selectedIndex === index ? "bg-hover/70 text-primary" : "text-secondary hover:bg-hover/50 hover:text-primary"}`}
              >
                <span className="truncate">{option.label}</span>
                {option.value === value && <span aria-hidden="true" className="text-accent">✓</span>}
              </button>
            )) : <p className="px-3 py-6 text-center text-xs text-muted">No matching options</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function SearchIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0 text-muted"><circle cx="8.7" cy="8.7" r="5.7" stroke="currentColor" strokeWidth="1.5"/><path d="m13 13 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>;
}

function ChevronIcon() {
  return <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-4 w-4 shrink-0 text-muted"><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
