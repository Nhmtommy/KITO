"use client";

import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { itemCatalog } from "./item-catalog";

export default function ItemPredictionInput({ value, onChange, className }: {
  value: string;
  onChange: (value: string) => void;
  className: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [selectedUnit, setSelectedUnit] = useState("");
  const suggestions = useMemo(() => {
    const query = value.trim().toLocaleLowerCase();
    if (!query) return [];
    return itemCatalog
      .map((entry, index) => ({ ...entry, index, nameLower: entry.name.toLocaleLowerCase() }))
      .filter((entry) => entry.nameLower.includes(query))
      .sort((a, b) => Number(!a.nameLower.startsWith(query)) - Number(!b.nameLower.startsWith(query)) || a.name.localeCompare(b.name))
      .slice(0, 8);
  }, [value]);

  function choose(name: string, unit: string) {
    onChange(name);
    setSelectedUnit(unit);
    setOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && suggestions.length) {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => (current + 1) % suggestions.length);
    } else if (event.key === "ArrowUp" && suggestions.length) {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => current <= 0 ? suggestions.length - 1 : current - 1);
    } else if (event.key === "Enter" && open && activeIndex >= 0 && suggestions[activeIndex]) {
      event.preventDefault();
      const entry = suggestions[activeIndex];
      choose(entry.name, entry.unit);
    } else if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  return (
    <div className="relative">
      <input
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setSelectedUnit("");
          setOpen(Boolean(event.target.value.trim()));
          setActiveIndex(-1);
        }}
        onFocus={() => { if (value.trim()) setOpen(true); }}
        onBlur={() => { setOpen(false); setActiveIndex(-1); }}
        onKeyDown={handleKeyDown}
        placeholder="Brake pads, labour…"
        className={className}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open && suggestions.length > 0}
        aria-controls={`${id}-listbox`}
        aria-activedescendant={open && activeIndex >= 0 ? `${id}-option-${suggestions[activeIndex]?.index}` : undefined}
        required
      />
      {selectedUnit && <p className="mt-1 text-[11px] font-medium text-muted">Catalog unit: {selectedUnit}</p>}
      {open && suggestions.length > 0 && (
        <ul id={`${id}-listbox`} role="listbox" className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-border-subtle bg-surface p-1 shadow-card">
          {suggestions.map((entry, index) => (
            <li
              key={entry.index}
              id={`${id}-option-${entry.index}`}
              role="option"
              aria-selected={index === activeIndex}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(entry.name, entry.unit)}
              className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm ${index === activeIndex ? "bg-hover text-primary" : "text-secondary hover:bg-hover/70 hover:text-primary"}`}
            >
              <span className="min-w-0 truncate">{entry.name}<span className="ml-2 text-[10px] text-muted">{entry.category}</span></span>
              {entry.unit && <span className="shrink-0 text-[10px] font-semibold uppercase text-muted">{entry.unit}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
