import { createFileRoute } from "@tanstack/react-router";
import { RoomTypesPage } from "@/components/pms/settings/room-types-page";
import { SettingsBoundary, SettingsLoading, SettingsError } from "@/components/pms/settings/shared";
import { settingsOptions } from "@/lib/pms/settings-api";
import { useWorkspace } from "@/lib/pms/store";
export const Route = createFileRoute("/settings/room-types")({
  head: () => ({
    meta: [
      { title: "Room types · The Halden" },
      {
        name: "description",
        content: "Room types at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Room types · The Halden" },
      {
        property: "og:description",
        content: "Room types at The Halden. Hotel staff operations and daily property management.",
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
      <RoomTypesPage />
    </SettingsBoundary>
  ),
});
