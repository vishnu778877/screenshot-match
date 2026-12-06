export interface ProblemDetails {
  type?: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string | string[]>;
}
export class ApiError extends Error {
  constructor(public problem: ProblemDetails) {
    super(problem.detail ?? problem.title);
    this.name = "ApiError";
  }
}
let tokenProvider: () => Promise<string | null> = async () => null;
export function setTokenProvider(provider: () => Promise<string | null>) {
  tokenProvider = provider;
}
export async function apiClient<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (options.body) headers.set("Content-Type", "application/json");
  const method = (options.method ?? "GET").toUpperCase();
  if (!["GET", "HEAD", "OPTIONS"].includes(method) && !headers.has("Idempotency-Key"))
    headers.set("Idempotency-Key", crypto.randomUUID());
  const token = await tokenProvider();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${import.meta.env["VITE_API_BASE_URL"] ?? ""}${path}`, {
    ...options,
    headers,
  });
  if (!response.ok) {
    let problem: ProblemDetails = {
      title: response.statusText || "Request failed",
      status: response.status,
    };
    try {
      problem = { ...problem, ...(await response.json()) };
    } catch {
      /* Non-JSON response retains the HTTP error. */
    }
    throw new ApiError(problem);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
