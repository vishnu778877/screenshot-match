import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { settingsRequest } from "./settings-api";
import { useWorkspace } from "./store";
import { useMocks, meOptions } from "./queries";
import { ApiError } from "./api-client";
import type {
  WorkflowData,
  BoardRoom,
  AvailabilityRow,
  Stay,
  Quote,
  Reservation,
} from "./workflow-model";
export type WorkspaceData = WorkflowData & { board: BoardRoom[] };
export const workspaceOptions = (id: string) =>
  queryOptions({
    queryKey: ["operations", id, "workspace"],
    queryFn: () => settingsRequest<WorkspaceData>(`/api/v1/properties/${id}/workspace`),
  });
export const availabilityOptions = (id: string, from: string) =>
  queryOptions({
    queryKey: ["operations", id, "availability", from],
    queryFn: () =>
      settingsRequest<AvailabilityRow[]>(`/api/v1/properties/${id}/availability?from=${from}`),
  });
export const reservationOptions = (id: string, filters: Record<string, string>) =>
  queryOptions({
    queryKey: ["operations", id, "reservations", filters],
    queryFn: () =>
      settingsRequest<{ rows: Reservation[]; total: number; page: number; pageSize: number }>(
        `/api/v1/properties/${id}/reservations?${new URLSearchParams(filters)}`,
      ),
  });
export const quoteOptions = (id: string, stay: Stay, exclude = "") =>
  queryOptions({
    queryKey: ["operations", id, "quote", stay, exclude],
    queryFn: () =>
      settingsRequest<Quote>(
        `/api/v1/properties/${id}/availability/quote?${new URLSearchParams({ ...stay, guests: String(stay.guests), quantity: String(stay.quantity), exclude })}`,
      ),
    retry: false,
  });
export const freeRoomsOptions = (id: string, reservationId: string) =>
  queryOptions({
    queryKey: ["operations", id, "free-rooms", reservationId],
    queryFn: () =>
      settingsRequest<BoardRoom[]>(
        `/api/v1/properties/${id}/reservations/${reservationId}/free-rooms`,
      ),
  });
export function useOperations() {
  const id = useWorkspace((s) => s.propertyId);
  return useSuspenseQuery(workspaceOptions(id)).data;
}
export function useOperationWrite() {
  const id = useWorkspace((s) => s.propertyId),
    role = useWorkspace((s) => s.role),
    qc = useQueryClient();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mutation = useMutation({
    mutationFn: ({ path, method, body }: { path: string; method: string; body: unknown }) =>
      settingsRequest<unknown>(`/api/v1/properties/${id}${path}`, {
        method,
        body: JSON.stringify(body),
        headers: { "X-Staff-Name": qc.getQueryData(meOptions(role).queryKey)?.name ?? "Staff" },
      }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["operations", id] }),
        qc.invalidateQueries({ queryKey: ["settings", id] }),
      ]);
    },
    onError: async (error) => {
      if (error instanceof ApiError) {
        setErrors({
          _form: error.message,
          ...Object.fromEntries(
            Object.entries(error.problem.errors ?? {}).map(([key, v]) => [
              key,
              Array.isArray(v) ? v.join(" ") : v,
            ]),
          ),
        });
        toast.error(error.problem.title);
        if (error.problem.status === 409)
          await qc.invalidateQueries({ queryKey: ["operations", id] });
      } else {
        setErrors({ _form: "Could not save. Please try again." });
        toast.error("Could not save");
      }
    },
  });
  return {
    errors,
    setErrors,
    pending: mutation.isPending,
    save: async <T>(
      path: string,
      method: string,
      body: unknown,
      message: string,
    ): Promise<T | null> => {
      setErrors({});
      try {
        const data = await mutation.mutateAsync({ path, method, body });
        toast.success(message);
        return data as T;
      } catch {
        return null;
      }
    },
  };
}
export function useLiveUpdates(enabled = true) {
  const id = useWorkspace((s) => s.propertyId),
    qc = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    let active = true,
      cleanup = () => {};
    const update = () => {
      void qc.invalidateQueries({ queryKey: ["operations", id] });
      void qc.invalidateQueries({ queryKey: ["settings", id] });
    };
    if (useMocks()) {
      void import("@/mocks/workflow-db").then(({ mockListeners, workflowDb, emitMockUpdate }) => {
        if (!active) return;
        const listener = (propertyId: string) => {
          if (propertyId === id) update();
        };
        mockListeners.add(listener);
        const timer = window.setInterval(() => {
          const db = workflowDb()[id];
          if (!db) return;
          const room = Object.values(db.roomStates).find((r) => r.status === "Clean");
          if (room) {
            room.status = "Inspected";
            emitMockUpdate(id);
          }
        }, 20000);
        cleanup = () => {
          mockListeners.delete(listener);
          window.clearInterval(timer);
        };
      });
    } else {
      const stream = new EventSource(
        `${import.meta.env["VITE_API_BASE_URL"] ?? ""}/api/v1/properties/${id}/events`,
        { withCredentials: true },
      );
      stream.onmessage = update;
      stream.addEventListener("room.status", update);
      stream.addEventListener("reservation.changed", update);
      cleanup = () => stream.close();
    }
    return () => {
      active = false;
      cleanup();
    };
  }, [id, qc, enabled]);
}
