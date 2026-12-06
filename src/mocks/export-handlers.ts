import { http, HttpResponse } from "msw";
import { mockIdentity, auditRecords } from "./admin-db";
import { fieldProblem } from "./settings-handlers";
import { workflowDb, boardRooms } from "./workflow-db";
import { settingsDb } from "./settings-db";
import type { ExportData } from "@/lib/pms/admin-model";
export const exportHandlers = [
  http.get("*/api/v1/properties/:propertyId/exports", ({ request, params }) => {
    const id = String(params["propertyId"]),
      u = mockIdentity(request);
    if (!u?.propertyIds.includes(id))
      return fieldProblem({ _form: "No access to this property" }, 403);
    const s = settingsDb[id],
      db = workflowDb()[id];
    if (!s || !db) return fieldProblem({ _form: "Property not found" }, 404);
    const q = new URL(request.url).searchParams,
      kind = q.get("kind") ?? "reservations",
      term = (q.get("search") ?? "").toLowerCase();
    let data: ExportData = { filename: `${id}-${kind}`, columns: [], rows: [] };
    if (["reservations", "arrivals", "departures"].includes(kind)) {
      const day = q.get("date") ?? s.property.businessDate;
      const rows = db.reservations.filter((r) => {
        const g = db.guests.find((g) => g.id === r.guestId);
        return (
          `${g?.name} ${r.confirmation} ${r.stay.arrival} ${r.stay.departure} ${r.status}`
            .toLowerCase()
            .includes(term) &&
          (!q.get("status") || r.status === q.get("status")) &&
          (!q.get("type") || r.stay.roomTypeId === q.get("type")) &&
          (!q.get("from") || r.stay.departure >= String(q.get("from"))) &&
          (!q.get("to") || r.stay.arrival <= String(q.get("to"))) &&
          (kind === "reservations" ||
            (r.status !== "Cancelled" &&
              (kind === "arrivals" ? r.stay.arrival : r.stay.departure) === day))
        );
      });
      data = {
        ...data,
        columns: [
          "Confirmation",
          "Guest",
          "Arrival",
          "Departure",
          "Rooms",
          "Guests",
          "Room type",
          "Assigned rooms",
          "Status",
          "Expected time",
          "Total",
          "Currency",
        ],
        rows: rows.map((r) => [
          r.confirmation,
          db.guests.find((g) => g.id === r.guestId)?.name ?? "",
          r.stay.arrival,
          r.stay.departure,
          r.stay.quantity,
          r.stay.guests,
          s.roomTypes.find((t) => t.id === r.stay.roomTypeId)?.name ?? "",
          r.roomIds.map((id) => s.rooms.find((room) => room.id === id)?.number).join(", "),
          r.status,
          r.expectedTime,
          r.quote.total,
          r.quote.currency,
        ]),
      };
    } else if (kind === "guests")
      data = {
        ...data,
        columns: [
          "Name",
          "Email",
          "Phone",
          "Preferences",
          "VIP",
          "Do not rent",
          "Marketing consent",
          "Contact consent",
        ],
        rows: db.guests
          .filter((g) => `${g.name} ${g.email} ${g.phone}`.toLowerCase().includes(term))
          .map((g) => [
            g.name,
            g.email,
            g.phone,
            g.preferences,
            g.vip,
            g.doNotRent,
            g.marketingConsent,
            g.contactConsent,
          ]),
      };
    else if (kind === "rooms")
      data = {
        ...data,
        columns: ["Room", "Type", "Floor", "Status", "Reserved today", "Reason"],
        rows: boardRooms(id, db)
          .filter(
            (r) =>
              r.number.includes(term) &&
              (!q.get("type") || r.roomTypeId === q.get("type")) &&
              (!q.get("status") || r.status === q.get("status")) &&
              (!q.get("floor") || String(r.floor) === q.get("floor")) &&
              (!q.get("reserved") || r.reserved === (q.get("reserved") === "reserved")),
          )
          .map((r) => [
            r.number,
            s.roomTypes.find((t) => t.id === r.roomTypeId)?.name ?? "",
            r.floor,
            r.status,
            r.reserved,
            r.reason,
          ]),
      };
    else if (kind === "audit") {
      if (u.role !== "Admin") return fieldProblem({ _form: "Administrator access required" }, 403);
      data = {
        ...data,
        columns: ["When", "User", "Record type", "Record ID", "Action", "Before", "After"],
        rows: auditRecords
          .filter(
            (r) =>
              r.propertyId === id &&
              (!q.get("user") ||
                r.user.toLowerCase().includes(String(q.get("user")).toLowerCase())) &&
              (!q.get("recordType") ||
                r.recordType.toLowerCase().includes(String(q.get("recordType")).toLowerCase())) &&
              (!q.get("recordId") || r.recordId.includes(String(q.get("recordId")))) &&
              (!q.get("action") || r.action === q.get("action")) &&
              (!q.get("from") || r.at.slice(0, 10) >= String(q.get("from"))) &&
              (!q.get("to") || r.at.slice(0, 10) <= String(q.get("to"))),
          )
          .map((r) => [
            r.at,
            r.user,
            r.recordType,
            r.recordId,
            r.action,
            JSON.stringify(r.before),
            JSON.stringify(r.after),
          ]),
      };
    } else if (kind === "users") {
      if (u.role !== "Admin") return fieldProblem({ _form: "Administrator access required" }, 403);
      return fieldProblem({ _form: "Use the audit export for staff access changes." }, 422);
    } else return fieldProblem({ _form: "Unknown export type" }, 422);
    return HttpResponse.json(data);
  }),
];
