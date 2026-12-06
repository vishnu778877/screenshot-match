import { http, HttpResponse } from "msw";
import { z } from "zod";
import { users, type Role } from "./fixtures";
import { fieldProblem } from "./settings-handlers";
import {
  adminDb,
  companyDb,
  setPropertyAdmin,
  mockIdentity,
  storedPreferences,
  preferenceStore,
  searchStore,
  auditRecords,
  addAudit,
} from "./admin-db";
import {
  staffSchema,
  tenantSchema,
  securitySchema,
  aiSchema,
  preferenceSchema,
  models,
  type AdminData,
  type SearchResult,
} from "@/lib/pms/admin-model";
import { workflowDb, boardRooms, emitMockUpdate } from "./workflow-db";
import { settingsDb } from "./settings-db";
const prefix = "*/api/v1/properties/:propertyId";
const replay = new Map<string, { signature: string; status: number; text: string }>();
function denied() {
  return fieldProblem({ _form: "Administrator access is required." }, 403);
}
export function mockAdminAllowed(request: Request, id: string) {
  const u = mockIdentity(request);
  return u?.role === "Admin" && u.propertyIds.includes(id);
}
function validated<T>(schema: z.ZodType<T>, body: unknown, run: (data: T) => Response) {
  const r = schema.safeParse(body);
  return r.success
    ? run(r.data)
    : fieldProblem(Object.fromEntries(r.error.issues.map((i) => [i.path.join("."), i.message])));
}
async function write(request: Request, id: string, run: (body: unknown) => Response, admin = true) {
  const identity = mockIdentity(request);
  if (!identity) return fieldProblem({ _form: "Sign in again." }, 401);
  if (admin && !mockAdminAllowed(request, id)) return denied();
  const key = request.headers.get("Idempotency-Key");
  if (!key) return fieldProblem({ _form: "Idempotency-Key is required" }, 400);
  const raw = await request.text(),
    signature = `${request.method}:${new URL(request.url).pathname}:${raw}`,
    cacheKey = `${identity.id}:${id}:${key}`;
  const old = replay.get(cacheKey);
  if (old)
    return old.signature === signature
      ? new HttpResponse(old.text, {
          status: old.status,
          headers: { "Content-Type": "application/json" },
        })
      : fieldProblem({ _form: "Request key already used for different data." }, 409);
  let body: unknown;
  try {
    body = JSON.parse(raw || "{}");
  } catch {
    return fieldProblem({ _form: "Invalid JSON" }, 400);
  }
  const before = structuredClone(adminDb(id));
  const result = run(body);
  if (result.ok) {
    replay.set(cacheKey, { signature, status: result.status, text: await result.clone().text() });
    if (admin) {
      const path = new URL(request.url).pathname;
      addAudit(
        id,
        identity.name,
        path.includes("/users")
          ? "User"
          : path.includes("/security")
            ? "Security"
            : path.includes("/ai")
              ? "AI policy"
              : "Tenant",
        path.split("/").at(-1) ?? "",
        request.method,
        before,
        adminDb(id),
      );
    }
    emitMockUpdate(id);
  }
  return result;
}
export const adminHandlers = [
  http.get(`${prefix}/admin`, ({ request, params }) => {
    const id = String(params["propertyId"]);
    return mockAdminAllowed(request, id) ? HttpResponse.json(adminDb(id)) : denied();
  }),
  http.post(`${prefix}/admin/users`, ({ request, params }) =>
    write(request, String(params["propertyId"]), (body) =>
      validated(staffSchema, body, (data) => {
        const db = companyDb();
        if (db.users.some((u) => u.email.toLowerCase() === data.email.toLowerCase()))
          return fieldProblem({ email: "This email is already in use." }, 409);
        if (data.propertyIds.some((id) => !settingsDb[id]))
          return fieldProblem({ propertyIds: "Choose existing properties." });
        const u = {
          id: crypto.randomUUID(),
          name: data.name,
          email: data.email,
          enabled: true,
          propertyIds: data.propertyIds,
        };
        db.users.push(u);
        db.assignments[u.id] = data.role;
        return HttpResponse.json(u, { status: 201 });
      }),
    ),
  ),
  http.put(`${prefix}/admin/users/:id`, ({ request, params }) =>
    write(request, String(params["propertyId"]), (body) =>
      validated(
        staffSchema.extend({ enabled: z.boolean(), confirmed: z.literal(true) }),
        body,
        (data) => {
          const db = companyDb(),
            id = String(params["id"]),
            u = db.users.find((u) => u.id === id);
          if (!u) return fieldProblem({ _form: "User not found" }, 404);
          const identity = mockIdentity(request);
          if (
            id === identity?.id &&
            (!data.enabled ||
              data.role !== "Admin" ||
              !data.propertyIds.includes(String(params["propertyId"])))
          )
            return fieldProblem(
              { _form: "You cannot disable, demote or remove your own active property." },
              409,
            );
          if (
            db.users.some((v) => v.id !== id && v.email.toLowerCase() === data.email.toLowerCase())
          )
            return fieldProblem({ email: "This email is already in use." }, 409);
          if (data.propertyIds.some((id) => !settingsDb[id]))
            return fieldProblem({ propertyIds: "Choose existing properties." });
          Object.assign(u, {
            name: data.name,
            email: data.email,
            propertyIds: data.propertyIds,
            enabled: data.enabled,
          });
          db.assignments[id] = data.role;
          return HttpResponse.json(u);
        },
      ),
    ),
  ),
  http.put(`${prefix}/admin/tenant`, ({ request, params }) =>
    write(request, String(params["propertyId"]), (body) =>
      validated(tenantSchema, body, (data) => {
        const { confirmed, scope, ...value } = data;
        if (scope === "company") companyDb().company = value;
        else setPropertyAdmin(String(params["propertyId"]), { property: value });
        return HttpResponse.json(value);
      }),
    ),
  ),
  http.put(`${prefix}/admin/security`, ({ request, params }) =>
    write(request, String(params["propertyId"]), (body) =>
      validated(securitySchema, body, (data) => {
        Object.assign(companyDb().security, {
          mfaPolicy: data.mfaPolicy,
          sessionMinutes: data.sessionMinutes,
        });
        return HttpResponse.json(companyDb().security);
      }),
    ),
  ),
  http.post(`${prefix}/admin/sessions/:id/sign-out`, ({ request, params }) =>
    write(request, String(params["propertyId"]), (body) =>
      validated(z.object({ confirmed: z.literal(true) }), body, () => {
        const s = companyDb().sessions.find((s) => s.id === String(params["id"]));
        if (!s) return fieldProblem({ _form: "Session not found" }, 404);
        if (!s.active) return fieldProblem({ _form: "Session already signed out" }, 409);
        s.active = false;
        return HttpResponse.json(s);
      }),
    ),
  ),
  http.put(`${prefix}/admin/ai`, ({ request, params }) =>
    write(request, String(params["propertyId"]), (body) =>
      validated(aiSchema, body, (data) => {
        if (!models[data.provider]?.includes(data.primaryModel))
          return fieldProblem({ primaryModel: "Choose a model from the selected provider." });
        const { confirmed, ...config } = data;
        setPropertyAdmin(String(params["propertyId"]), { ai: config });
        return HttpResponse.json(config);
      }),
    ),
  ),
  http.post(`${prefix}/admin/ai/power`, ({ request, params }) =>
    write(request, String(params["propertyId"]), (body) =>
      validated(
        z.object({ enabled: z.boolean(), reset: z.boolean(), confirmed: z.literal(true) }),
        body,
        (data) => {
          const id = String(params["propertyId"]),
            db = workflowDb()[id];
          if (!db) return fieldProblem({ _form: "Property not found" }, 404);
          if (data.reset && db.quarantine.some((q) => q.status === "Quarantined"))
            return fieldProblem(
              { _form: "Review quarantined content before resetting safe mode." },
              409,
            );
          const before = { enabled: db.aiEnabled, tripped: db.aiTripped };
          db.aiEnabled = data.enabled;
          if (data.reset) db.aiTripped = false;
          addAudit(id, mockIdentity(request)?.name ?? "Admin", "AI power", id, "UPDATE", before, {
            enabled: db.aiEnabled,
            tripped: db.aiTripped,
          });
          return HttpResponse.json({ enabled: db.aiEnabled, tripped: db.aiTripped });
        },
      ),
    ),
  ),
  http.get(`${prefix}/admin/audit`, ({ request, params }) => {
    const id = String(params["propertyId"]);
    if (!mockAdminAllowed(request, id)) return denied();
    const q = new URL(request.url).searchParams;
    return HttpResponse.json(
      auditRecords.filter(
        (r) =>
          r.propertyId === id &&
          (!q.get("user") || r.user.toLowerCase().includes(String(q.get("user")).toLowerCase())) &&
          (!q.get("recordType") ||
            r.recordType.toLowerCase().includes(String(q.get("recordType")).toLowerCase())) &&
          (!q.get("recordId") || r.recordId.includes(String(q.get("recordId")))) &&
          (!q.get("action") || r.action === q.get("action")) &&
          (!q.get("from") || r.at.slice(0, 10) >= String(q.get("from"))) &&
          (!q.get("to") || r.at.slice(0, 10) <= String(q.get("to"))),
      ),
    );
  }),
  http.get("*/api/v1/me/preferences", ({ request }) => {
    const u = mockIdentity(request);
    return u
      ? HttpResponse.json(storedPreferences(u.id))
      : fieldProblem({ _form: "Sign in again" }, 401);
  }),
  http.put("*/api/v1/me/preferences", ({ request }) =>
    write(
      request,
      "halden",
      (body) =>
        validated(preferenceSchema, body, (data) => {
          const u = mockIdentity(request);
          if (!u) return denied();
          if (!u.propertyIds.includes(data.defaultProperty))
            return fieldProblem({ defaultProperty: "Choose one of your allowed properties." });
          preferenceStore[u.id] = data;
          return HttpResponse.json(data);
        }),
      false,
    ),
  ),
  http.get(`${prefix}/search`, ({ request, params }) => {
    const id = String(params["propertyId"]),
      u = mockIdentity(request);
    if (!u?.propertyIds.includes(id))
      return fieldProblem({ _form: "No access to this property" }, 403);
    const db = workflowDb()[id],
      s = settingsDb[id];
    if (!db || !s) return fieldProblem({ _form: "Property not found" }, 404);
    const q = (new URL(request.url).searchParams.get("q") ?? "").toLowerCase();
    const results: SearchResult[] = [
      ...db.reservations.map((r) => ({
        id: r.id,
        kind: "reservation" as const,
        title: `${r.confirmation} · ${db.guests.find((g) => g.id === r.guestId)?.name ?? "Guest"}`,
        subtitle: `${r.stay.arrival} – ${r.stay.departure} · ${r.status}`,
      })),
      ...db.guests.map((g) => ({
        id: g.id,
        kind: "guest" as const,
        title: g.name,
        subtitle: `${g.email} ${g.phone}`,
      })),
      ...boardRooms(id, db).map((r) => ({
        id: r.id,
        kind: "room" as const,
        title: `Room ${r.number}`,
        subtitle: `${s.roomTypes.find((t) => t.id === r.roomTypeId)?.name} · ${r.status}`,
      })),
    ];
    return HttpResponse.json(
      results.filter((r) => `${r.title} ${r.subtitle}`.toLowerCase().includes(q)).slice(0, 20),
    );
  }),
  http.get(`${prefix}/search/history`, ({ request, params }) => {
    const u = mockIdentity(request);
    return u
      ? HttpResponse.json(
          searchStore[`${u.id}:${params["propertyId"]}`] ?? { recent: [], saved: [] },
        )
      : denied();
  }),
  http.post(`${prefix}/search/history`, ({ request, params }) =>
    write(
      request,
      String(params["propertyId"]),
      (body) =>
        validated(
          z.object({
            kind: z.enum(["recent", "save", "remove"]),
            item: z
              .object({
                id: z.string(),
                kind: z.enum(["reservation", "guest", "room"]),
                title: z.string(),
                subtitle: z.string(),
              })
              .optional(),
            query: z.string().optional(),
            name: z.string().optional(),
            id: z.string().optional(),
          }),
          body,
          (data) => {
            const u = mockIdentity(request);
            if (!u) return denied();
            const key = `${u.id}:${params["propertyId"]}`;
            const store = (searchStore[key] ??= { recent: [], saved: [] });
            if (data.kind === "recent" && data.item) {
              store.recent = [
                data.item,
                ...store.recent.filter((r) => r.kind !== data.item?.kind || r.id !== data.item?.id),
              ].slice(0, 8);
            }
            if (data.kind === "save") {
              if (!data.query?.trim() || !data.name?.trim())
                return fieldProblem({ _form: "Enter a search name and phrase." });
              store.saved.push({ id: crypto.randomUUID(), name: data.name, query: data.query });
            }
            if (data.kind === "remove") store.saved = store.saved.filter((s) => s.id !== data.id);
            return HttpResponse.json(store);
          },
        ),
      false,
    ),
  ),
];
