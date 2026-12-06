import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { setupServer } from "msw/node";
import { settingsHandlers } from "@/mocks/settings-handlers";
import { settingsDb, makeSettingsDb } from "@/mocks/settings-db";
import { calendarPrice, seasonPrices, advanceDate } from "@/lib/pms/settings-model";
const server = setupServer(...settingsHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
beforeEach(() => {
  Object.assign(settingsDb, makeSettingsDb());
});
async function request(path: string, method = "GET", body?: unknown, key = crypto.randomUUID()) {
  return fetch(`http://localhost/api/v1/properties/halden${path}`, {
    method,
    headers: { "Content-Type": "application/json", "Idempotency-Key": key },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}
function db() {
  const d = settingsDb["halden"];
  if (!d) throw new Error("Missing fixture");
  return d;
}
describe("Property settings", () => {
  it("saves all property fields through the API", async () => {
    const input = {
      ...db().property,
      name: "The Halden Mayfair",
      address: "22 Brook Street",
      timeZone: "Europe/Paris",
      currency: "EUR",
      email: "frontdesk@halden.example",
      phone: "+44 20 7946 0199",
      checkIn: "16:00",
      checkOut: "12:00",
      website: "https://halden.example",
      logoUrl: "",
    };
    expect((await request("/settings", "PUT", input)).status).toBe(200);
    const data = await (await request("/settings")).json();
    expect(data.property).toMatchObject(input);
  });
  it("requires confirmation before advancing the business date", async () => {
    const response = await request("/advance-business-date", "POST", {
      confirmed: false,
      expectedDate: "2026-11-26",
    });
    expect(response.status).toBe(422);
    expect(db().property.businessDate).toBe("2026-11-26");
  });
  it("advances one day once when the same request is retried", async () => {
    const key = crypto.randomUUID();
    const body = { confirmed: true, expectedDate: "2026-11-26" };
    expect((await request("/advance-business-date", "POST", body, key)).status).toBe(200);
    expect((await request("/advance-business-date", "POST", body, key)).status).toBe(200);
    expect(db().property.businessDate).toBe("2026-11-27");
    expect(settingsDb["linden"]?.property.businessDate).toBe("2026-11-26");
  });
  it("rejects an outdated business date", async () => {
    const response = await request("/advance-business-date", "POST", {
      confirmed: true,
      expectedDate: "2026-11-25",
    });
    expect(response.status).toBe(409);
    expect((await response.json()).errors.businessDate).toContain("changed");
  });
  it("returns a mock URL for a logo upload", async () => {
    const response = await request("/logo", "POST", {
      name: "halden.png",
      type: "image/png",
      size: 1000,
    });
    expect((await response.json()).url).toBe(
      "https://mock-assets.hotel.example/halden/logo/halden.png",
    );
  });
  it("returns RFC 7807 errors mapped to individual fields", async () => {
    const response = await request("/settings", "PUT", {
      ...db().property,
      email: "not-email",
      timeZone: "Not/AZone",
    });
    expect(response.headers.get("content-type")).toContain("application/problem+json");
    const error = await response.json();
    expect(error.status).toBe(422);
    expect(error.errors.email).toBe("Enter a valid email");
    expect(error.errors.timeZone).toBe("Choose a valid time zone");
  });
});
describe("Room inventory", () => {
  it("rejects room type codes case-insensitively", async () => {
    const response = await request("/room-types", "POST", { ...db().roomTypes[0], code: "clk" });
    expect(response.status).toBe(409);
    expect((await response.json()).errors.code).toBe("This room type code is already in use.");
  });
  it("creates and edits a room type with all requested fields", async () => {
    const input = {
      code: "FAM",
      name: "Family Room",
      description: "Space for the whole family",
      maxOccupancy: 4,
      bedSetup: "2 queen beds",
      amenities: ["Wi-Fi", "Bathtub"],
    };
    const created = await (await request("/room-types", "POST", input)).json();
    expect(created).toMatchObject(input);
    const updated = await request(`/room-types/${created.id}`, "PUT", {
      ...input,
      name: "Family Suite",
    });
    expect(updated.status).toBe(200);
    expect(db().roomTypes.find((t) => t.id === created.id)?.name).toBe("Family Suite");
  });
  it("rejects duplicate room numbers in the same property", async () => {
    const response = await request("/rooms", "POST", {
      number: "1701",
      roomTypeId: "classic",
      floor: 1,
      status: "Ready",
    });
    expect(response.status).toBe(409);
    expect((await response.json()).errors.number).toBe("This room number is already in use.");
  });
  it("creates edits and removes one room at a time", async () => {
    const created = await (
      await request("/rooms", "POST", {
        number: "1901",
        roomTypeId: "classic",
        floor: 9,
        status: "Ready",
      })
    ).json();
    expect(db().rooms).toHaveLength(25);
    expect(
      (
        await request(`/rooms/${created.id}`, "PUT", {
          number: "1902",
          roomTypeId: "suite",
          floor: 9,
          status: "Dirty",
        })
      ).status,
    ).toBe(200);
    expect(db().rooms.find((r) => r.id === created.id)?.number).toBe("1902");
    expect((await request(`/rooms/${created.id}`, "DELETE", {})).status).toBe(200);
    expect(db().rooms).toHaveLength(24);
  });
  it("filters rooms by type floor and status together", async () => {
    const rows = await (await request("/rooms?type=classic&floor=1&status=Ready")).json();
    expect(rows.length).toBeGreaterThan(0);
    expect(
      rows.every(
        (r: { roomTypeId: string; floor: number; status: string }) =>
          r.roomTypeId === "classic" && r.floor === 1 && r.status === "Ready",
      ),
    ).toBe(true);
  });
  it("does not accept bulk room creation in Phase 0", async () => {
    const response = await request("/rooms", "POST", [
      { number: "1901", roomTypeId: "classic", floor: 1, status: "Ready" },
      { number: "1902", roomTypeId: "classic", floor: 1, status: "Ready" },
    ]);
    expect(response.status).toBe(422);
    expect(db().rooms).toHaveLength(24);
  });
  it("keeps occupied rooms in inventory when removal is requested", async () => {
    const occupied = db().rooms.find((room) => room.status === "Occupied");
    if (!occupied) throw new Error("Missing occupied room");
    const response = await request(`/rooms/${occupied.id}`, "DELETE", {});
    expect(response.status).toBe(409);
    expect(db().rooms.some((room) => room.id === occupied.id)).toBe(true);
  });
});
describe("Rate plans and taxes", () => {
  it("stores base rates per room type and text cancellation policy", async () => {
    const base = db().plans[0];
    if (!base) throw new Error("No plan");
    const response = await request("/rate-plans/bar", "PUT", {
      ...base,
      baseRates: { classic: 250, deluxe: 300, suite: 450 },
      cancellationPolicy: "Cancel up to 24 hours before arrival.",
    });
    expect(response.status).toBe(200);
    expect(db().plans[0]?.baseRates).toEqual({ classic: 250, deluxe: 300, suite: 450 });
    expect(db().plans[0]?.cancellationPolicy).toBe("Cancel up to 24 hours before arrival.");
  });
  it("stores date-specific base prices and reads them from the calendar endpoint", async () => {
    await request("/rate-plans/bar/prices", "PUT", {
      roomTypeId: "classic",
      date: "2026-11-26",
      amount: 310,
    });
    const rows = await (
      await request("/rate-plans/bar/calendar?roomTypeId=classic&from=2026-11-26&to=2026-11-27")
    ).json();
    expect(rows).toEqual([
      { date: "2026-11-26", amount: 310 },
      { date: "2026-11-27", amount: 229 },
    ]);
  });
  it("calculates percentage-off derived rates from the base calendar", async () => {
    await request("/rate-plans/bar/prices", "PUT", {
      roomTypeId: "classic",
      date: "2026-11-26",
      amount: 300,
    });
    const rows = await (
      await request("/rate-plans/advance/calendar?roomTypeId=classic&from=2026-11-26&to=2026-11-26")
    ).json();
    expect(rows[0]?.amount).toBe(255);
  });
  it("calculates amount-off derived rates", async () => {
    const advance = db().plans[1];
    if (!advance) throw new Error("No plan");
    await request("/rate-plans/advance", "PUT", {
      ...advance,
      adjustmentKind: "amount",
      adjustment: 30,
    });
    const rows = await (
      await request("/rate-plans/advance/calendar?roomTypeId=classic&from=2026-11-26&to=2026-11-26")
    ).json();
    expect(rows[0]?.amount).toBe(199);
  });
  it("loads a season in bulk with Friday and Saturday weekend prices", async () => {
    const response = await request("/rate-plans/bar/seasons", "POST", {
      name: "Winter opening",
      from: "2026-11-26",
      to: "2026-11-29",
      roomTypeId: "classic",
      weekdayPrice: 250,
      weekendPrice: 300,
    });
    expect((await response.json()).daysLoaded).toBe(4);
    const rows = await (
      await request("/rate-plans/bar/calendar?roomTypeId=classic&from=2026-11-26&to=2026-11-29")
    ).json();
    expect(rows.map((r: { amount: number }) => r.amount)).toEqual([250, 300, 300, 250]);
  });
  it("rejects reversed season ranges next to the end-date field", async () => {
    const response = await request("/rate-plans/bar/seasons", "POST", {
      name: "Winter",
      from: "2026-11-29",
      to: "2026-11-26",
      roomTypeId: "classic",
      weekdayPrice: 250,
      weekendPrice: 300,
    });
    expect(response.status).toBe(422);
    expect((await response.json()).errors.to).toBe("End date must be on or after start date");
  });
  it("stores one property tax percentage with its effective date", async () => {
    expect(
      (await request("/tax", "PUT", { percentage: 17.5, effectiveDate: "2027-01-01" })).status,
    ).toBe(200);
    expect(await (await request("/tax")).json()).toEqual({
      percentage: 17.5,
      effectiveDate: "2027-01-01",
    });
    expect(settingsDb["linden"]?.tax.percentage).toBe(9);
  });
  it("rejects tax percentages above 100 next to the percentage field", async () => {
    const response = await request("/tax", "PUT", { percentage: 101, effectiveDate: "2027-01-01" });
    expect(response.status).toBe(422);
    expect((await response.json()).errors.percentage).toBe("Tax cannot exceed 100%");
  });
});
describe("Write contract", () => {
  it("rejects reusing a request key for a different write", async () => {
    const key = crypto.randomUUID();
    await request("/tax", "PUT", { percentage: 10, effectiveDate: "2027-01-01" }, key);
    const response = await request(
      "/tax",
      "PUT",
      { percentage: 15, effectiveDate: "2027-01-01" },
      key,
    );
    expect(response.status).toBe(409);
    expect(db().tax.percentage).toBe(10);
  });
  it("rejects a write without an Idempotency-Key", async () => {
    const response = await fetch("http://localhost/api/v1/properties/halden/tax", {
      method: "PUT",
      body: JSON.stringify({ percentage: 10, effectiveDate: "2027-01-01" }),
    });
    expect(response.status).toBe(400);
  });
  it("replays creates without creating a second room", async () => {
    const key = crypto.randomUUID(),
      body = { number: "1999", roomTypeId: "classic", floor: 1, status: "Ready" };
    const first = await (await request("/rooms", "POST", body, key)).json();
    const second = await (await request("/rooms", "POST", body, key)).json();
    expect(first.id).toBe(second.id);
    expect(db().rooms.filter((r) => r.number === "1999")).toHaveLength(1);
  });
});
