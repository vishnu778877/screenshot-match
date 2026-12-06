import { createFileRoute } from "@tanstack/react-router";
import { RoomsPage } from "@/components/pms/settings/rooms-page";
import { SettingsBoundary, SettingsLoading, SettingsError } from "@/components/pms/settings/shared";
import { settingsOptions } from "@/lib/pms/settings-api";
import { useWorkspace } from "@/lib/pms/store";
export const Route = createFileRoute("/settings/rooms")({
  head: () => ({
    meta: [
      { title: "Room inventory settings · The Halden" },
      {
        name: "description",
        content: "Rooms at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Room inventory settings · The Halden" },
      {
        property: "og:description",
        content: "Rooms at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  ssr: false,
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(settingsOptions(useWorkspace.getState().propertyId)),
  pendingComponent: SettingsLoading,
  errorComponent: SettingsError,
  component: () => (
    <SettingsBoundary>
      <RoomsPage />
    </SettingsBoundary>
  ),
});
