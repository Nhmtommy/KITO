"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Workspace = { id: string; name: string; role: string };
export default function WorkspaceSwitcher({ workspaces, activeBusinessId, offices, activeOfficeId }: { workspaces: Workspace[]; activeBusinessId: string | null; offices: Array<{ id: string; name: string }>; activeOfficeId: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function change(businessId: string, officeId?: string) {
    setBusy(true);
    await fetch("/api/workspace/select", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ businessId, officeId }) });
    router.refresh(); setBusy(false);
  }
  if (!workspaces.length) return null;
  const active = workspaces.find((workspace) => workspace.id === activeBusinessId) ?? workspaces[0];
  return <div className="flex max-w-full shrink-0 items-center gap-1.5 md:flex-wrap md:gap-2">{workspaces.length > 1 && <label className="sr-only" htmlFor="active-company">Company</label>}{workspaces.length > 1 && <select id="active-company" disabled={busy} value={active.id} onChange={(event) => void change(event.target.value)} className="field-control !min-h-9 !w-auto max-w-[34vw] !py-1 text-xs md:max-w-48">{workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}</select>}{offices.length > 1 && <label className="sr-only" htmlFor="active-office">Office</label>}{offices.length > 1 && <select id="active-office" disabled={busy} value={activeOfficeId ?? offices[0]?.id} onChange={(event) => void change(active.id, event.target.value)} className="field-control !min-h-9 !w-auto max-w-[32vw] !py-1 text-xs md:max-w-40">{offices.map((office) => <option key={office.id} value={office.id}>{office.name}</option>)}</select>}</div>;
}
