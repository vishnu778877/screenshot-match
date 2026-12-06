import { createFileRoute } from "@tanstack/react-router";
import { TodayPage } from "@/components/pms/today";
import {
  OperationsBoundary,
  OperationsLoading,
  OperationsError,
} from "@/components/pms/operations/shared";
import { workspaceOptions } from "@/lib/pms/workflow-api";
import { settingsOptions } from "@/lib/pms/settings-api";
import { useWorkspace } from "@/lib/pms/store";
export const Route = createFileRoute("/today")({
  head: () => ({
    meta: [
      { title: "Today · The Halden" },
      {
        name: "description",
        content: "Today at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Today · The Halden" },
      {
        property: "og:description",
        content: "Today at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context }) => {
    if (typeof window === "undefined") return;
    const id = useWorkspace.getState().propertyId;
    await Promise.all([
      context.queryClient.ensureQueryData(workspaceOptions(id)),
      context.queryClient.ensureQueryData(settingsOptions(id)),
    ]);
  },
  pendingComponent: OperationsLoading,
  errorComponent: OperationsError,
  component: () => (
    <OperationsBoundary>
      <TodayPage />
    </OperationsBoundary>
  ),
});
