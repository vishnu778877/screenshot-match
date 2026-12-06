import { createFileRoute } from "@tanstack/react-router";
import { SectionPage } from "@/components/pms/section-page";
export const Route = createFileRoute("/settings/room-types")({
  head: () => ({
    meta: [
      { title: "Room types · The Halden" },
      {
        name: "description",
        content: "Room types at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Room types · The Halden" },
      {
        property: "og:description",
        content: "Room types at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SectionPage title="Room types" kind="settings/room-types" />,
});
