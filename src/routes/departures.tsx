import { createFileRoute } from "@tanstack/react-router";
import { SectionPage } from "@/components/pms/section-page";
export const Route = createFileRoute("/departures")({
  head: () => ({
    meta: [
      { title: "Departures · The Halden" },
      {
        name: "description",
        content: "Departures at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Departures · The Halden" },
      {
        property: "og:description",
        content: "Departures at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SectionPage title="Departures" kind="departures" />,
});
