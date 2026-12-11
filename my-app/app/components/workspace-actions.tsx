import Link from "next/link";

export default function WorkspaceActions({ canCreateCustomer = true }: { canCreateCustomer?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href="/documents/new" className="button-primary">New proforma <span aria-hidden="true">↗</span></Link>
      {canCreateCustomer && <Link href="/clients?new=1" className="button-secondary">New customer <span aria-hidden="true">↗</span></Link>}
    </div>
  );
}
