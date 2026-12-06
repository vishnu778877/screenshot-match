import { createFileRoute } from "@tanstack/react-router";
import { SectionPage } from "@/components/pms/section-page";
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
  component: () => <SectionPage title="Tenant settings" kind="settings/tenant" />,
});
