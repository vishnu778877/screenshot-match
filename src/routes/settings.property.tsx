import { createFileRoute } from "@tanstack/react-router";
import { PropertyPage } from "@/components/pms/settings/property-page";
import { SettingsBoundary, SettingsLoading, SettingsError } from "@/components/pms/settings/shared";
import { settingsOptions } from "@/lib/pms/settings-api";
import { useWorkspace } from "@/lib/pms/store";
export const Route = createFileRoute("/settings/property")({
  head: () => ({
    meta: [
      { title: "Property · The Halden" },
      {
        name: "description",
        content: "Property at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Property · The Halden" },
      {
        property: "og:description",
        content: "Property at The Halden. Hotel staff operations and daily property management.",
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
      <PropertyPage />
    </SettingsBoundary>
  ),
});
