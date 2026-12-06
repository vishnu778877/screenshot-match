import { properties, roomTypes, rooms } from "./fixtures";
import type { SettingsData } from "@/lib/pms/settings-model";
export function makeSettingsDb(): Record<string, SettingsData> {
  return Object.fromEntries(
    properties.map((p) => [
      p.id,
      {
        property: {
          ...p,
          address:
            p.id === "halden"
              ? "18 Brook Street, Mayfair, London W1K 5DF"
              : "42 Prinsengracht, 1015 DX Amsterdam",
          timeZone: p.id === "halden" ? "Europe/London" : "Europe/Amsterdam",
          currency: p.id === "halden" ? "GBP" : "EUR",
          email: `stay@the${p.id}.example`,
          phone: p.id === "halden" ? "+44 20 7946 0182" : "+31 20 555 0142",
          website: `https://the${p.id}.example`,
          checkIn: "15:00",
          checkOut: "11:00",
          logoUrl: "",
        },
        roomTypes: roomTypes.map((t, i) => ({
          id: t.id,
          propertyId: p.id,
          code: ["CLK", "DLT", "HST"][i] ?? "STD",
          name: t.name,
          description:
            [
              "A calm retreat with a king bed and courtyard views.",
              "A bright twin room with generous space to unwind.",
              "Our signature suite with a separate living room.",
            ][i] ?? "",
          maxOccupancy: i === 2 ? 4 : 2,
          bedSetup: i === 1 ? "2 twin beds" : i === 2 ? "1 king bed + sofa bed" : "1 king bed",
          amenities:
            i === 2
              ? ["Wi-Fi", "Air conditioning", "Coffee machine", "Bathrobe", "Bathtub"]
              : ["Wi-Fi", "Air conditioning", "Coffee machine"],
        })),
        rooms: rooms
          .filter((r) => r.propertyId === p.id)
          .map((r, i) => ({
            id: r.id,
            propertyId: p.id,
            number: r.number,
            roomTypeId: roomTypes.find((t) => t.name === r.type)?.id ?? "classic",
            floor: Math.floor(i / 8) + 1,
            status: r.status as "Ready" | "Dirty" | "Occupied",
          })),
        plans: [
          {
            id: "bar",
            propertyId: p.id,
            code: "BAR",
            name: "Best available rate",
            kind: "base",
            basePlanId: "",
            adjustmentKind: "percent",
            adjustment: 0,
            cancellationPolicy:
              "Free cancellation until 18:00 two days before arrival. Later cancellations are charged the first night.",
            baseRates: { classic: 229, deluxe: 279, suite: 429 },
            prices: [],
            seasons: [],
          },
          {
            id: "advance",
            propertyId: p.id,
            code: "ADV",
            name: "Advance purchase",
            kind: "derived",
            basePlanId: "bar",
            adjustmentKind: "percent",
            adjustment: 15,
            cancellationPolicy: "Non-refundable. Full payment is required at the time of booking.",
            baseRates: {},
            prices: [],
            seasons: [],
          },
        ],
        tax: { percentage: p.id === "halden" ? 20 : 9, effectiveDate: "2026-01-01" },
      } satisfies SettingsData,
    ]),
  );
}
export const settingsDb = makeSettingsDb();
