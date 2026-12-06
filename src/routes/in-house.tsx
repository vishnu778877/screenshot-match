import { createFileRoute } from "@tanstack/react-router";
import { SectionPage } from "@/components/pms/section-page";
export const Route = createFileRoute("/in-house")({
  head: () => ({
    meta: [
      { title: "In-house · The Halden" },
      {
        name: "description",
        content: "In-house at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "In-house · The Halden" },
      {
        property: "og:description",
        content: "In-house at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SectionPage title="In-house" kind="in-house" />,
});
