import { z } from "zod";
export const staySchema = z
  .object({
    arrival: z.string().date("Choose a valid arrival date"),
    departure: z.string().date("Choose a valid departure date"),
    guests: z.number().int().min(1).max(48),
    quantity: z.number().int().min(1).max(12),
    roomTypeId: z.string().min(1, "Choose a room type"),
    planId: z.string().min(1, "Choose a rate plan"),
  })
  .refine((v) => v.departure > v.arrival, {
    path: ["departure"],
    message: "Departure must be after arrival",
  })
  .refine((v) => (Date.parse(v.departure) - Date.parse(v.arrival)) / 86400000 <= 90, {
    path: ["departure"],
    message: "Choose a stay of 90 nights or fewer",
  });
export type Stay = z.infer<typeof staySchema>;
export const guestSchema = z.object({
  name: z.string().trim().min(1, "Enter the guest's name"),
  email: z.union([z.email("Enter a valid email"), z.literal("")]),
  phone: z.string(),
  preferences: z.string(),
  vip: z.boolean(),
  doNotRent: z.boolean(),
  marketingConsent: z.boolean(),
  contactConsent: z.boolean(),
});
export type GuestInput = z.infer<typeof guestSchema>;
export interface Guest extends GuestInput {
  id: string;
}
export const bookingSchema = z.object({
  stay: staySchema,
  guestId: z.string().min(1, "Choose a guest"),
  sharerIds: z.array(z.string()),
  guarantee: z.string().trim().min(1, "Enter a guarantee type"),
  notes: z.string(),
  source: z.enum(["staff", "phone", "walk-in", "email"]),
  expectedTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time"),
  doNotRentAcknowledged: z.boolean(),
});
export type BookingInput = z.infer<typeof bookingSchema>;
export interface Quote {
  nightly: { date: string; amount: number; tax: number }[];
  subtotal: number;
  tax: number;
  total: number;
  currency: string;
  available: number;
  cancellationPolicy: string;
}
export interface HistoryEntry {
  at: string;
  actor: string;
  text: string;
}
export interface Reservation extends BookingInput {
  id: string;
  confirmation: string;
  status: "Confirmed" | "In-house" | "Departed" | "Cancelled";
  roomIds: string[];
  quote: Quote;
  history: HistoryEntry[];
}
export type RoomStatus = "Clean" | "Dirty" | "Inspected" | "Out of order";
export const transitions: Record<RoomStatus, RoomStatus[]> = {
  Clean: ["Dirty", "Inspected", "Out of order"],
  Dirty: ["Clean", "Out of order"],
  Inspected: ["Dirty", "Out of order"],
  "Out of order": ["Dirty"],
};
export interface BoardRoom {
  id: string;
  number: string;
  roomTypeId: string;
  floor: number;
  status: RoomStatus;
  reason: string;
  reserved: boolean;
}
export interface Hold {
  id: string;
  roomTypeId: string;
  quantity: number;
  arrival: string;
  departure: string;
  label: string;
  active: boolean;
}
export interface AvailabilityRow {
  roomTypeId: string;
  date: string;
  sellable: number;
  holds: number;
  outOfOrder: number;
}
export type DecisionType =
  "Booking draft" | "Oversell alert" | "Hold release" | "Duplicate / fraud" | "Guest merge";
export interface Decision {
  id: string;
  type: DecisionType;
  title: string;
  reasons: string[];
  confidence: number;
  sourceText: string;
  status: "Pending" | "Approved" | "Rejected";
  booking: BookingInput | null;
  targetId: string;
  at: string;
  resultId: string;
}
export interface Activity {
  id: string;
  actor: string;
  what: string;
  at: string;
  status: string;
  decisionId: string;
  reversible: boolean;
  undoKind: "hold" | "draft" | "none";
  targetId: string;
}
export interface QuarantineItem {
  id: string;
  text: string;
  reason: string;
  status: "Quarantined" | "Released" | "Discarded";
}
export interface ImportProposal {
  types: { code: string; name: string; maxOccupancy: number; bedSetup: string }[];
  rooms: { number: string; typeCode: string; floor: number }[];
  source: string;
}
export interface WorkflowData {
  guests: Guest[];
  reservations: Reservation[];
  holds: Hold[];
  roomStates: Record<string, { status: RoomStatus; reason: string }>;
  decisions: Decision[];
  activities: Activity[];
  quarantine: QuarantineItem[];
  aiEnabled: boolean;
  aiTripped: boolean;
  sequence: number;
  proposal: ImportProposal | null;
}
export const overlaps = (a: string, d: string, b: string, e: string) => a < e && b < d;
export const activeReservation = (r: Reservation) =>
  r.status !== "Cancelled" && r.status !== "Departed";
export const guestBlank: GuestInput = {
  name: "",
  email: "",
  phone: "",
  preferences: "",
  vip: false,
  doNotRent: false,
  marketingConsent: false,
  contactConsent: true,
};
export function shiftDate(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
