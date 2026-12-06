import { createFileRoute } from "@tanstack/react-router";
import { TenantAdminPage } from "@/components/pms/admin/tenant-security";
import { AdminOnly } from "@/components/pms/admin/shared";
export const Route = createFileRoute("/settings/tenant")({
  head: () => ({
    meta: [
      { title: "Tenant settings · The Halden" },
      {
        name: "description",
        content:
          "Tenant settings at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Tenant settings · The Halden" },
      {
        property: "og:description",
        content:
          "Tenant settings at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AdminOnly>
      <TenantAdminPage />
    </AdminOnly>
  ),
});
