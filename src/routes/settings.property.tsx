import { createFileRoute } from "@tanstack/react-router";
import { SectionPage } from "@/components/pms/section-page";
export const Route = createFileRoute("/settings/property")({
  head: () => ({
    meta: [
      { title: "Property · The Halden" },
      {
        name: "description",
        content: "Property at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Property · The Halden" },
      {
        property: "og:description",
        content: "Property at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SectionPage title="Property" kind="settings/property" />,
});
