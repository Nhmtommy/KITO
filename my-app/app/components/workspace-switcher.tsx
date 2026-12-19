"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";

type Workspace = { id: string; name: string; role: string };
export default function WorkspaceSwitcher({ workspaces, activeBusinessId, offices, activeOfficeId }: { workspaces: Workspace[]; activeBusinessId: string | null; offices: Array<{ id: string; name: string }>; activeOfficeId: string | null }) {
  const router = useRouter();
  const id = useId();
  const [busy, setBusy] = useState(false);
  async function change(businessId: string, officeId?: string) {
    setBusy(true);
    await fetch("/api/workspace/select", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ businessId, officeId }) });
    router.refresh(); setBusy(false);
  }
  if (!workspaces.length) return null;
  const active = workspaces.find((workspace) => workspace.id === activeBusinessId) ?? workspaces[0];
  return <div className="flex min-w-0 max-w-full flex-col gap-2 lg:flex-row lg:items-center">
    {workspaces.length > 1 && <><label className="sr-only" htmlFor={`${id}-company`}>Company</label>
      <select id={`${id}-company`} disabled={busy} value={active.id} onChange={(event) => void change(event.target.value)} className="field-control !min-h-11 !py-1 text-xs lg:!w-auto lg:max-w-40">{workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}</select></>}
    {offices.length > 1 && <><label className="sr-only" htmlFor={`${id}-office`}>Office</label>
      <select id={`${id}-office`} disabled={busy} value={activeOfficeId ?? offices[0]?.id} onChange={(event) => void change(active.id, event.target.value)} className="field-control !min-h-11 !py-1 text-xs lg:!w-auto lg:max-w-32">{offices.map((office) => <option key={office.id} value={office.id}>{office.name}</option>)}</select></>}
  </div>;
}
