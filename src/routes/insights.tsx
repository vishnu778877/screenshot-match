import { createFileRoute } from "@tanstack/react-router";
import { SectionPage } from "@/components/pms/section-page";
export const Route = createFileRoute("/insights")({
  head: () => ({
    meta: [
      { title: "Insights · The Halden" },
      {
        name: "description",
        content: "Insights at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Insights · The Halden" },
      {
        property: "og:description",
        content: "Insights at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SectionPage title="Insights" kind="insights" />,
});
