export type Role = "Front Desk" | "Reservations" | "Manager" | "Admin";
export type Permission =
  | "reservation.create"
  | "reservation.read"
  | "room.read"
  | "guest.read"
  | "pricing.manage"
  | "settings.manage"
  | "decision.approve";
export interface Staff {
  id: string;
  name: string;
  initials: string;
  role: Role;
  title: string;
  permissions: Permission[];
  propertyIds: string[];
}
export const properties = [
  {
    id: "halden",
    name: "The Halden",
    company: "Halden Hospitality",
    businessDate: "2026-11-26",
    time: "14:29",
    location: "London, United Kingdom",
  },
  {
    id: "linden",
    name: "The Linden",
    company: "Halden Hospitality",
    businessDate: "2026-11-26",
    time: "15:29",
    location: "Amsterdam, Netherlands",
  },
];
const basic: Permission[] = ["reservation.read", "room.read", "guest.read"];
export const users: Staff[] = [
  {
    id: "jordan",
    name: "Jordan Blake",
    initials: "JB",
    role: "Front Desk",
    title: "Front desk agent",
    permissions: [...basic, "reservation.create"],
    propertyIds: ["halden", "linden"],
  },
  {
    id: "alex",
    name: "Alex Morgan",
    initials: "AM",
    role: "Reservations",
    title: "Reservations agent",
    permissions: [...basic, "reservation.create"],
    propertyIds: ["halden"],
  },
  {
    id: "sam",
    name: "Sam Taylor",
    initials: "ST",
    role: "Manager",
    title: "Hotel manager",
    permissions: [...basic, "reservation.create", "pricing.manage", "decision.approve"],
    propertyIds: ["halden", "linden"],
  },
  {
    id: "riley",
    name: "Riley Chen",
    initials: "RC",
    role: "Admin",
    title: "Company administrator",
    permissions: [
      ...basic,
      "reservation.create",
      "pricing.manage",
      "decision.approve",
      "settings.manage",
    ],
    propertyIds: ["halden", "linden"],
  },
];
export const roomTypes = [
  { id: "classic", name: "Classic King", price: 229 },
  { id: "deluxe", name: "Deluxe Twin", price: 279 },
  { id: "suite", name: "Halden Suite", price: 429 },
];
export const rooms = Array.from({ length: 40 }, (_, i) => ({
  id: String(1701 + i),
  number: String(1701 + i),
  propertyId: i < 24 ? "halden" : "linden",
  type: roomTypes[i % 3]?.name ?? "Classic King",
  status: i === 1 ? "Dirty" : i % 5 === 0 ? "Occupied" : "Ready",
}));
export const arrivals = [
  {
    name: "Amira Rahman",
    initials: "AR",
    room: "1702",
    type: "Halden Suite",
    time: "15:00",
    nights: 3,
    status: "Needs attention",
    tier: "VIP",
  },
  {
    name: "James Wilson",
    initials: "JW",
    room: "1708",
    type: "Classic King",
    time: "15:30",
    nights: 2,
    status: "Ready",
    tier: "",
  },
  {
    name: "Sofia Martinez",
    initials: "SM",
    room: "1712",
    type: "Deluxe Twin",
    time: "16:00",
    nights: 4,
    status: "Ready",
    tier: "Gold",
  },
  {
    name: "Oliver & Emma Scott",
    initials: "OS",
    room: "1715",
    type: "Classic King",
    time: "16:30",
    nights: 1,
    status: "Ready",
    tier: "",
  },
];
