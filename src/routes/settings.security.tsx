import { createFileRoute } from "@tanstack/react-router";
import { SecurityAdminPage } from "@/components/pms/admin/tenant-security";
import { AdminOnly } from "@/components/pms/admin/shared";
export const Route = createFileRoute("/settings/security")({
  head: () => ({
    meta: [
      { title: "Security · The Halden" },
      {
        name: "description",
        content: "Security at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Security · The Halden" },
      {
        property: "og:description",
        content: "Security at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AdminOnly>
      <SecurityAdminPage />
    </AdminOnly>
  ),
});
