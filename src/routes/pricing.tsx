import { createFileRoute } from "@tanstack/react-router";
import { PricingPage } from "@/components/pms/settings/pricing-page";
import { SettingsBoundary, SettingsLoading, SettingsError } from "@/components/pms/settings/shared";
import { settingsOptions } from "@/lib/pms/settings-api";
import { useWorkspace } from "@/lib/pms/store";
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
  ssr: false,
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(settingsOptions(useWorkspace.getState().propertyId)),
  pendingComponent: SettingsLoading,
  errorComponent: SettingsError,
  component: () => (
    <SettingsBoundary>
      <PricingPage />
    </SettingsBoundary>
  ),
});
