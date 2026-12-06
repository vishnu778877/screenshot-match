import { createFileRoute } from "@tanstack/react-router";
import { SectionPage } from "@/components/pms/section-page";
export const Route = createFileRoute("/settings/rooms")({
  head: () => ({
    meta: [
      { title: "Rooms · The Halden" },
      {
        name: "description",
        content: "Rooms at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Rooms · The Halden" },
      {
        property: "og:description",
        content: "Rooms at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SectionPage title="Rooms" kind="settings/rooms" />,
});
