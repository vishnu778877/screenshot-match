import { createFileRoute } from "@tanstack/react-router";
import { SectionPage } from "@/components/pms/section-page";
export const Route = createFileRoute("/settings/ai")({
  head: () => ({
    meta: [
      { title: "AI settings · The Halden" },
      {
        name: "description",
        content: "AI settings at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "AI settings · The Halden" },
      {
        property: "og:description",
        content: "AI settings at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SectionPage title="AI settings" kind="settings/ai" />,
});
