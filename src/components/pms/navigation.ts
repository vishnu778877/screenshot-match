import {
  Home,
  Inbox,
  LogIn,
  LogOut,
  BellRing,
  CalendarDays,
  BedDouble,
  Users,
  TrendingUp,
  Wallet,
  ChartNoAxesColumn,
  SlidersHorizontal,
  UserRound,
  Palette,
} from "lucide-react";
import type { Phase } from "@/lib/pms/features";
export const navigation = [
  {
    label: "THE DAY",
    items: [
      { label: "Today", to: "/today", icon: Home, phase: "phase0" },
      { label: "Decisions", to: "/decisions", icon: Inbox, count: 9, phase: "phase0" },
      { label: "Arrivals", to: "/arrivals", icon: LogIn, count: 10, phase: "phase0" },
      { label: "In-house", to: "/in-house", icon: BellRing, phase: "phase1" },
      { label: "Departures", to: "/departures", icon: LogOut, phase: "phase0" },
    ],
  },
  {
    label: "THE HOTEL",
    items: [
      { label: "Bookings", to: "/bookings", icon: CalendarDays, phase: "phase0" },
      { label: "Rooms", to: "/rooms", icon: BedDouble, phase: "phase0" },
      { label: "Guests", to: "/guests", icon: Users, phase: "phase0" },
    ],
  },
  {
    label: "THE BUSINESS",
    items: [
      { label: "Pricing & channels", to: "/pricing", icon: TrendingUp, phase: "phase0" },
      { label: "Money", to: "/money", icon: Wallet, phase: "phase1" },
      { label: "Insights", to: "/insights", icon: ChartNoAxesColumn, phase: "phase1" },
    ],
  },
  {
    label: "SETUP",
    items: [
      { label: "Settings", to: "/settings/property", icon: SlidersHorizontal, phase: "phase0" },
      { label: "My preferences", to: "/preferences", icon: UserRound, phase: "phase0" },
    ],
  },
  {
    label: "PROTOTYPE",
    items: [{ label: "Design system", to: "/design", icon: Palette, phase: "phase0" }],
  },
] as const satisfies readonly {
  label: string;
  items: readonly { label: string; to: string; icon: typeof Home; count?: number; phase: Phase }[];
}[];
export type NavigationItem = (typeof navigation)[number]["items"][number];
export const settingItems = [
  ["Property", "/settings/property"],
  ["Room types", "/settings/room-types"],
  ["Rooms", "/settings/rooms"],
  ["Users & roles", "/settings/users"],
  ["Tenant", "/settings/tenant"],
  ["Security", "/settings/security"],
  ["Audit log", "/settings/audit-log"],
  ["AI settings", "/settings/ai"],
  ["AI activity ledger", "/settings/ai-activity"],
  ["Quarantine", "/settings/quarantine"],
  ["AI setup import", "/settings/ai-import"],
] as const;
