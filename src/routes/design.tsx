import { createFileRoute } from "@tanstack/react-router";
import { DesignPage } from "@/components/pms/design-page";
export const Route = createFileRoute("/design")({
  head: () => ({
    meta: [
      { title: "Design system · The Halden" },
      { name: "description", content: "Design system for The Halden hotel staff workspace." },
      { property: "og:title", content: "Design system · The Halden" },
      {
        property: "og:description",
        content: "Design system for The Halden hotel staff workspace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DesignPage,
});
