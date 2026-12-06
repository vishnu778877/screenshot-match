import { describe, it, expect, afterEach, vi } from "vitest";
import { properties, roomTypes, rooms, users } from "@/mocks/fixtures";
import { can } from "@/lib/pms/permissions";
import { features, isFeatureEnabled } from "@/lib/pms/features";
import { apiClient, ApiError, setTokenProvider } from "@/lib/pms/api-client";
import { useWorkspace } from "@/lib/pms/store";
import { money, businessDate } from "@/lib/pms/formatters";
afterEach(() => {
  vi.unstubAllGlobals();
  setTokenProvider(async () => null);
  features.phase1 = false;
});
describe("Hotel foundation rules", () => {
  it("provides one hotel company with two properties including The Halden", () => {
    expect(properties).toHaveLength(2);
    expect(properties.map((p) => p.name)).toContain("The Halden");
    expect(new Set(properties.map((p) => p.company)).size).toBe(1);
  });
  it("provides exactly three room types", () => {
    expect(roomTypes).toHaveLength(3);
  });
  it("provides exactly forty rooms assigned to valid properties", () => {
    expect(rooms).toHaveLength(40);
    expect(rooms.every((r) => properties.some((p) => p.id === r.propertyId))).toBe(true);
  });
  it("provides all four requested staff roles", () => {
    expect(users.map((u) => u.role)).toEqual(["Front Desk", "Reservations", "Manager", "Admin"]);
  });
  it("provides a business date per property", () => {
    expect(properties.every((p) => /^\d{4}-\d{2}-\d{2}$/.test(p.businessDate))).toBe(true);
  });
  it("hides future phase items and enables them by changing one flag", () => {
    expect(isFeatureEnabled("phase0")).toBe(true);
    expect(isFeatureEnabled("phase1")).toBe(false);
    features.phase1 = true;
    expect(isFeatureEnabled("phase1")).toBe(true);
  });
  it("checks reservation.create against returned staff permissions", () => {
    const desk = users.find((u) => u.role === "Front Desk");
    expect(can(desk, "reservation.create")).toBe(true);
    expect(can(null, "reservation.create")).toBe(false);
    expect(can(desk, "settings.manage")).toBe(false);
  });
  it("restricts reservations staff to their allowed property", () => {
    expect(users.find((u) => u.role === "Reservations")?.propertyIds).toEqual(["halden"]);
  });
  it("resets property-scoped decisions on property changes", () => {
    useWorkspace.getState().resolve(1);
    useWorkspace.getState().setProperty("linden");
    expect(useWorkspace.getState().propertyId).toBe("linden");
    expect(useWorkspace.getState().resolved).toEqual([]);
  });
  it("formats money and business dates without timezone drift", () => {
    expect(money(329)).toBe("$329.00");
    expect(businessDate("2026-11-26")).toBe("Thu 26 Nov");
  });
});
describe("API client contract", () => {
  it("adds JSON, bearer token and idempotency key on writes", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"id":1}', { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    setTokenProvider(async () => "test-token");
    await apiClient("/api/v1/reservations", { method: "POST", body: "{}" });
    const headers = fetchMock.mock.calls[0]?.[1]?.headers as Headers;
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("Authorization")).toBe("Bearer test-token");
    expect(headers.get("Idempotency-Key")).toMatch(/^[\w-]{36}$/);
  });
  it("preserves supplied idempotency keys for retry safety", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    await apiClient("/api/v1/reservations", {
      method: "PUT",
      headers: { "Idempotency-Key": "stable-retry-key" },
    });
    const headers = fetchMock.mock.calls[0]?.[1]?.headers as Headers;
    expect(headers.get("Idempotency-Key")).toBe("stable-retry-key");
  });
  it("surfaces RFC 7807 problem details", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({
              title: "Room unavailable",
              status: 409,
              detail: "Room 1702 is dirty",
            }),
            { status: 409 },
          ),
        ),
    );
    try {
      await apiClient("/api/v1/rooms");
      throw new Error("Expected rejection");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).problem.status).toBe(409);
      expect((error as ApiError).message).toBe("Room 1702 is dirty");
    }
  });
});
