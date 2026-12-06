import { createFileRoute } from "@tanstack/react-router";
import { PreferencesPage } from "@/components/pms/preferences";
export const Route = createFileRoute("/preferences")({
  head: () => ({
    meta: [
      { title: "My preferences · The Halden" },
      { name: "description", content: "My preferences for The Halden hotel staff workspace." },
      { property: "og:title", content: "My preferences · The Halden" },
      {
        property: "og:description",
        content: "My preferences for The Halden hotel staff workspace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PreferencesPage,
});
