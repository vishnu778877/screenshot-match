import { createFileRoute } from "@tanstack/react-router";
import { PrintPage } from "@/components/pms/operations/print-page";
import { OperationsBoundary, OperationsError } from "@/components/pms/operations/shared";
export const Route = createFileRoute("/print")({
  head: () => ({
    meta: [
      { title: "Print confirmations and lists · The Halden" },
      {
        name: "description",
        content: "Print hotel booking and cancellation confirmations or filtered staff lists.",
      },
      { property: "og:title", content: "Print confirmations and lists · The Halden" },
      {
        property: "og:description",
        content: "Print hotel booking and cancellation confirmations or filtered staff lists.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (
    s: Record<string, unknown>,
  ): { kind: string; property: string; record?: string; filters?: string } => ({
    kind: typeof s["kind"] === "string" ? s["kind"] : "reservations",
    property: typeof s["property"] === "string" ? s["property"] : "halden",
    ...(typeof s["record"] === "string" ? { record: s["record"] } : {}),
    ...(typeof s["filters"] === "string" ? { filters: s["filters"] } : {}),
  }),
  errorComponent: OperationsError,
  component: () => {
    const s = Route.useSearch();
    return (
      <OperationsBoundary>
        <PrintPage {...s} />
      </OperationsBoundary>
    );
  },
});
