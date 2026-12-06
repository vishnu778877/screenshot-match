import { createFileRoute } from "@tanstack/react-router";
import { SectionPage } from "@/components/pms/section-page";
export const Route = createFileRoute("/arrivals")({
  head: () => ({
    meta: [
      { title: "Arrivals · The Halden" },
      {
        name: "description",
        content: "Arrivals at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Arrivals · The Halden" },
      {
        property: "og:description",
        content: "Arrivals at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SectionPage title="Arrivals" kind="arrivals" />,
});
