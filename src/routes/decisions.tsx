import { createFileRoute } from "@tanstack/react-router";
import { DecisionsPage } from "@/components/pms/operations/decisions-page";
import {
  OperationsBoundary,
  OperationsLoading,
  OperationsError,
} from "@/components/pms/operations/shared";
import { workspaceOptions } from "@/lib/pms/workflow-api";
import { settingsOptions } from "@/lib/pms/settings-api";
import { useWorkspace } from "@/lib/pms/store";
export const Route = createFileRoute("/decisions")({
  head: () => ({
    meta: [
      { title: "Decisions · The Halden" },
      {
        name: "description",
        content: "Decisions at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Decisions · The Halden" },
      {
        property: "og:description",
        content: "Decisions at The Halden. Hotel staff operations and daily property management.",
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
      <DecisionsPage />
    </OperationsBoundary>
  ),
});
