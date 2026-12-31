import Link from "next/link";

const sections = [
  { href: "/platform-admin", label: "Admin overview", id: "overview" },
  { href: "/platform-admin/flows", label: "Project flows", id: "flows" },
] as const;

export default function AdminSectionNav({ active }: { active: (typeof sections)[number]["id"] }) {
  return (
    <nav aria-label="Platform administration sections" className="mb-6 flex flex-wrap gap-2 border-b border-border-subtle pb-4">
      {sections.map((section) => {
        const selected = section.id === active;
        return (
          <Link
            key={section.id}
            href={section.href}
            aria-current={selected ? "page" : undefined}
            className={`nav-link min-h-10 ${selected ? "nav-link-active" : "text-secondary hover:bg-hover/60 hover:text-primary"}`}
          >
            {section.label}
          </Link>
        );
      })}
    </nav>
  );
}
