import { AdminOnly } from "@/components/pms/admin/shared";
import { createFileRoute } from "@tanstack/react-router";
import { AiImportPage } from "@/components/pms/operations/ai-settings";
import {
  OperationsBoundary,
  OperationsLoading,
  OperationsError,
} from "@/components/pms/operations/shared";
import { workspaceOptions } from "@/lib/pms/workflow-api";
import { settingsOptions } from "@/lib/pms/settings-api";
import { useWorkspace } from "@/lib/pms/store";
export const Route = createFileRoute("/settings/ai-import")({
  head: () => ({
    meta: [
      { title: "AI setup import · The Halden" },
      {
        name: "description",
        content:
          "AI setup import at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "AI setup import · The Halden" },
      {
        property: "og:description",
        content:
          "AI setup import at The Halden. Hotel staff operations and daily property management.",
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
    <AdminOnly>
      <AiImportPage />
    </AdminOnly>
  ),
});
