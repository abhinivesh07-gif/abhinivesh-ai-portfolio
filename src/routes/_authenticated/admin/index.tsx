import { createFileRoute } from "@tanstack/react-router";

import { PortfolioEditor } from "@/components/admin/PortfolioEditor";
import type { EditorTab } from "@/components/portfolio/OwnerControls";

const VALID_TABS: EditorTab[] = [
  "projects",
  "certificates",
  "skills",
  "experience",
  "achievements",
  "education",
  "profile",
];

function parseTab(value: unknown): EditorTab {
  return typeof value === "string" && VALID_TABS.includes(value as EditorTab)
    ? (value as EditorTab)
    : "projects";
}

const title = "Portfolio Owner Studio — Abhinivesh Purushothaman";
const description = "Owner-only studio for editing projects, certificates, skills, experience, achievements, and profile.";

export const Route = createFileRoute("/_authenticated/admin/")({
  validateSearch: (search) => ({ tab: parseTab(search["tab"]) }),
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminIndexPage,
});

function AdminIndexPage() {
  const { tab } = Route.useSearch();
  return <PortfolioEditor initialTab={tab} />;
}
