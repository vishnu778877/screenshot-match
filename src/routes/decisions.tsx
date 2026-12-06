import { createFileRoute } from "@tanstack/react-router";
import { SectionPage } from "@/components/pms/section-page";
export const Route = createFileRoute("/decisions")({
  head: () => ({
    meta: [
      { title: "Decisions · The Halden" },
      {
        name: "description",
        content: "Decisions at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Decisions · The Halden" },
      {
        property: "og:description",
        content: "Decisions at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SectionPage title="Decisions" kind="decisions" />,
});
