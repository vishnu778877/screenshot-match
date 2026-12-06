import { createFileRoute } from "@tanstack/react-router";
import { SectionPage } from "@/components/pms/section-page";
export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing & channels · The Halden" },
      {
        name: "description",
        content:
          "Pricing & channels at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Pricing & channels · The Halden" },
      {
        property: "og:description",
        content:
          "Pricing & channels at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SectionPage title="Pricing & channels" kind="pricing" />,
});
