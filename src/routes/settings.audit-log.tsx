import { createFileRoute } from "@tanstack/react-router";
import { AuditAdminPage } from "@/components/pms/admin/audit-page";
import { AdminOnly } from "@/components/pms/admin/shared";
export const Route = createFileRoute("/settings/audit-log")({
  head: () => ({
    meta: [
      { title: "Audit log · The Halden" },
      {
        name: "description",
        content: "Audit log at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Audit log · The Halden" },
      {
        property: "og:description",
        content: "Audit log at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AdminOnly>
      <AuditAdminPage />
    </AdminOnly>
  ),
});
