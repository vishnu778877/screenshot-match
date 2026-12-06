import { queryOptions } from "@tanstack/react-query";
import { apiClient } from "./api-client";
import { users, type Role, type Staff } from "@/mocks/fixtures";
let mocksReady: Promise<unknown> | undefined;
export const useMocks = () => import.meta.env["VITE_USE_MOCKS"] !== "false";
export async function startMocks() {
  mocksReady ??= import("@/mocks/browser").then(({ worker }) =>
    worker.start({ onUnhandledRequest: "bypass", quiet: true }),
  );
  await mocksReady;
}
export const meOptions = (role: Role) =>
  queryOptions({
    queryKey: ["me", role],
    queryFn: async (): Promise<Staff> => {
      if (useMocks()) {
        await startMocks();
        return apiClient<Staff>("/api/v1/me", { headers: { "X-Mock-Role": role } });
      }
      return apiClient<Staff>("/api/v1/me");
    },
    initialData: useMocks() ? users.find((u) => u.role === role) : undefined,
    staleTime: 0,
  });
