export const projectFlows = [
  {
    id: "overview",
    label: "Project overview",
    description: "Main components, integrations, and the separate legacy app.",
    file: "overview.html",
  },
  {
    id: "auth-workspace",
    label: "Sign-in and workspace",
    description: "Account access, company selection, office scope, and profile setup.",
    file: "auth-workspace.html",
  },
  {
    id: "proforma",
    label: "Customers and proformas",
    description: "Create, save, view, confirm, and export customer proformas.",
    file: "proforma.html",
  },
  {
    id: "team",
    label: "Team access",
    description: "Invitation checks, invitation records, and team access controls.",
    file: "team.html",
  },
  {
    id: "admin",
    label: "Platform administration",
    description: "Admin access, account visibility, and company suspension safeguards.",
    file: "admin.html",
  },
  {
    id: "second-app",
    label: "Standalone Second app",
    description: "Express routes, invoice transactions, and local SQLite records.",
    file: "second-app.html",
  },
] as const;

export type ProjectFlowId = (typeof projectFlows)[number]["id"];
