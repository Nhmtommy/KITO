"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const commands = [
  { label: "Overview", description: "Open your proforma dashboard", href: "/dashboard", keywords: "home dashboard" },
  { label: "Proformas", description: "Browse recent and all saved proformas", href: "/documents", keywords: "documents quotes estimates saved" },
  { label: "New proforma", description: "Prepare a customer estimate", href: "/documents/new", keywords: "create quote estimate" },
  { label: "Customers", description: "Manage saved customer details", href: "/clients", keywords: "clients contacts" },
  { label: "Business profile", description: "Update company and payment details", href: "/settings", keywords: "settings company" },
];

export default function CommandPalette() {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const filteredCommands = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return commands;
    return commands.filter((command) =>
      `${command.label} ${command.description} ${command.keywords}`.toLowerCase().includes(normalized),
    );
  }, [query]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setQuery("");
        setActiveIndex(0);
        setOpen(true);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      inputRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function navigate(href: string) {
    setOpen(false);
    setQuery("");
    router.push(href);
  }

  const selectedIndex = filteredCommands.length ? Math.min(activeIndex, filteredCommands.length - 1) : 0;

  return (
    <>
      <button
        type="button"
        onClick={() => { setQuery(""); setActiveIndex(0); setOpen(true); }}
        aria-label="Open command palette"
        className="flex h-11 w-11 shrink-0 items-center justify-center gap-3 rounded-btn border border-border-subtle bg-card/70 text-left text-sm text-secondary transition hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent lg:w-full lg:max-w-sm lg:justify-between lg:px-3"
      >
        <span className="flex min-w-0 items-center gap-2.5"><SearchIcon /><span className="hidden truncate lg:inline">Search commands…</span></span>
        <kbd className="hidden shrink-0 rounded-md border border-border-subtle bg-surface px-2 py-1 font-mono text-[10px] text-muted xl:inline">⌘ K</kbd>
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="command-title"
        onCancel={(event) => { event.preventDefault(); setOpen(false); setQuery(""); }}
        onClick={(event) => { if (event.target === dialogRef.current) { setOpen(false); setQuery(""); } }}
        className="command-dialog m-auto w-[min(92vw,600px)] overflow-hidden rounded-2xl border border-border-subtle bg-glass p-0 text-primary shadow-card backdrop:bg-black/70 backdrop:backdrop-blur-sm"
      >
        <h2 id="command-title" className="sr-only">Kito command palette</h2>
        <div className="flex items-center gap-3 border-b border-border-subtle px-5">
          <SearchIcon />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" && filteredCommands.length) {
                event.preventDefault();
                setActiveIndex((index) => (index + 1) % filteredCommands.length);
              } else if (event.key === "ArrowUp" && filteredCommands.length) {
                event.preventDefault();
                setActiveIndex((index) => (index - 1 + filteredCommands.length) % filteredCommands.length);
              } else if (event.key === "Enter" && filteredCommands.length) {
                event.preventDefault();
                navigate(filteredCommands[selectedIndex].href);
              }
            }}
            placeholder="Where would you like to go?"
            className="min-h-14 min-w-0 flex-1 bg-transparent text-sm text-primary outline-none placeholder:text-muted"
            aria-label="Search commands"
            aria-controls="command-results"
            aria-activedescendant={filteredCommands[selectedIndex] ? `command-${selectedIndex}` : undefined}
          />
          <kbd className="rounded-md border border-border-subtle bg-surface px-2 py-1 font-mono text-[10px] text-muted">ESC</kbd>
        </div>
        <div className="p-3">
          <p className="px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-muted">Quick actions</p>
          {filteredCommands.length ? (
            <div id="command-results" role="listbox" aria-label="Command results">
              {filteredCommands.map((command, index) => (
                <button
                  key={command.href}
                  id={`command-${index}`}
                  type="button"
                  role="option"
                  aria-selected={selectedIndex === index}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => navigate(command.href)}
                  className={`group flex min-h-14 w-full items-center justify-between rounded-xl px-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${selectedIndex === index ? "bg-hover/70" : "hover:bg-hover/70"}`}
                >
                  <span><span className="block text-sm font-semibold text-primary">{command.label}</span><span className="mt-0.5 block text-xs text-muted">{command.description}</span></span>
                  <span aria-hidden="true" className="font-mono text-xs text-muted transition group-hover:translate-x-0.5 group-hover:text-accent">↵</span>
                </button>
              ))}
            </div>
          ) : <p className="px-3 py-8 text-center text-sm text-muted">No matching commands</p>}
        </div>
        <div className="flex items-center justify-between border-t border-border-subtle px-5 py-3 text-[11px] text-muted"><span>Kito workspace</span><span>↑ ↓ navigate · ESC close</span></div>
      </dialog>
    </>
  );
}

function SearchIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0 text-muted"><circle cx="8.7" cy="8.7" r="5.7" stroke="currentColor" strokeWidth="1.5"/><path d="m13 13 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>;
}
