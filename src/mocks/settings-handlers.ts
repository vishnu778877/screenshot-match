import { http, HttpResponse } from "msw";
import { z } from "zod";
import { settingsDb } from "./settings-db";
import { addAudit } from './admin-db';
import {
  propertySchema,
  roomTypeSchema,
  roomSchema,
  planSchema,
  priceSchema,
  seasonSchema,
  taxSchema,
  advanceDate,
  seasonPrices,
  calendarPrice,
  datesBetween,
  type SettingsData,
} from "@/lib/pms/settings-model";
const prefix = "*/api/v1/properties/:propertyId";
export function fieldProblem(errors: Record<string, string>, status = 422) {
  return HttpResponse.json(
    {
      type: "https://hotel.example/problems/validation",
      title: "Please check the highlighted fields",
      status,
      detail: "One or more fields need your attention.",
      errors,
    },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}
const idempotency = new Map<string, { signature: string; body: string; status: number }>();
function missing() {
  return HttpResponse.json(
    { title: "Not found", status: 404, detail: "This record no longer exists." },
    { status: 404 },
  );
}
async function write(
  request: Request,
  propertyId: string,
  action: (db: SettingsData, body: unknown) => Response,
) {
  const key = request.headers.get("Idempotency-Key");
  if (!key) return fieldProblem({ _form: "Idempotency-Key is required" }, 400);
  const db = settingsDb[propertyId];
  if (!db) return missing();
  const raw = await request.text();
  const signature = `${request.method}:${new URL(request.url).pathname}:${raw}`;
  const cached = idempotency.get(`${propertyId}:${key}`);
  if (cached) {
    if (cached.signature !== signature)
      return fieldProblem({ _form: "This request key was already used for different data." }, 409);
    return new HttpResponse(cached.body, {
      status: cached.status,
      headers: { "Content-Type": "application/json" },
    });
  }
  let body: unknown;
  try {
    body = raw ? JSON.parse(raw) : {};
  } catch {
    return fieldProblem({ _form: "Invalid JSON body" }, 400);
  }
  const before = structuredClone(db);
  const response = action(db, body);
  if (response.ok) addAudit(propertyId, request.headers.get('X-Staff-Name') ?? request.headers.get('X-Mock-Role') ?? 'Staff', 'Property settings', new URL(request.url).pathname.split('/').at(-1) ?? propertyId, request.method, before, db);
  if (response.ok)
    idempotency.set(`${propertyId}:${key}`, {
      signature,
      body: await response.clone().text(),
      status: response.status,
    });
  return response;
}
function validated<T>(schema: z.ZodType<T>, body: unknown, run: (data: T) => Response) {
  const result = schema.safeParse(body);
  if (!result.success)
    return fieldProblem(
      Object.fromEntries(result.error.issues.map((i) => [i.path.join("."), i.message])),
    );
  return run(result.data);
}
export const settingsHandlers = [
  http.get(`${prefix}/settings`, ({ params }) => {
    const db = settingsDb[String(params["propertyId"])];
    return db ? HttpResponse.json(db) : missing();
  }),
  http.get(`${prefix}/room-types`, ({ params }) =>
    HttpResponse.json(settingsDb[String(params["propertyId"])]?.roomTypes ?? []),
  ),
  http.get(`${prefix}/rooms`, ({ params, request }) => {
    const q = new URL(request.url).searchParams;
    return HttpResponse.json(
      (settingsDb[String(params["propertyId"])]?.rooms ?? []).filter(
        (r) =>
          (!q.get("type") || r.roomTypeId === q.get("type")) &&
          (!q.get("floor") || String(r.floor) === q.get("floor")) &&
          (!q.get("status") || r.status === q.get("status")),
      ),
    );
  }),
  http.put(`${prefix}/settings`, ({ request, params }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      validated(propertySchema, body, (data) => {
        db.property = { ...db.property, ...data };
        return HttpResponse.json(db.property);
      }),
    ),
  ),
  http.post(`${prefix}/advance-business-date`, ({ request, params }) =>
    write(request, String(params["propertyId"]), (db, body) => {
      const input = z.object({ confirmed: z.boolean(), expectedDate: z.string() }).safeParse(body);
      if (!input.success || input.data.confirmed !== true)
        return fieldProblem({ _form: "Confirm before advancing the business date." });
      if (input.data.expectedDate !== db.property.businessDate)
        return fieldProblem(
          { businessDate: "The business date changed. Refresh and try again." },
          409,
        );
      db.property.businessDate = advanceDate(db.property.businessDate);
      return HttpResponse.json(db.property);
    }),
  ),
  http.post(`${prefix}/logo`, ({ request, params }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      validated(
        z.object({
          name: z.string().min(1),
          type: z.enum(["image/png", "image/jpeg", "image/webp", "image/svg+xml"]),
          size: z.number().max(2 * 1024 * 1024, "Logo must be 2 MB or smaller"),
        }),
        body,
        (data) => {
          const url = `https://mock-assets.hotel.example/${db.property.id}/logo/${encodeURIComponent(data.name)}`;
          db.property.logoUrl = url;
          return HttpResponse.json({ url });
        },
      ),
    ),
  ),
  ...(["POST", "PUT"] as const).map((method) =>
    http[method === "POST" ? "post" : "put"](
      `${prefix}/room-types${method === "PUT" ? "/:id" : ""}`,
      ({ request, params }) =>
        write(request, String(params["propertyId"]), (db, body) =>
          validated(roomTypeSchema, body, (data) => {
            const id = method === "PUT" ? String(params["id"]) : crypto.randomUUID();
            const old = db.roomTypes.findIndex((t) => t.id === id);
            if (method === "PUT" && old < 0) return missing();
            if (
              db.roomTypes.some(
                (t) => t.id !== id && t.code.toLowerCase() === data.code.toLowerCase(),
              )
            )
              return fieldProblem({ code: "This room type code is already in use." }, 409);
            const item = { ...data, code: data.code.toUpperCase(), id, propertyId: db.property.id };
            if (old >= 0) db.roomTypes[old] = item;
            else db.roomTypes.push(item);
            return HttpResponse.json(item, { status: method === "POST" ? 201 : 200 });
          }),
        ),
    ),
  ),
  ...(["POST", "PUT"] as const).map((method) =>
    http[method === "POST" ? "post" : "put"](
      `${prefix}/rooms${method === "PUT" ? "/:id" : ""}`,
      ({ request, params }) =>
        write(request, String(params["propertyId"]), (db, body) =>
          validated(roomSchema, body, (data) => {
            const id = method === "PUT" ? String(params["id"]) : crypto.randomUUID();
            const old = db.rooms.findIndex((r) => r.id === id);
            if (method === "PUT" && old < 0) return missing();
            if (!db.roomTypes.some((t) => t.id === data.roomTypeId))
              return fieldProblem({ roomTypeId: "Choose an existing room type" });
            if (
              db.rooms.some(
                (r) => r.id !== id && r.number.toLowerCase() === data.number.toLowerCase(),
              )
            )
              return fieldProblem({ number: "This room number is already in use." }, 409);
            const item = { ...data, id, propertyId: db.property.id };
            if (old >= 0) db.rooms[old] = item;
            else db.rooms.push(item);
            return HttpResponse.json(item, { status: method === "POST" ? 201 : 200 });
          }),
        ),
    ),
  ),
  http.delete(`${prefix}/rooms/:id`, ({ request, params }) =>
    write(request, String(params["propertyId"]), (db) => {
      const index = db.rooms.findIndex((r) => r.id === String(params["id"]));
      if (index < 0) return missing();
      if (db.rooms[index]?.status === "Occupied")
        return fieldProblem(
          { _form: "An occupied room cannot be removed. Change its status first." },
          409,
        );
      db.rooms.splice(index, 1);
      return HttpResponse.json({ removed: true });
    }),
  ),
  http.get(`${prefix}/rate-plans`, ({ params }) =>
    HttpResponse.json(settingsDb[String(params["propertyId"])]?.plans ?? []),
  ),
  ...(["POST", "PUT"] as const).map((method) =>
    http[method === "POST" ? "post" : "put"](
      `${prefix}/rate-plans${method === "PUT" ? "/:id" : ""}`,
      ({ request, params }) =>
        write(request, String(params["propertyId"]), (db, body) =>
          validated(planSchema, body, (data) => {
            const id = method === "PUT" ? String(params["id"]) : crypto.randomUUID();
            const old = db.plans.find((p) => p.id === id);
            if (method === "PUT" && !old) return missing();
            if (
              db.plans.some((p) => p.id !== id && p.code.toLowerCase() === data.code.toLowerCase())
            )
              return fieldProblem({ code: "This rate plan code is already in use." }, 409);
            if (
              data.kind === "derived" &&
              !db.plans.some((p) => p.id === data.basePlanId && p.kind === "base" && p.id !== id)
            )
              return fieldProblem({ basePlanId: "Choose an independent base plan." });
            if (
              old?.kind === "base" &&
              data.kind === "derived" &&
              db.plans.some((p) => p.basePlanId === id)
            )
              return fieldProblem({ kind: "This base plan is used by derived plans." });
            if (data.kind === "base") {
              const errors = Object.fromEntries(
                db.roomTypes
                  .filter((t) => data.baseRates[t.id] === undefined)
                  .map((t) => [`baseRates.${t.id}`, "Enter a base rate for this room type"]),
              );
              if (Object.keys(errors).length) return fieldProblem(errors);
            }
            const item = {
              ...data,
              id,
              propertyId: db.property.id,
              prices: old?.prices ?? [],
              seasons: old?.seasons ?? [],
            };
            db.plans = old ? db.plans.map((p) => (p.id === id ? item : p)) : [...db.plans, item];
            return HttpResponse.json(item, { status: method === "POST" ? 201 : 200 });
          }),
        ),
    ),
  ),
  http.put(`${prefix}/rate-plans/:id/prices`, ({ request, params }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      validated(priceSchema, body, (data) => {
        const plan = db.plans.find((p) => p.id === String(params["id"]));
        if (!plan) return missing();
        if (plan.kind !== "base")
          return fieldProblem({ _form: "Derived prices are calculated from their base plan." });
        if (!db.roomTypes.some((t) => t.id === data.roomTypeId))
          return fieldProblem({ roomTypeId: "Choose an existing room type" });
        plan.prices = plan.prices.filter(
          (p) => !(p.date === data.date && p.roomTypeId === data.roomTypeId),
        );
        plan.prices.push(data);
        return HttpResponse.json(plan);
      }),
    ),
  ),
  http.post(`${prefix}/rate-plans/:id/seasons`, ({ request, params }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      validated(seasonSchema, body, (data) => {
        const plan = db.plans.find((p) => p.id === String(params["id"]));
        if (!plan) return missing();
        if (plan.kind !== "base")
          return fieldProblem({ _form: "Seasons must be loaded into a base plan." });
        if (!db.roomTypes.some((t) => t.id === data.roomTypeId))
          return fieldProblem({ roomTypeId: "Choose an existing room type" });
        const rows = seasonPrices(data);
        plan.prices = plan.prices.filter(
          (p) => !rows.some((r) => r.date === p.date && r.roomTypeId === p.roomTypeId),
        );
        plan.prices.push(...rows);
        plan.seasons.push({ ...data, id: crypto.randomUUID() });
        return HttpResponse.json({ daysLoaded: rows.length, plan });
      }),
    ),
  ),
  http.get(`${prefix}/rate-plans/:id/calendar`, ({ request, params }) => {
    const db = settingsDb[String(params["propertyId"])];
    const plan = db?.plans.find((p) => p.id === String(params["id"]));
    if (!db || !plan) return missing();
    const q = new URL(request.url).searchParams;
    const parsed = z
      .object({ from: priceSchema.shape.date, to: priceSchema.shape.date, roomTypeId: z.string() })
      .safeParse({ from: q.get("from"), to: q.get("to"), roomTypeId: q.get("roomTypeId") });
    if (!parsed.success)
      return fieldProblem({ _form: "Choose valid calendar dates and room type" });
    if (!db.roomTypes.some((t) => t.id === parsed.data.roomTypeId))
      return fieldProblem({ roomTypeId: "Choose an existing room type" });
    return HttpResponse.json(
      datesBetween(parsed.data.from, parsed.data.to).map((day) => ({
        date: day,
        amount: calendarPrice(db.plans, plan, parsed.data.roomTypeId, day),
      })),
    );
  }),
  http.get(`${prefix}/tax`, ({ params }) =>
    HttpResponse.json(settingsDb[String(params["propertyId"])]?.tax ?? {}),
  ),
  http.put(`${prefix}/tax`, ({ request, params }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      validated(taxSchema, body, (data) => {
        db.tax = data;
        return HttpResponse.json(data);
      }),
    ),
  ),
];
