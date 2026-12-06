import { createFileRoute } from "@tanstack/react-router";
import { SectionPage } from "@/components/pms/section-page";
export const Route = createFileRoute("/no-permission")({
  head: () => ({
    meta: [
      { title: "No permission · The Halden" },
      {
        name: "description",
        content:
          "No permission at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "No permission · The Halden" },
      {
        property: "og:description",
        content:
          "No permission at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SectionPage title="No permission" kind="no-permission" />,
});
