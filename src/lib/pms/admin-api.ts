import { queryOptions, useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { settingsRequest } from "./settings-api";
import { useWorkspace } from "./store";
import { ApiError } from "./api-client";
import type {
  AdminData,
  Preferences,
  AuditRecord,
  SearchResult,
  SearchHistory,
} from "./admin-model";
export const adminOptions = (id: string) =>
  queryOptions({
    queryKey: ["admin", id],
    queryFn: () => settingsRequest<AdminData>(`/api/v1/properties/${id}/admin`),
    retry: false,
  });
export const preferenceOptions = (identity: string) =>
  queryOptions({
    queryKey: ["preferences", identity],
    queryFn: () => settingsRequest<Preferences>("/api/v1/me/preferences"),
    retry: false,
  });
export const auditOptions = (id: string, filters: Record<string, string>) =>
  queryOptions({
    queryKey: ["audit", id, filters],
    queryFn: () =>
      settingsRequest<AuditRecord[]>(
        `/api/v1/properties/${id}/admin/audit?${new URLSearchParams(filters)}`,
      ),
    retry: false,
  });
export const searchOptions = (id: string, query: string) =>
  queryOptions({
    queryKey: ["search", id, query],
    queryFn: () =>
      settingsRequest<SearchResult[]>(
        `/api/v1/properties/${id}/search?q=${encodeURIComponent(query)}`,
      ),
  });
export const searchHistoryOptions = (id: string, identity: string) =>
  queryOptions({
    queryKey: ["search-history", id, identity],
    queryFn: () => settingsRequest<SearchHistory>(`/api/v1/properties/${id}/search/history`),
  });
export function useAdminWrite() {
  const id = useWorkspace((s) => s.propertyId),
    qc = useQueryClient(),
    [errors, setErrors] = useState<Record<string, string>>({});
  const mutation = useMutation({
    mutationFn: ({ path, body, method }: { path: string; body: unknown; method: string }) =>
      settingsRequest<unknown>(
        path.startsWith("/api/") ? path : `/api/v1/properties/${id}${path}`,
        { method, body: JSON.stringify(body) },
      ),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["admin"] }),
        qc.invalidateQueries({ queryKey: ["audit"] }),
        qc.invalidateQueries({ queryKey: ["me"] }),
        qc.invalidateQueries({ queryKey: ["operations", id] }),
        qc.invalidateQueries({ queryKey: ["search-history", id] }),
      ]);
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        setErrors({
          _form: error.message,
          ...Object.fromEntries(
            Object.entries(error.problem.errors ?? {}).map(([k, v]) => [
              k,
              Array.isArray(v) ? v.join(" ") : v,
            ]),
          ),
        });
        toast.error(error.problem.title);
      } else {
        setErrors({ _form: "Could not save. Try again." });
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
        const result = await mutation.mutateAsync({ path, method, body });
        toast.success(message);
        return result as T;
      } catch {
        return null;
      }
    },
  };
}
