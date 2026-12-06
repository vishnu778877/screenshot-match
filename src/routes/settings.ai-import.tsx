import { createFileRoute } from "@tanstack/react-router";
import { SectionPage } from "@/components/pms/section-page";
export const Route = createFileRoute("/settings/ai-import")({
  head: () => ({
    meta: [
      { title: "AI setup import · The Halden" },
      {
        name: "description",
        content:
          "AI setup import at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "AI setup import · The Halden" },
      {
        property: "og:description",
        content:
          "AI setup import at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SectionPage title="AI setup import" kind="settings/ai-import" />,
});
