import { z } from "zod";
import type { Role, Permission, Staff } from "@/mocks/fixtures";
export const preferenceSchema = z.object({
  theme: z.enum(["light", "dark"]),
  density: z.enum(["comfortable", "compact"]),
  largeTouch: z.boolean(),
  language: z.enum(["en", "fr", "de"]),
  reducedMotion: z.boolean(),
  largerText: z.boolean(),
  defaultProperty: z.string().min(1),
  landingPage: z.enum([
    "/today",
    "/bookings",
    "/arrivals",
    "/departures",
    "/rooms",
    "/guests",
    "/decisions",
  ]),
  copilotOpen: z.boolean(),
});
export type Preferences = z.infer<typeof preferenceSchema>;
export const defaultPreferences: Preferences = {
  theme: "light",
  density: "comfortable",
  largeTouch: false,
  language: "en",
  reducedMotion: false,
  largerText: false,
  defaultProperty: "halden",
  landingPage: "/today",
  copilotOpen: true,
};
export const staffSchema = z.object({
  name: z.string().trim().min(1, "Enter a name"),
  email: z.email("Enter a valid email"),
  role: z.enum(["Front Desk", "Reservations", "Manager", "Admin"]),
  propertyIds: z.array(z.string()).min(1, "Choose at least one property"),
});
export type StaffInput = z.infer<typeof staffSchema>;
export interface AdminUser {
  id: string;
  name: string;
  email: string;
  enabled: boolean;
  propertyIds: string[];
}
export interface RoleDefinition {
  name: Role;
  permissions: Permission[];
}
export const modules: { name: string; permissions: Permission[] }[] = [
  { name: "Bookings", permissions: ["reservation.read", "reservation.create"] },
  { name: "Rooms", permissions: ["room.read"] },
  { name: "Guests", permissions: ["guest.read"] },
  { name: "Pricing", permissions: ["pricing.manage"] },
  { name: "Setup", permissions: ["settings.manage"] },
  { name: "Decisions", permissions: ["decision.approve"] },
];
export const tenantSchema = z
  .object({
    scope: z.enum(["company", "property"]),
    requestLimit: z
      .number()
      .int()
      .min(10, "Minimum 10 requests per minute")
      .max(100000, "Maximum 100,000 requests per minute"),
    burstLimit: z.number().int().min(1).max(10000),
    features: z.object({
      booking: z.boolean(),
      guestMerge: z.boolean(),
      ai: z.boolean(),
      exports: z.boolean(),
    }),
    confirmed: z.literal(true, { error: "Confirm these changes" }),
  })
  .refine((v) => v.burstLimit <= v.requestLimit, {
    path: ["burstLimit"],
    message: "Burst limit cannot exceed the request limit",
  });
export type TenantConfig = Omit<z.infer<typeof tenantSchema>, "confirmed" | "scope">;
export const securitySchema = z.object({
  mfaPolicy: z.enum(["optional", "admins", "all"]),
  sessionMinutes: z.number().int().min(5).max(1440),
  confirmed: z.literal(true, { error: "Confirm security policy changes" }),
});
export interface Session {
  id: string;
  userId: string;
  device: string;
  location: string;
  lastActive: string;
  current: boolean;
  active: boolean;
}
export const aiSchema = z.object({
  provider: z.enum(["OpenAI", "Anthropic", "Google"]),
  primaryModel: z.string().min(1),
  fallbackProvider: z.enum(["OpenAI", "Anthropic", "Google", "None"]),
  routing: z.enum(["balanced", "quality", "cost"]),
  guardrails: z.object({
    maxRateAdjustment: z.number().min(0).max(20, "Phase 0 adjustments cannot exceed 20%"),
    minConfidence: z.number().min(50).max(100),
    blockSuspicious: z.literal(true, { error: "Suspicious-content blocking is mandatory" }),
    requireReason: z.literal(true, { error: "Action reasons are mandatory" }),
  }),
  autonomy: z.object({
    bookingWrites: z.literal("L2", { error: "Booking writes must stay at L2 in Phase 0" }),
    roomAssignment: z.enum(["L0", "L1", "L2"]),
    holdRelease: z.enum(["L0", "L1", "L2"]),
    guestMerge: z.enum(["L0", "L1", "L2"]),
    rateChanges: z.enum(["L0", "L1", "L2"]),
  }),
  confirmed: z.literal(true, { error: "Confirm AI policy changes" }),
});
export type AiConfig = Omit<z.infer<typeof aiSchema>, "confirmed">;
export interface AuditRecord {
  id: string;
  propertyId: string;
  user: string;
  recordType: string;
  recordId: string;
  action: string;
  at: string;
  before: unknown;
  after: unknown;
}
export interface AdminData {
  users: AdminUser[];
  assignments: Record<string, Role>;
  roles: RoleDefinition[];
  company: TenantConfig;
  property: TenantConfig;
  security: {
    mfaPolicy: "optional" | "admins" | "all";
    sessionMinutes: number;
    encryption: { status: string; algorithm: string; keyId: string; rotatedAt: string };
  };
  sessions: Session[];
  ai: AiConfig;
}
export interface ExportData {
  filename: string;
  columns: string[];
  rows: (string | number | boolean)[][];
}
export interface SearchResult {
  id: string;
  kind: "reservation" | "guest" | "room";
  title: string;
  subtitle: string;
}
export interface SearchHistory {
  recent: SearchResult[];
  saved: { id: string; name: string; query: string }[];
}
export const models: Record<string, string[]> = {
  OpenAI: ["gpt-5-mini", "gpt-5"],
  Anthropic: ["claude-sonnet-4-5", "claude-haiku-4-5"],
  Google: ["gemini-2.5-flash", "gemini-2.5-pro"],
};
