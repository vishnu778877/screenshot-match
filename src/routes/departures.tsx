import { createFileRoute } from "@tanstack/react-router";
import { DayReservationsPage } from "@/components/pms/operations/bookings-page";
import {
  OperationsBoundary,
  OperationsLoading,
  OperationsError,
} from "@/components/pms/operations/shared";
import { workspaceOptions } from "@/lib/pms/workflow-api";
import { settingsOptions } from "@/lib/pms/settings-api";
import { useWorkspace } from "@/lib/pms/store";
export const Route = createFileRoute("/departures")({
  head: () => ({
    meta: [
      { title: "Departures · The Halden" },
      {
        name: "description",
        content: "Departures at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Departures · The Halden" },
      {
        property: "og:description",
        content: "Departures at The Halden. Hotel staff operations and daily property management.",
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
  validateSearch: (search: Record<string, unknown>): { date?: string; type?: string } => ({
    ...(typeof search["date"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(search["date"])
      ? { date: search["date"] }
      : {}),
    ...(typeof search["type"] === "string" ? { type: search["type"] } : {}),
  }),
  component: () => {
    const { date, type } = Route.useSearch();
    return (
      <OperationsBoundary>
        <DayReservationsPage
          day="departures"
          {...(date ? { date } : {})}
          {...(type ? { type } : {})}
        />
      </OperationsBoundary>
    );
  },
});
