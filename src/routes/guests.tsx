import { createFileRoute } from "@tanstack/react-router";
import { GuestsPage } from "@/components/pms/operations/guests-page";
import {
  OperationsBoundary,
  OperationsLoading,
  OperationsError,
} from "@/components/pms/operations/shared";
import { workspaceOptions } from "@/lib/pms/workflow-api";
import { settingsOptions } from "@/lib/pms/settings-api";
import { useWorkspace } from "@/lib/pms/store";
export const Route = createFileRoute("/guests")({
  head: () => ({
    meta: [
      { title: "Guests · The Halden" },
      {
        name: "description",
        content: "Guests at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Guests · The Halden" },
      {
        property: "og:description",
        content: "Guests at The Halden. Hotel staff operations and daily property management.",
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
  validateSearch: (s: Record<string,unknown>): {record?:string;newReservation?:boolean;view?:string} => ({...(typeof s['record']==='string'?{record:s['record']}:{}),...(s['newReservation']===true||s['newReservation']==='true'?{newReservation:true}:{}),...(typeof s['view']==='string'?{view:s['view']}: {})}),
  component: () => { const s=Route.useSearch(); return <OperationsBoundary><GuestsPage {...s}/></OperationsBoundary>; },
});
