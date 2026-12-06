import { createFileRoute } from "@tanstack/react-router";
import { AiPolicyPage } from "@/components/pms/admin/ai-policy";
import { AdminOnly } from "@/components/pms/admin/shared";
import {
  OperationsBoundary,
  OperationsLoading,
  OperationsError,
} from "@/components/pms/operations/shared";
import { workspaceOptions } from "@/lib/pms/workflow-api";
import { settingsOptions } from "@/lib/pms/settings-api";
import { useWorkspace } from "@/lib/pms/store";
export const Route = createFileRoute("/settings/ai")({
  head: () => ({
    meta: [
      { title: "AI settings · The Halden" },
      {
        name: "description",
        content: "AI settings at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "AI settings · The Halden" },
      {
        property: "og:description",
        content: "AI settings at The Halden. Hotel staff operations and daily property management.",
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
      <AdminOnly>
        <AiPolicyPage />
      </AdminOnly>
    </OperationsBoundary>
  ),
});
