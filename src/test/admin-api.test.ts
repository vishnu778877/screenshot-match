import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { setupServer } from "msw/node";
import { adminHandlers } from "@/mocks/admin-handlers";
import { exportHandlers } from "@/mocks/export-handlers";
import { workflowHandlers } from "@/mocks/workflow-handlers";
import { resetAdminDb, adminDb, companyDb } from "@/mocks/admin-db";
import { settingsDb, makeSettingsDb } from "@/mocks/settings-db";
import { resetWorkflowDb } from "@/mocks/workflow-db";
import { defaultPreferences, aiSchema } from "@/lib/pms/admin-model";
import { exportCsv } from "@/lib/pms/exports";
import { bookingSchema } from "@/lib/pms/workflow-model";
const server = setupServer(...adminHandlers, ...exportHandlers, ...workflowHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
beforeEach(() => {
  Object.assign(settingsDb, makeSettingsDb());
  resetWorkflowDb();
  resetAdminDb();
});
async function request(
  path: string,
  method = "GET",
  body?: unknown,
  role = "Admin",
  key = crypto.randomUUID(),
) {
  return fetch(
    `http://localhost/api/v1${path.startsWith("/me") ? path : `/properties/halden${path}`}`,
    {
      method,
      headers: { "X-Mock-Role": role, "Idempotency-Key": key, "Content-Type": "application/json" },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    },
  );
}
describe("Admin-only settings", () => {
  it.each(["Front Desk", "Reservations", "Manager"])(
    "rejects %s for admin reads and writes",
    async (role) => {
      expect((await request("/admin", "GET", undefined, role)).status).toBe(403);
      expect(
        (
          await request(
            "/admin/security",
            "PUT",
            { mfaPolicy: "all", sessionMinutes: 120, confirmed: true },
            role,
          )
        ).status,
      ).toBe(403);
    },
  );
  it("creates a user once with separate role assignment and unique email", async () => {
    const input = {
        name: "Casey Ellis",
        email: "casey@halden.example",
        role: "Reservations",
        propertyIds: ["halden"],
      },
      key = crypto.randomUUID();
    const a = await (await request("/admin/users", "POST", input, "Admin", key)).json();
    const b = await (await request("/admin/users", "POST", input, "Admin", key)).json();
    expect(a.id).toBe(b.id);
    expect(companyDb().users.filter((u) => u.email === input.email)).toHaveLength(1);
    expect("role" in a).toBe(false);
    expect(companyDb().assignments[a.id]).toBe("Reservations");
    expect((await request("/admin/users", "POST", input)).status).toBe(409);
  });
  it("requires confirmation before disabling a user or changing roles", async () => {
    const input = {
      name: "Alex Morgan",
      email: "alex@halden.example",
      role: "Front Desk",
      propertyIds: ["halden"],
      enabled: false,
      confirmed: false,
    };
    expect((await request("/admin/users/alex", "PUT", input)).status).toBe(422);
    expect((await request("/admin/users/alex", "PUT", { ...input, confirmed: true })).status).toBe(
      200,
    );
    expect(companyDb().users.find((u) => u.id === "alex")?.enabled).toBe(false);
    expect((await request("/me/preferences", "GET", undefined, "Reservations")).status).toBe(401);
  });
  it("prevents an administrator from disabling or demoting their own account", async () => {
    const r = await request("/admin/users/riley", "PUT", {
      name: "Riley Chen",
      email: "riley@halden.example",
      role: "Front Desk",
      propertyIds: ["halden"],
      enabled: false,
      confirmed: true,
    });
    expect(r.status).toBe(409);
    expect(companyDb().users.find((u) => u.id === "riley")?.enabled).toBe(true);
  });
  it("stores tenant limits and feature switches independently for company and property", async () => {
    const config = {
      scope: "property",
      requestLimit: 900,
      burstLimit: 90,
      features: { booking: true, guestMerge: false, ai: true, exports: true },
      confirmed: true,
    };
    expect((await request("/admin/tenant", "PUT", config)).status).toBe(200);
    expect(adminDb("halden").property.requestLimit).toBe(900);
    expect(adminDb("linden").property.requestLimit).toBe(600);
    expect(adminDb("halden").company.requestLimit).toBe(600);
  });
  it("requires confirmation for MFA policy and keeps encryption keys read-only", async () => {
    expect(
      (
        await request("/admin/security", "PUT", {
          mfaPolicy: "all",
          sessionMinutes: 120,
          confirmed: false,
        })
      ).status,
    ).toBe(422);
    expect(
      (
        await request("/admin/security", "PUT", {
          mfaPolicy: "all",
          sessionMinutes: 120,
          confirmed: true,
          encryption: { keyId: "overwrite" },
        })
      ).status,
    ).toBe(200);
    expect(adminDb().security.mfaPolicy).toBe("all");
    expect(adminDb().security.encryption.keyId).toBe("key-2026-11");
  });
  it("revokes an active session only after confirmation", async () => {
    expect(
      (await request("/admin/sessions/session-sam/sign-out", "POST", { confirmed: false })).status,
    ).toBe(422);
    await request("/admin/sessions/session-sam/sign-out", "POST", { confirmed: true });
    expect(adminDb().sessions.find((s) => s.id === "session-sam")?.active).toBe(false);
  });
  it.each(["L0", "L1"])(
    "rejects booking autonomy %s because Phase 0 fixes writes at L2",
    async (level) => {
      const input = {
        ...adminDb().ai,
        autonomy: { ...adminDb().ai.autonomy, bookingWrites: level },
        confirmed: true,
      };
      expect(aiSchema.safeParse(input).success).toBe(false);
      const r = await request("/admin/ai", "PUT", input);
      expect(r.status).toBe(422);
      expect((await r.json()).errors["autonomy.bookingWrites"]).toBe(
        "Booking writes must stay at L2 in Phase 0",
      );
    },
  );
  it("requires confirmation for the AI kill switch and leaves manual booking available", async () => {
    expect(
      (await request("/admin/ai/power", "POST", { enabled: false, reset: false, confirmed: false }))
        .status,
    ).toBe(422);
    expect(
      (await request("/admin/ai/power", "POST", { enabled: false, reset: false, confirmed: true }))
        .status,
    ).toBe(200);
    const data = await (await request("/workspace")).json();
    expect(data.aiEnabled).toBe(false);
  });
  it("records searchable user, record id, action and before/after values", async () => {
    await request("/admin/security", "PUT", {
      mfaPolicy: "all",
      sessionMinutes: 120,
      confirmed: true,
    });
    const records = await (
      await request("/admin/audit?user=Riley&recordType=Security&recordId=security&action=PUT")
    ).json();
    expect(records).toHaveLength(1);
    expect(records[0].before.security.mfaPolicy).toBe("admins");
    expect(records[0].after.security.mfaPolicy).toBe("all");
    expect(await (await request("/admin/audit?from=2099-01-01")).json()).toHaveLength(0);
  });
});
describe("Preferences, record search and export", () => {
  it("isolates all preference fields per staff member and reads them back", async () => {
    const p = {
      ...defaultPreferences,
      theme: "dark",
      density: "compact",
      largeTouch: true,
      reducedMotion: true,
      largerText: true,
      language: "fr",
      defaultProperty: "linden",
      landingPage: "/rooms",
    };
    expect((await request("/me/preferences", "PUT", p, "Front Desk")).status).toBe(200);
    expect(await (await request("/me/preferences", "GET", undefined, "Front Desk")).json()).toEqual(
      p,
    );
    expect(await (await request("/me/preferences", "GET", undefined, "Manager")).json()).toEqual(
      defaultPreferences,
    );
  });
  it("rejects default properties outside the staff member’s allowed properties", async () => {
    const r = await request(
      "/me/preferences",
      "PUT",
      { ...defaultPreferences, defaultProperty: "linden" },
      "Reservations",
    );
    expect(r.status).toBe(422);
    expect((await r.json()).errors.defaultProperty).toBe("Choose one of your allowed properties.");
  });
  it("searches reservations guests and rooms through one endpoint", async () => {
    const name = await (await request("/search?q=Amira")).json();
    expect(name.map((r: { kind: string }) => r.kind)).toContain("guest");
    expect(name.map((r: { kind: string }) => r.kind)).toContain("reservation");
    const room = await (await request("/search?q=1702")).json();
    expect(room.some((r: { kind: string }) => r.kind === "room")).toBe(true);
  });
  it("saves recent items and named searches per staff member", async () => {
    await request(
      "/search/history",
      "POST",
      { kind: "save", query: "arrivals tomorrow deluxe", name: "Tomorrow deluxe" },
      "Front Desk",
    );
    await request(
      "/search/history",
      "POST",
      {
        kind: "recent",
        item: { id: "amira", kind: "guest", title: "Amira Rahman", subtitle: "VIP" },
      },
      "Front Desk",
    );
    const h = await (await request("/search/history", "GET", undefined, "Front Desk")).json();
    expect(h.saved[0].query).toBe("arrivals tomorrow deluxe");
    expect(h.recent[0].id).toBe("amira");
    expect(
      (await (await request("/search/history", "GET", undefined, "Manager")).json()).saved,
    ).toHaveLength(0);
  });
  it("exports all filtered records rather than just the current page", async () => {
    const all = await (await request("/exports?kind=reservations")).json();
    expect(all.rows).toHaveLength(8);
    const filtered = await (await request("/exports?kind=reservations&search=Amira")).json();
    expect(filtered.rows).toHaveLength(1);
    expect(filtered.rows[0][1]).toBe("Amira Rahman");
    const arrivals = await (await request("/exports?kind=arrivals&date=2026-11-26")).json();
    expect(arrivals.rows).toHaveLength(4);
  });
  it("neutralizes CSV formula injection while retaining correct escaping", () => {
    const csv = exportCsv({
      filename: "test",
      columns: ["Guest"],
      rows: [['=IMPORTXML("bad")'], ["Smith, Jane"]],
    });
    expect(csv).toContain('"\'=IMPORTXML(""bad"")"');
    expect(csv).toContain('"Smith, Jane"');
  });
  it("reservation form validation rejects missing guest, guarantee, invalid dates and source", () => {
    const b = {
      stay: {
        arrival: "2026-12-12",
        departure: "2026-12-10",
        guests: 2,
        quantity: 1,
        roomTypeId: "classic",
        planId: "bar",
      },
      guestId: "",
      sharerIds: [],
      guarantee: "",
      notes: "",
      source: "unknown",
      expectedTime: "15:00",
      doNotRentAcknowledged: false,
    };
    const r = bookingSchema.safeParse(b);
    expect(r.success).toBe(false);
    if (!r.success)
      expect(r.error.issues.map((i) => i.path.join("."))).toEqual(
        expect.arrayContaining(["guestId", "guarantee", "source", "stay.departure"]),
      );
  });
});
