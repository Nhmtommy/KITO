import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import CommandPalette from "./command-palette";
import ThemeToggle from "./theme-toggle";
import PwaInstallButton from "./pwa-install-button";

const navigation = [
  { href: "/dashboard", label: "Overview", icon: "grid" },
  { href: "/documents", label: "Proformas", icon: "documents" },
  { href: "/clients", label: "Customers", icon: "users" },
  { href: "/settings", label: "Business profile", icon: "settings" },
] as const;

type Section = (typeof navigation)[number]["href"];

export default function AppShell({
  active,
  eyebrow = "Kito workspace",
  title,
  description,
  action,
  children,
}: {
  active: Section;
  eyebrow?: string;
  title: string;
  description: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background text-primary print:bg-white print:text-zinc-900">
      <a href="#main-content" className="skip-link print:hidden">Skip to content</a>
      <div className="mx-auto flex min-h-screen max-w-[1600px] print:block print:min-h-0 print:max-w-none">
        <aside className="hidden w-[252px] shrink-0 flex-col border-r border-border-subtle bg-surface px-4 py-6 md:flex print:hidden">
          <Link href="/dashboard" aria-label="Kito home" className="block rounded-xl p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            <span className="block px-1.5 py-1">
              <Image src="/kito-logo.png" alt="Kito — Create. Automate. Grow." width={1224} height={469} priority className="h-auto w-full brightness-75 dark:hidden" />
              <Image src="/kito-logo-dark.png" alt="" aria-hidden="true" width={1224} height={469} priority className="hidden h-auto w-full dark:block" />
            </span>
          </Link>

          <div className="mt-9 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-muted">Workspace</div>
          <nav aria-label="Primary" className="mt-3 space-y-1">
            {navigation.map((item) => {
              const selected = active === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={selected ? "page" : undefined}
                  className={`nav-link ${selected ? "nav-link-active" : "text-secondary hover:bg-hover/60 hover:text-primary"}`}
                >
                  <NavIcon kind={item.icon} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto rounded-2xl border border-border-subtle bg-card/65 p-4 shadow-card">
            <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-success shadow-[0_0_12px_var(--accent-success)]"/><span className="text-xs font-semibold text-primary">Local workspace</span></div>
            <p className="mt-2 text-xs leading-5 text-muted">Your proformas are saved in your Supabase project.</p>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 border-b border-border-subtle bg-surface/90 px-4 py-3 backdrop-blur-xl sm:px-7 print:hidden">
            <div className="flex flex-wrap items-center gap-2 md:flex-nowrap md:justify-between md:gap-4">
              <Link href="/dashboard" aria-label="Kito home" className="flex shrink-0 items-center gap-2 font-bold tracking-tight text-primary md:hidden"><span className="grid h-9 w-9 shrink-0 place-items-center"><Image src="/kito-symbol.png" alt="" aria-hidden="true" width={409} height={378} priority className="h-8 w-8 brightness-75 object-contain" /></span><span>Kito</span></Link>
              <div className="order-3 w-full min-w-0 md:order-none md:w-auto md:flex-1"><CommandPalette /></div>
              <div className="order-2 ml-auto flex shrink-0 items-center gap-1.5 md:order-none md:ml-0 md:gap-2">
                <PwaInstallButton />
                <ThemeToggle />
                {action && <div className="shrink-0">{action}</div>}
              </div>
            </div>
            <nav aria-label="Primary" className="mt-3 flex gap-2 overflow-x-auto md:hidden">
              {navigation.map((item) => {
                const selected = active === item.href;
                return <Link key={item.href} href={item.href} aria-current={selected ? "page" : undefined} className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold ${selected ? "bg-accent/10 text-accent" : "text-secondary hover:bg-hover/60"}`}>{item.label}</Link>;
              })}
            </nav>
          </header>

          <main id="main-content" className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-7 sm:py-9 print:max-w-none print:p-0">
            <div className="mb-7 flex flex-wrap items-end justify-between gap-4 sm:mb-9 print:hidden">
              <div className="max-w-3xl">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-accent">{eyebrow}</p>
                <h1 className="mt-2 text-2xl font-bold tracking-[-0.04em] text-primary sm:text-3xl">{title}</h1>
                <p className="mt-2 text-sm leading-6 text-secondary">{description}</p>
              </div>
            </div>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}

function NavIcon({ kind }: { kind: (typeof navigation)[number]["icon"] }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    documents: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1a1.7 1.7 0 0 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 0 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 1 1-2.4-2.4l.1-.1A1.7 1.7 0 0 0 4.2 12h-.2a1.7 1.7 0 0 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 1 1 2.4-2.4l.1.1A1.7 1.7 0 0 0 10.7 2h.2a1.7 1.7 0 0 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 1 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 0 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z"/></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px] shrink-0">{paths[kind]}</svg>;
}
