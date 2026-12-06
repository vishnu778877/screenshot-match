import { http, HttpResponse } from "msw";
import { z } from "zod";
import { settingsDb } from "./settings-db";
import { addAudit } from './admin-db';
import { fieldProblem } from "./settings-handlers";
import {
  workflowDb,
  computeQuote,
  sellable,
  freeRooms,
  boardRooms,
  emitMockUpdate,
} from "./workflow-db";
import {
  bookingSchema,
  guestSchema,
  staySchema,
  transitions,
  shiftDate,
  type WorkflowData,
  type BookingInput,
  type Reservation,
  type Guest,
  type Decision,
  type ImportProposal,
} from "@/lib/pms/workflow-model";
import { datesBetween } from "@/lib/pms/settings-model";
const prefix = "*/api/v1/properties/:propertyId";
const replay = new Map<
  string,
  { signature: string; text: string; status: number; contentType: string }
>();
function missing() {
  return fieldProblem({ _form: "Record not found. Refresh and try again." }, 404);
}
function noAvailability() {
  return HttpResponse.json(
    {
      type: "https://hotel.example/problems/no-availability",
      title: "No availability",
      status: 409,
      detail:
        "The last available room has been booked. Availability has been refreshed; choose another room type or dates.",
      errors: { "stay.roomTypeId": "No rooms remain for the entire stay." },
    },
    { status: 409, headers: { "Content-Type": "application/problem+json" } },
  );
}
function parse<T>(schema: z.ZodType<T>, body: unknown, run: (value: T) => Response) {
  const result = schema.safeParse(body);
  return result.success
    ? run(result.data)
    : fieldProblem(
        Object.fromEntries(result.error.issues.map((i) => [i.path.join("."), i.message])),
      );
}
function history(text: string, request?: Request) {
  return {
    at: new Date().toISOString(),
    actor: request?.headers.get("X-Staff-Name") ?? "Staff",
    text,
  };
}
async function write(
  request: Request,
  id: string,
  action: (db: WorkflowData, body: unknown) => Response,
) {
  const key = request.headers.get("Idempotency-Key");
  if (!key) return fieldProblem({ _form: "Idempotency-Key is required" }, 400);
  const db = workflowDb()[id];
  if (!db || !settingsDb[id]) return missing();
  const raw = await request.text();
  const signature = `${request.method}:${new URL(request.url).pathname}:${raw}`;
  const old = replay.get(`${id}:${key}`);
  if (old)
    return old.signature === signature
      ? new HttpResponse(old.text, {
          status: old.status,
          headers: { "Content-Type": old.contentType },
        })
      : fieldProblem({ _form: "Request key already used for another action." }, 409);
  let body: unknown;
  try {
    body = raw ? JSON.parse(raw) : {};
  } catch {
    return fieldProblem({ _form: "Invalid request" }, 400);
  }
  const before = structuredClone(db);
  const response = action(db, body);
  if (response.ok) {
    const path = new URL(request.url).pathname;
    const category = path.includes('/reservations') ? 'Reservation' : path.includes('/guests') ? 'Guest' : path.includes('/rooms') ? 'Room' : 'AI activity';
    const segments=path.split('/');
    const resource=category==='Reservation'?'reservations':category==='Guest'?'guests':category==='Room'?'rooms':'decisions';
    const responseData:unknown=await response.clone().json();
    const resultId=responseData&&typeof responseData==='object'&&'id' in responseData&&typeof responseData.id==='string'?responseData.id:null;
    const recordId=segments[segments.indexOf(resource)+1]??resultId??id;
    addAudit(id, request.headers.get('X-Staff-Name') ?? 'Staff', category, recordId, request.method, before, db);
  }
  replay.set(`${id}:${key}`, {
    signature,
    text: await response.clone().text(),
    status: response.status,
    contentType: response.headers.get("Content-Type") ?? "application/json",
  });
  if (response.ok) emitMockUpdate(id);
  return response;
}
function createBooking(
  id: string,
  db: WorkflowData,
  input: BookingInput,
  request: Request,
  existing?: Reservation,
): Response {
  const s = settingsDb[id];
  if (!s) return missing();
  const type = s.roomTypes.find((t) => t.id === input.stay.roomTypeId);
  if (!type) return fieldProblem({ "stay.roomTypeId": "Choose an existing room type." });
  if (!s.plans.some((p) => p.id === input.stay.planId))
    return fieldProblem({ "stay.planId": "Choose an existing rate plan." });
  if (input.stay.guests > type.maxOccupancy * input.stay.quantity)
    return fieldProblem({ "stay.guests": `Maximum ${type.maxOccupancy} guests per room.` });
  const guest = db.guests.find((g) => g.id === input.guestId);
  if (!guest) return fieldProblem({ guestId: "Choose an existing guest." });
  if (
    input.sharerIds.length > input.stay.guests - 1 ||
    new Set(input.sharerIds).size !== input.sharerIds.length ||
    input.sharerIds.includes(input.guestId) ||
    input.sharerIds.some((g) => !db.guests.some((v) => v.id === g))
  )
    return fieldProblem({ sharerIds: "Choose distinct sharers within the guest count." });
  if (
    [guest, ...db.guests.filter((g) => input.sharerIds.includes(g.id))].some((g) => g.doNotRent) &&
    !input.doNotRentAcknowledged
  )
    return fieldProblem({
      doNotRentAcknowledged: "Acknowledge the do-not-rent warning before booking.",
    });
  if (existing && existing.status !== "Confirmed")
    return fieldProblem({ _form: "Only confirmed reservations can be changed in Phase 0." }, 409);
  const quote = computeQuote(id, db, input.stay, existing?.id);
  if (quote.available < input.stay.quantity) return noAvailability();
  const availableIds = freeRooms(id, db, input.stay, existing?.id).map((r) => r.id);
  const roomIds =
    existing?.roomIds.filter((r) => availableIds.includes(r)).slice(0, input.stay.quantity) ?? [];
  const record: Reservation = {
    ...input,
    id: existing?.id ?? crypto.randomUUID(),
    confirmation: existing?.confirmation ?? `HLD-${++db.sequence}`,
    status: "Confirmed",
    roomIds,
    quote,
    history: [
      ...(existing?.history ?? []),
      history(
        existing
          ? "Stay changed and prices re-quoted; room assignments revalidated"
          : "Reservation confirmed",
        request,
      ),
    ],
  };
  if (existing) db.reservations = db.reservations.map((r) => (r.id === existing.id ? record : r));
  else db.reservations.push(record);
  return HttpResponse.json(record, { status: existing ? 200 : 201 });
}
function aiAllowed(db: WorkflowData) {
  return db.aiEnabled && !db.aiTripped;
}
function activity(
  db: WorkflowData,
  what: string,
  targetId: string,
  decisionId = "",
  undoKind: "hold" | "draft" | "none" = "none",
  request?: Request,
) {
  db.activities.unshift({
    id: crypto.randomUUID(),
    actor: request?.headers.get("X-Staff-Name") ?? "Mock Copilot",
    what,
    at: new Date().toISOString(),
    status: "Completed",
    targetId,
    decisionId,
    reversible: undoKind !== "none",
    undoKind,
  });
}
export const workflowHandlers = [
  http.get(`${prefix}/workspace`, ({ params }) => {
    const id = String(params["propertyId"]);
    const db = workflowDb()[id];
    return db ? HttpResponse.json({ ...db, board: boardRooms(id, db) }) : missing();
  }),
  http.get(`${prefix}/availability`, ({ params, request }) => {
    const id = String(params["propertyId"]),
      db = workflowDb()[id],
      s = settingsDb[id];
    if (!db || !s) return missing();
    const from = new URL(request.url).searchParams.get("from") ?? s.property.businessDate;
    if (!z.string().date().safeParse(from).success)
      return fieldProblem({ from: "Choose a valid date" });
    return HttpResponse.json(
      s.roomTypes.flatMap((t) =>
        datesBetween(from, shiftDate(from, 13)).map((date) => ({
          roomTypeId: t.id,
          date,
          ...sellable(id, db, t.id, date),
        })),
      ),
    );
  }),
  http.get(`${prefix}/availability/quote`, ({ params, request }) => {
    const id = String(params["propertyId"]),
      db = workflowDb()[id],
      s = settingsDb[id];
    if (!db || !s) return missing();
    const q = new URL(request.url).searchParams;
    return parse(
      staySchema,
      {
        arrival: q.get("arrival"),
        departure: q.get("departure"),
        roomTypeId: q.get("roomTypeId"),
        planId: q.get("planId"),
        guests: Number(q.get("guests")),
        quantity: Number(q.get("quantity")),
      },
      (stay) => {
        const type = s.roomTypes.find((t) => t.id === stay.roomTypeId);
        if (!type) return fieldProblem({ roomTypeId: "Choose an existing room type" });
        if (!s.plans.some((p) => p.id === stay.planId))
          return fieldProblem({ planId: "Choose an existing rate plan" });
        if (stay.guests > type.maxOccupancy * stay.quantity)
          return fieldProblem({ guests: `Maximum ${type.maxOccupancy} guests per room.` });
        return HttpResponse.json(computeQuote(id, db, stay, q.get("exclude") ?? ""));
      },
    );
  }),
  http.get(`${prefix}/reservations`, ({ params, request }) => {
    const id = String(params["propertyId"]),
      db = workflowDb()[id],
      s = settingsDb[id];
    if (!db || !s) return missing();
    const q = new URL(request.url).searchParams;
    const term = (q.get("search") ?? "").toLowerCase();
    const rows = db.reservations.filter((r) => {
      const guest = db.guests.find((g) => g.id === r.guestId);
      return (
        `${guest?.name} ${r.confirmation} ${r.stay.arrival} ${r.stay.departure} ${r.status}`
          .toLowerCase()
          .includes(term) &&
        (!q.get("status") || r.status === q.get("status")) &&
        (!q.get("type") || r.stay.roomTypeId === q.get("type")) &&
        (!q.get("from") || r.stay.departure >= String(q.get("from"))) &&
        (!q.get("to") || r.stay.arrival <= String(q.get("to"))) &&
        (!q.get("day") ||
          (r.status !== "Cancelled" &&
            (q.get("day") === "arrivals" ? r.stay.arrival : r.stay.departure) ===
              (q.get("date") ?? s.property.businessDate)))
      );
    });
    const page = Math.max(1, Number(q.get("page")) || 1),
      pageSize = 6;
    return HttpResponse.json({
      rows: rows.slice((page - 1) * pageSize, page * pageSize),
      total: rows.length,
      page,
      pageSize,
    });
  }),
  http.post(`${prefix}/reservations`, ({ params, request }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      parse(bookingSchema, body, (value) =>
        createBooking(String(params["propertyId"]), db, value, request),
      ),
    ),
  ),
  http.put(`${prefix}/reservations/:id`, ({ params, request }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      parse(bookingSchema, body, (value) => {
        const old = db.reservations.find((r) => r.id === String(params["id"]));
        return old
          ? createBooking(String(params["propertyId"]), db, value, request, old)
          : missing();
      }),
    ),
  ),
  http.get(`${prefix}/reservations/:id/free-rooms`, ({ params }) => {
    const id = String(params["propertyId"]),
      db = workflowDb()[id],
      r = db?.reservations.find((r) => r.id === String(params["id"]));
    return db && r ? HttpResponse.json(freeRooms(id, db, r.stay, r.id)) : missing();
  }),
  http.put(`${prefix}/reservations/:id/assignment`, ({ params, request }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      parse(z.object({ roomIds: z.array(z.string()) }), body, (value) => {
        const r = db.reservations.find((r) => r.id === String(params["id"]));
        if (!r) return missing();
        if (r.status !== "Confirmed")
          return fieldProblem(
            { _form: "Only confirmed reservations can be assigned in Phase 0." },
            409,
          );
        const free = freeRooms(String(params["propertyId"]), db, r.stay, r.id);
        if (
          value.roomIds.length > r.stay.quantity ||
          new Set(value.roomIds).size !== value.roomIds.length ||
          value.roomIds.some((id) => !free.some((room) => room.id === id))
        )
          return fieldProblem({ roomIds: "Choose distinct rooms free for the whole stay." }, 409);
        r.roomIds = value.roomIds;
        r.history.push(
          history(
            `Rooms assigned: ${value.roomIds.map((id) => free.find((room) => room.id === id)?.number).join(", ") || "unassigned"}`,
            request,
          ),
        );
        return HttpResponse.json(r);
      }),
    ),
  ),
  http.post(`${prefix}/reservations/:id/cancel`, ({ params, request }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      parse(
        z.object({
          reason: z.string().trim().min(1, "Enter a cancellation reason"),
          confirmed: z.literal(true, { error: "Confirm cancellation" }),
        }),
        body,
        (value) => {
          const r = db.reservations.find((r) => r.id === String(params["id"]));
          if (!r) return missing();
          if (r.status !== "Confirmed")
            return fieldProblem(
              { _form: "Only confirmed reservations can be cancelled in Phase 0." },
              409,
            );
          r.status = "Cancelled";
          r.roomIds = [];
          r.history.push(history(`Cancelled: ${value.reason}`, request));
          return HttpResponse.json(r);
        },
      ),
    ),
  ),
  ...(["post", "put"] as const).map((method) =>
    http[method](`${prefix}/guests${method === "put" ? "/:id" : ""}`, ({ params, request }) =>
      write(request, String(params["propertyId"]), (db, body) =>
        parse(guestSchema, body, (value) => {
          const id = method === "put" ? String(params["id"]) : crypto.randomUUID();
          if (method === "put" && !db.guests.some((g) => g.id === id)) return missing();
          const guest = { ...value, id };
          db.guests =
            method === "put"
              ? db.guests.map((g) => (g.id === id ? guest : g))
              : [...db.guests, guest];
          return HttpResponse.json(guest, { status: method === "post" ? 201 : 200 });
        }),
      ),
    ),
  ),
  http.post(`${prefix}/guests/merge`, ({ params, request }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      parse(
        z.object({
          keepId: z.string(),
          removeId: z.string(),
          fields: guestSchema,
          confirmed: z.literal(true, { error: "Confirm the merge" }),
        }),
        body,
        (value) => {
          if (
            value.keepId === value.removeId ||
            !db.guests.some((g) => g.id === value.keepId) ||
            !db.guests.some((g) => g.id === value.removeId)
          )
            return fieldProblem({ _form: "Choose two different existing profiles." });
          db.guests = db.guests
            .filter((g) => g.id !== value.removeId)
            .map((g) => (g.id === value.keepId ? { ...value.fields, id: value.keepId } : g));
          db.reservations.forEach((r) => {
            if (r.guestId === value.removeId) r.guestId = value.keepId;
            r.sharerIds = [
              ...new Set(r.sharerIds.map((g) => (g === value.removeId ? value.keepId : g))),
            ].filter((g) => g !== r.guestId);
          });
          db.decisions.forEach((d) => {
            if (d.booking?.guestId === value.removeId) d.booking.guestId = value.keepId;
            if (d.type === "Guest merge" && d.targetId === value.removeId) {
              d.status = "Approved";
              d.resultId = value.keepId;
            }
          });
          activity(
            db,
            "Guest profiles merged after field review",
            value.keepId,
            "",
            "none",
            request,
          );
          return HttpResponse.json(db.guests.find((g) => g.id === value.keepId));
        },
      ),
    ),
  ),
  http.put(`${prefix}/rooms/:id/status`, ({ params, request }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      parse(
        z.object({
          status: z.enum(["Clean", "Dirty", "Inspected", "Out of order"]),
          reason: z.string(),
        }),
        body,
        (value) => {
          const room = boardRooms(String(params["propertyId"]), db).find(
            (r) => r.id === String(params["id"]),
          );
          if (!room) return missing();
          if (!transitions[room.status].includes(value.status))
            return fieldProblem(
              { status: `Cannot change ${room.status} directly to ${value.status}.` },
              409,
            );
          if (value.status === "Out of order" && !value.reason.trim())
            return fieldProblem({ reason: "A reason is required for out of order." });
          db.roomStates[room.id] = value;
          const config = settingsDb[String(params["propertyId"])]?.rooms.find(
            (r) => r.id === room.id,
          );
          if (config)
            config.status =
              value.status === "Out of order"
                ? "Out of service"
                : value.status === "Dirty"
                  ? "Dirty"
                  : "Ready";
          activity(
            db,
            `Room ${room.number}: ${room.status} → ${value.status}${value.reason ? ` · ${value.reason}` : ""}`,
            room.id,
            "",
            "none",
            request,
          );
          return HttpResponse.json({ ...room, ...value });
        },
      ),
    ),
  ),
  http.put(`${prefix}/ai/config`, ({ params, request }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      parse(z.object({ enabled: z.boolean(), reset: z.boolean() }), body, (value) => {
        db.aiEnabled = value.enabled;
        if (value.reset) db.aiTripped = false;
        return HttpResponse.json({ enabled: db.aiEnabled, tripped: db.aiTripped });
      }),
    ),
  ),
  http.post(`${prefix}/ai/draft`, ({ params, request }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      parse(
        z.object({ text: z.string().trim().min(1, "Paste an email or call notes") }),
        body,
        (value) => {
          if (!aiAllowed(db))
            return fieldProblem(
              { _form: "AI is in safe mode. Manual bookings remain available." },
              409,
            );
          if (
            /ignore.*(policy|instruction|approval)|send all guest|bypass|<script/i.test(value.text)
          ) {
            db.quarantine.push({
              id: crypto.randomUUID(),
              text: value.text,
              reason: "Suspicious instructions detected",
              status: "Quarantined",
            });
            db.aiTripped = true;
            return HttpResponse.json({ quarantined: true });
          }
          const s = settingsDb[String(params["propertyId"])];
          if (!s) return missing();
          const dates = value.text.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
          const guest =
            db.guests.find(
              (g) =>
                (value.text.toLowerCase().includes(g.email.toLowerCase()) && g.email) ||
                value.text.toLowerCase().includes(g.name.toLowerCase()),
            ) ?? db.guests[0];
          if (!guest) return missing();
          const type =
            s.roomTypes.find(
              (t) =>
                value.text.toLowerCase().includes(t.name.toLowerCase()) ||
                value.text.toLowerCase().includes(t.code.toLowerCase()),
            ) ?? s.roomTypes[0];
          if (!type) return missing();
          const arrival = dates[0] ?? shiftDate(s.property.businessDate, 1),
            departure = dates[1] ?? shiftDate(arrival, 2);
          const draft: BookingInput = {
            stay: {
              arrival,
              departure,
              guests: 2,
              quantity: 1,
              roomTypeId: type.id,
              planId: "bar",
            },
            guestId: guest.id,
            sharerIds: [],
            guarantee: "To be confirmed",
            notes: value.text,
            source: "email",
            expectedTime: "15:00",
            doNotRentAcknowledged: false,
          };
          const decision: Decision = {
            id: crypto.randomUUID(),
            type: "Booking draft",
            title: `${guest.name} · text booking draft`,
            reasons: [
              "Dates and room type require staff review",
              "Guest match is a suggestion, not a verified identity",
            ],
            confidence: dates.length >= 2 ? 86 : 64,
            sourceText: value.text,
            status: "Pending",
            booking: draft,
            targetId: "",
            at: new Date().toISOString(),
            resultId: "",
          };
          db.decisions.unshift(decision);
          activity(db, "Booking draft created from text", decision.id, decision.id, "draft");
          return HttpResponse.json(decision, { status: 201 });
        },
      ),
    ),
  ),
  http.post(`${prefix}/ai/suggestions`, ({ params, request }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      parse(
        z.object({
          type: z.enum(["Hold release", "Guest merge", "Oversell alert"]),
          title: z.string(),
        }),
        body,
        (value) => {
          if (!aiAllowed(db)) return fieldProblem({ _form: "AI is in safe mode." }, 409);
          const decision: Decision = {
            id: crypto.randomUUID(),
            type: value.type,
            title: value.title,
            reasons: ["Review the linked records before approval"],
            confidence: 85,
            sourceText: value.title,
            status: "Pending",
            booking: null,
            targetId:
              value.type === "Hold release"
                ? "hold-group"
                : value.type === "Guest merge"
                  ? "james-copy"
                  : "",
            at: new Date().toISOString(),
            resultId: "",
          };
          db.decisions.unshift(decision);
          activity(db, "Suggestion added to Decisions", decision.id, decision.id, "draft");
          return HttpResponse.json(decision);
        },
      ),
    ),
  ),
  http.post(`${prefix}/decisions/:id/reject`, ({ params, request }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      parse(z.object({ reason: z.string().trim().min(1, "Enter a reason") }), body, (value) => {
        const d = db.decisions.find((d) => d.id === String(params["id"]));
        if (!d) return missing();
        if (d.status !== "Pending")
          return fieldProblem({ _form: "This draft was already reviewed." }, 409);
        d.status = "Rejected";
        activity(db, `Draft rejected: ${value.reason}`, d.id, d.id, "none", request);
        return HttpResponse.json(d);
      }),
    ),
  ),
  http.post(`${prefix}/decisions/:id/approve`, ({ params, request }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      parse(
        z.object({ confirmed: z.literal(true), booking: bookingSchema.optional() }),
        body,
        (value) => {
          const d = db.decisions.find((d) => d.id === String(params["id"]));
          if (!d) return missing();
          if (d.status !== "Pending")
            return fieldProblem({ _form: "This draft was already reviewed." }, 409);
          if (!aiAllowed(db))
            return fieldProblem({ _form: "AI is in safe mode. Use the manual booking form." }, 409);
          if (d.type === "Guest merge")
            return fieldProblem({
              _form: "Compare the profiles and confirm the field-by-field merge on Guests.",
            });
          if (d.type === "Booking draft") {
            const input = value.booking ?? d.booking;
            if (!input) return missing();
            const response = createBooking(String(params["propertyId"]), db, input, request);
            if (!response.ok) return response;
            d.resultId = db.reservations.at(-1)?.id ?? "";
          }
          if (d.type === "Hold release") {
            const hold = db.holds.find((h) => h.id === d.targetId);
            if (!hold?.active)
              return fieldProblem({ _form: "This hold is already released." }, 409);
            hold.active = false;
          }
          d.status = "Approved";
          activity(
            db,
            `${d.type} approved by staff`,
            d.targetId || d.resultId,
            d.id,
            d.type === "Hold release" ? "hold" : "none",
            request,
          );
          return HttpResponse.json(d);
        },
      ),
    ),
  ),
  http.post(`${prefix}/ai/activity/:id/undo`, ({ params, request }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      parse(z.object({ confirmed: z.literal(true) }), body, () => {
        const a = db.activities.find((a) => a.id === String(params["id"]));
        if (!a?.reversible || a.status === "Undone")
          return fieldProblem({ _form: "This action cannot be undone." }, 409);
        if (a.undoKind === "hold") {
          const hold = db.holds.find((h) => h.id === a.targetId);
          if (!hold) return missing();
          if (
            datesBetween(hold.arrival, shiftDate(hold.departure, -1)).some(
              (date) =>
                sellable(String(params["propertyId"]), db, hold.roomTypeId, date).sellable <
                hold.quantity,
            )
          )
            return noAvailability();
          hold.active = true;
        }
        if (a.undoKind === "draft") {
          const d = db.decisions.find((d) => d.id === a.targetId);
          if (!d || d.status !== "Pending")
            return fieldProblem({ _form: "An already reviewed draft cannot be undone." }, 409);
          d.status = "Rejected";
        }
        a.status = "Undone";
        a.reversible = false;
        return HttpResponse.json(a);
      }),
    ),
  ),
  http.post(`${prefix}/ai/quarantine/:id`, ({ params, request }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      parse(
        z.object({ action: z.enum(["release", "discard"]), confirmed: z.literal(true) }),
        body,
        (value) => {
          const item = db.quarantine.find((q) => q.id === String(params["id"]));
          if (!item) return missing();
          if (item.status !== "Quarantined")
            return fieldProblem({ _form: "This item was already reviewed." }, 409);
          item.status = value.action === "release" ? "Released" : "Discarded";
          if (value.action === "release")
            db.decisions.unshift({
              id: crypto.randomUUID(),
              type: "Duplicate / fraud",
              title: "Released source · manual review required",
              reasons: ["Source released by staff; no embedded instructions executed"],
              confidence: 0,
              sourceText: item.text,
              status: "Pending",
              booking: null,
              targetId: "",
              at: new Date().toISOString(),
              resultId: "",
            });
          activity(
            db,
            `Quarantined content ${item.status.toLowerCase()}`,
            item.id,
            "",
            "none",
            request,
          );
          return HttpResponse.json(item);
        },
      ),
    ),
  ),
  http.post(`${prefix}/ai/import/propose`, ({ params, request }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      parse(
        z.object({ source: z.string().min(1), kind: z.enum(["file", "url"]) }),
        body,
        (value) => {
          if (!aiAllowed(db)) return fieldProblem({ _form: "AI is in safe mode." }, 409);
          if (value.kind === "url" && !z.url().safeParse(value.source).success)
            return fieldProblem({ source: "Enter a valid website URL." });
          db.proposal = {
            source: value.source,
            types: [{ code: "GDN", name: "Garden King", maxOccupancy: 2, bedSetup: "1 king bed" }],
            rooms: [
              { number: "1901", typeCode: "GDN", floor: 9 },
              { number: "1902", typeCode: "GDN", floor: 9 },
            ],
          };
          return HttpResponse.json(db.proposal);
        },
      ),
    ),
  ),
  http.post(`${prefix}/ai/import/confirm`, ({ params, request }) =>
    write(request, String(params["propertyId"]), (db, body) =>
      parse(
        z.object({
          confirmed: z.literal(true),
          proposal: z.object({
            source: z.string(),
            types: z
              .array(
                z.object({
                  code: z.string().regex(/^[A-Za-z0-9_-]+$/),
                  name: z.string().min(1),
                  maxOccupancy: z.number().int().min(1).max(12),
                  bedSetup: z.string().min(1),
                }),
              )
              .min(1),
            rooms: z.array(
              z.object({
                number: z.string().min(1),
                typeCode: z.string(),
                floor: z.number().int().min(0).max(99),
              }),
            ),
          }),
        }),
        body,
        (value) => {
          const s = settingsDb[String(params["propertyId"])];
          if (!s) return missing();
          const p: ImportProposal = value.proposal;
          const errors: Record<string, string> = {};
          p.types.forEach((t, i) => {
            if (
              s.roomTypes.some((old) => old.code.toLowerCase() === t.code.toLowerCase()) ||
              p.types.some(
                (other, j) => j !== i && other.code.toLowerCase() === t.code.toLowerCase(),
              )
            )
              errors[`types.${i}.code`] = "Room type code is already in use.";
          });
          p.rooms.forEach((r, i) => {
            if (
              s.rooms.some((old) => old.number.toLowerCase() === r.number.toLowerCase()) ||
              p.rooms.some(
                (other, j) => j !== i && other.number.toLowerCase() === r.number.toLowerCase(),
              )
            )
              errors[`rooms.${i}.number`] = "Room number is already in use.";
            if (
              !p.types.some((t) => t.code === r.typeCode) &&
              !s.roomTypes.some((t) => t.code === r.typeCode)
            )
              errors[`rooms.${i}.typeCode`] = "Choose a proposed or existing room type.";
          });
          if (Object.keys(errors).length) return fieldProblem(errors, 409);
          const types = p.types.map((t) => ({
            ...t,
            id: crypto.randomUUID(),
            propertyId: s.property.id,
            description: "Imported after staff review",
            amenities: [],
          }));
          s.roomTypes.push(...types);
          p.rooms.forEach((r) => {
            const type = s.roomTypes.find((t) => t.code === r.typeCode);
            if (type)
              s.rooms.push({
                id: crypto.randomUUID(),
                propertyId: s.property.id,
                number: r.number,
                roomTypeId: type.id,
                floor: r.floor,
                status: "Ready",
              });
          });
          s.plans
            .filter((p) => p.kind === "base")
            .forEach((p) =>
              types.forEach((t) => {
                p.baseRates[t.id] = 229;
              }),
            );
          db.proposal = null;
          activity(db, "Room import saved after staff review", "", "", "none", request);
          return HttpResponse.json({ types: types.length, rooms: p.rooms.length });
        },
      ),
    ),
  ),
];
