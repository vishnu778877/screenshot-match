import { queryOptions } from "@tanstack/react-query";
import { apiClient } from "./api-client";
import { startMocks, useMocks } from "./queries";
import type { SettingsData, PropertyConfig } from "./settings-model";
export async function settingsRequest<T>(path: string, options: RequestInit = {}) {
  if (useMocks()) await startMocks();
  return apiClient<T>(path, options);
}
export const propertyListOptions = () =>
  queryOptions({
    queryKey: ["properties"],
    queryFn: () => settingsRequest<PropertyConfig[]>("/api/v1/properties"),
  });
export const settingsOptions = (id: string) =>
  queryOptions({
    queryKey: ["settings", id],
    queryFn: () => settingsRequest<SettingsData>(`/api/v1/properties/${id}/settings`),
  });
export const calendarOptions = (
  propertyId: string,
  planId: string,
  typeId: string,
  from: string,
  to: string,
) =>
  queryOptions({
    queryKey: ["calendar", propertyId, planId, typeId, from, to],
    queryFn: () =>
      settingsRequest<{ date: string; amount: number }[]>(
        `/api/v1/properties/${propertyId}/rate-plans/${planId}/calendar?roomTypeId=${encodeURIComponent(typeId)}&from=${from}&to=${to}`,
      ),
  });
