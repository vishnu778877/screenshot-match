import { useWorkspace } from "@/lib/pms/store";
import { createFileRoute } from "@tanstack/react-router";
import { OperationsBoundary } from "@/components/pms/operations/shared";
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
  component: () => (
    <OperationsBoundary>
      <PreferencesPage key={useWorkspace.getState().role} />
    </OperationsBoundary>
  ),
});
