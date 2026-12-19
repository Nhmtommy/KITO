import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import CommandPalette from "./command-palette";
import ThemeToggle from "./theme-toggle";
import PwaInstallButton from "./pwa-install-button";
import WorkspaceSwitcher from "./workspace-switcher";
import MobileHeaderMenu from "./mobile-header-menu";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUser, getWorkspaceAccess, getWorkspaceBusinesses, isManagerRole } from "@/lib/business";

/* eslint-disable @next/next/no-img-element -- Company logos are hosted in Supabase Storage. */

const navigation = [
  { href: "/dashboard", label: "Overview", icon: "grid" },
  { href: "/documents", label: "Proformas", icon: "documents" },
  { href: "/clients", label: "Customers", icon: "users" },
  { href: "/team", label: "Team access", icon: "users" },
  { href: "/platform-admin", label: "Platform admin", icon: "settings" },
  { href: "/settings", label: "Business profile", icon: "settings" },
] as const;

type Section = (typeof navigation)[number]["href"];

export default async function AppShell({
  active,
  eyebrow = "Kito workspace",
  title,
  description,
  action,
  businessName,
  businessLogoUrl,
  children,
}: {
  active: Section;
  eyebrow?: string;
  title: string;
  description: string;
  action?: ReactNode;
  businessName?: string;
  businessLogoUrl?: string | null;
  children: ReactNode;
}) {
  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  const [workspaces, access] = await Promise.all([
    getWorkspaceBusinesses(supabase, user?.id ?? null),
    getWorkspaceAccess(supabase, user?.id ?? null),
  ]);
  const { data: admin } = user ? await supabase.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle() : { data: null };
  const canManageBusinessProfile = !access || isManagerRole(access.role);
  const visibleNavigation = navigation.filter((item) => {
    if (item.href === "/team") return Boolean(access && isManagerRole(access.role));
    if (item.href === "/platform-admin") return Boolean(admin);
    if (item.href === "/settings") return canManageBusinessProfile;
    return true;
  });
  return (
    <div className="min-h-screen text-primary print:bg-white print:text-zinc-900">
      <a href="#main-content" className="skip-link print:hidden">Skip to content</a>
      <div className="mx-auto flex min-h-screen max-w-[1600px] print:block print:min-h-0 print:max-w-none">
        <aside className="workspace-sidebar sticky top-0 hidden h-dvh w-[240px] shrink-0 flex-col overflow-y-auto border-r border-border-subtle bg-surface px-4 py-6 lg:flex print:hidden">
          <Link href="/dashboard" aria-label="Kito home" className="block rounded-xl p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            <span className="block px-1.5 py-1">
              <Image src="/kito-logo.png" alt="Kito — Create. Automate. Grow." width={1224} height={469} priority className="h-auto w-full brightness-75 dark:hidden" />
              <Image src="/kito-logo-dark.png" alt="" aria-hidden="true" width={1224} height={469} priority className="hidden h-auto w-full dark:block" />
            </span>
          </Link>

          <div className="mt-9 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-muted">Workspace</div>
          <nav aria-label="Primary" className="mt-3 space-y-1">
            {visibleNavigation.map((item) => {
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

          {canManageBusinessProfile && <Link href="/settings" aria-label="Manage business profile" className="mt-auto flex min-w-0 items-center gap-3 rounded-2xl border border-border-subtle bg-card/65 p-3 shadow-card transition hover:border-border-active hover:bg-hover/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-zinc-200/70 bg-white p-1.5 dark:border-white/10">
              {businessLogoUrl ? <img src={businessLogoUrl} alt="" className="h-full w-full object-contain" /> : <span aria-hidden="true" className="text-sm font-extrabold uppercase tracking-wide text-orange-700">{businessName?.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("") || "K"}</span>}
            </span>
            <span className="min-w-0">
              <span className="block text-[9px] font-bold uppercase tracking-[0.16em] text-muted">Company</span>
              <span className="mt-1 block truncate text-sm font-bold text-primary">{businessName || "Set up your company"}</span>
              <span className="mt-0.5 block text-[10px] text-muted">Business profile <span aria-hidden="true">↗</span></span>
            </span>
          </Link>}
        </aside>

        <div className="min-w-0 flex-1">
          <header className="workspace-toolbar sticky top-0 z-20 border-b border-border-subtle bg-surface/95 px-4 py-2.5 backdrop-blur-xl sm:px-7 lg:py-3 print:hidden">
            <div className="mx-auto flex max-w-7xl items-center gap-3">
              <Link href="/dashboard" aria-label="Kito home" className="mr-auto flex min-w-0 items-center gap-2 font-bold tracking-tight text-primary lg:hidden">
                <Image src="/kito-symbol.png" alt="" aria-hidden="true" width={409} height={378} priority className="h-9 w-9 object-contain" />
                <span className="text-lg">Kito</span>
              </Link>
              <div className="lg:min-w-0 lg:flex-1"><CommandPalette /></div>
              <div className="hidden shrink-0 items-center gap-2 lg:flex">
                <WorkspaceSwitcher workspaces={workspaces} activeBusinessId={access?.business.id ?? null} offices={access?.offices ?? []} activeOfficeId={access?.office.id ?? null} />
                <PwaInstallButton /><ThemeToggle />
                <form action="/api/auth/logout" method="post"><button className="button-secondary !min-h-11 !px-3 text-xs" type="submit">Sign out</button></form>
              </div>
              <MobileHeaderMenu>
                <p className="px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-muted">Workspace</p>
                <nav aria-label="Primary" className="space-y-1">
                  {visibleNavigation.map((item) => <Link key={item.href} href={item.href} aria-current={active === item.href ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold ${active === item.href ? "bg-accent/10 text-accent" : "text-secondary hover:bg-hover"}`}>
                    <NavIcon kind={item.icon} />{item.label}
                  </Link>)}
                </nav>
                <div className="mt-3 space-y-3 border-t border-border-subtle pt-3">
                  <WorkspaceSwitcher workspaces={workspaces} activeBusinessId={access?.business.id ?? null} offices={access?.offices ?? []} activeOfficeId={access?.office.id ?? null} />
                  <div className="flex items-center gap-2">
                    <PwaInstallButton /><ThemeToggle />
                    <form action="/api/auth/logout" method="post"><button className="button-secondary !min-h-11" type="submit">Sign out</button></form>
                  </div>
                </div>
              </MobileHeaderMenu>
            </div>
          </header>

          <main id="main-content" className="mx-auto w-full max-w-7xl px-3 py-5 sm:px-7 sm:py-9 print:max-w-none print:p-0">
            <div className="page-heading mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-9 print:hidden">
              <div className="min-w-0 flex-1 basis-64">
                <p className="page-eyebrow text-[10px] font-bold uppercase tracking-[0.16em] text-accent">{eyebrow}</p>
                <h1 className="mt-2 text-2xl font-bold tracking-[-0.04em] text-primary sm:text-3xl">{title}</h1>
                <p className="mt-2 text-sm leading-6 text-secondary">{description}</p>
              </div>
              {action && <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{action}</div>}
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
