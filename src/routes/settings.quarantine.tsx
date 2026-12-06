import { AdminOnly } from "@/components/pms/admin/shared";
import { createFileRoute } from "@tanstack/react-router";
import { QuarantinePage } from "@/components/pms/operations/ai-settings";
import {
  OperationsBoundary,
  OperationsLoading,
  OperationsError,
} from "@/components/pms/operations/shared";
import { workspaceOptions } from "@/lib/pms/workflow-api";
import { useWorkspace } from "@/lib/pms/store";
export const Route = createFileRoute("/settings/quarantine")({
  head: () => ({
    meta: [
      { title: "Quarantine · The Halden" },
      {
        name: "description",
        content: "Quarantine for The Halden staff: reviewed AI activity and safe human decisions.",
      },
      { property: "og:title", content: "Quarantine · The Halden" },
      {
        property: "og:description",
        content: "Quarantine for The Halden staff: reviewed AI activity and safe human decisions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context }) => {
    if (typeof window !== "undefined")
      await context.queryClient.ensureQueryData(
        workspaceOptions(useWorkspace.getState().propertyId),
      );
  },
  pendingComponent: OperationsLoading,
  errorComponent: OperationsError,
  component: () => (
    <AdminOnly>
      <QuarantinePage />
    </AdminOnly>
  ),
});
