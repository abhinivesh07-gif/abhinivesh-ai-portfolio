import { createFileRoute } from "@tanstack/react-router";

import { PortfolioEditor } from "@/components/admin/PortfolioEditor";

const title = "Certificate Editor — Abhinivesh Purushothaman";
const description = "Owner-only editor for the live portfolio certificate collection and its GitHub copy.";

export const Route = createFileRoute("/_authenticated/admin/certificates")({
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
  component: CertificateAdminPage,
});

function CertificateAdminPage() {
  return <PortfolioEditor initialTab="certificates" />;
}
