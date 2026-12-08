"use client";

import { useEffect, useRef, useState } from "react";

const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function toDate(value: string) {
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toIsoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function DatePicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const selected = toDate(value);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => {
    const date = toDate(value) ?? new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const firstWeekday = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const calendarDays: Array<number | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (calendarDays.length % 7) calendarDays.push(null);
  const dayRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const today = toIsoDate(new Date());

  useEffect(() => {
    if (open) {
      const focusDate = toDate(value);
      const focusIndex = focusDate && focusDate.getFullYear() === month.getFullYear() && focusDate.getMonth() === month.getMonth()
        ? focusDate.getDate() - 1 + firstWeekday
        : firstWeekday;
      dayRefs.current[focusIndex]?.focus();
    }
  }, [open, value, month, firstWeekday]);

  return (
    <div className="relative" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false); }}>
      <button
        type="button"
        aria-label={selected ? `Valid until ${selected.toLocaleDateString("en-UG", { dateStyle: "long" })}` : "Choose validity date"}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}
        className="field-control flex items-center justify-between gap-3 text-left focus-visible:ring-2 focus-visible:ring-accent"
      >
        <span className={selected ? "text-primary" : "text-muted"}>{selected ? selected.toLocaleDateString("en-UG", { day: "numeric", month: "short", year: "numeric" }) : "Choose a date"}</span>
        <CalendarIcon />
      </button>
      {open && (
        <div role="dialog" aria-label="Choose validity date" className="absolute left-0 top-[calc(100%+8px)] z-30 w-[min(20rem,90vw)] rounded-xl border border-border-active bg-glass p-4 shadow-card backdrop-blur-xl">
          <div className="flex items-center justify-between gap-3">
            <button type="button" aria-label="Previous month" onClick={() => setMonth((date) => new Date(date.getFullYear(), date.getMonth() - 1, 1))} className="grid h-10 w-10 place-items-center rounded-lg text-secondary hover:bg-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">‹</button>
            <h3 className="text-sm font-bold">{month.toLocaleDateString("en-UG", { month: "long", year: "numeric" })}</h3>
            <button type="button" aria-label="Next month" onClick={() => setMonth((date) => new Date(date.getFullYear(), date.getMonth() + 1, 1))} className="grid h-10 w-10 place-items-center rounded-lg text-secondary hover:bg-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">›</button>
          </div>
          <div className="mt-2 grid grid-cols-7 text-center text-[10px] font-bold uppercase text-muted">{weekdays.map((day) => <span key={day} className="py-2">{day}</span>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((day, index) => {
              if (day === null) return <span key={`blank-${index}`} aria-hidden="true" className="h-10" />;
              const date = new Date(month.getFullYear(), month.getMonth(), day);
              const iso = toIsoDate(date);
              const isSelected = iso === value;
              const isToday = iso === today;
              const isPast = iso < today;
              const focusIndex = selected && selected.getFullYear() === month.getFullYear() && selected.getMonth() === month.getMonth()
                ? selected.getDate() - 1 + firstWeekday
                : firstWeekday;
              return <button
                key={iso}
                ref={(element) => { dayRefs.current[index] = element; }}
                type="button"
                aria-label={date.toLocaleDateString("en-UG", { dateStyle: "full" })}
                aria-pressed={isSelected}
                disabled={isPast}
                onKeyDown={(event) => {
                  if (event.key === "ArrowRight" || event.key === "ArrowDown") { event.preventDefault(); dayRefs.current[Math.min(calendarDays.length - 1, index + (event.key === "ArrowRight" ? 1 : 7))]?.focus(); }
                  if (event.key === "ArrowLeft" || event.key === "ArrowUp") { event.preventDefault(); dayRefs.current[Math.max(0, index - (event.key === "ArrowLeft" ? 1 : 7))]?.focus(); }
                  if (event.key === "Escape") setOpen(false);
                }}
                onClick={() => { onChange(iso); setOpen(false); }}
                className={`grid h-10 place-items-center rounded-lg font-mono text-xs tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-30 ${isSelected ? "bg-accent font-bold text-[#111827]" : isToday ? "border border-active text-accent" : "text-secondary hover:bg-hover hover:text-primary"}`}
                tabIndex={index === focusIndex ? 0 : -1}
              >{day}</button>;
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function CalendarIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0 text-muted"><rect x="2.5" y="4" width="15" height="13" rx="2" stroke="currentColor" strokeWidth="1.4"/><path d="M6 2.5v3M14 2.5v3M3 8h14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg>;
}
