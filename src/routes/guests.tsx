import { createFileRoute } from "@tanstack/react-router";
import { SectionPage } from "@/components/pms/section-page";
export const Route = createFileRoute("/guests")({
  head: () => ({
    meta: [
      { title: "Guests · The Halden" },
      {
        name: "description",
        content: "Guests at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Guests · The Halden" },
      {
        property: "og:description",
        content: "Guests at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SectionPage title="Guests" kind="guests" />,
});
