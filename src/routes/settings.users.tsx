import { createFileRoute } from "@tanstack/react-router";
import { UsersAdminPage } from "@/components/pms/admin/users-page";
import { AdminOnly } from "@/components/pms/admin/shared";
export const Route = createFileRoute("/settings/users")({
  head: () => ({
    meta: [
      { title: "Users & roles · The Halden" },
      {
        name: "description",
        content:
          "Users & roles at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Users & roles · The Halden" },
      {
        property: "og:description",
        content:
          "Users & roles at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AdminOnly>
      <UsersAdminPage />
    </AdminOnly>
  ),
});
