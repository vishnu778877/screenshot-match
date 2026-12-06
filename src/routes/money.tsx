import { createFileRoute } from "@tanstack/react-router";
import { SectionPage } from "@/components/pms/section-page";
export const Route = createFileRoute("/money")({
  head: () => ({
    meta: [
      { title: "Money · The Halden" },
      {
        name: "description",
        content: "Money at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Money · The Halden" },
      {
        property: "og:description",
        content: "Money at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SectionPage title="Money" kind="money" />,
});
