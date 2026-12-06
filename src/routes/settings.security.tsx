import { createFileRoute } from "@tanstack/react-router";
import { SectionPage } from "@/components/pms/section-page";
export const Route = createFileRoute("/settings/security")({
  head: () => ({
    meta: [
      { title: "Security · The Halden" },
      {
        name: "description",
        content: "Security at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Security · The Halden" },
      {
        property: "og:description",
        content: "Security at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SectionPage title="Security" kind="settings/security" />,
});
