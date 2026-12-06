import { users, type Role, type Staff } from "./fixtures";
import {
  defaultPreferences,
  type AdminData,
  type Preferences,
  type SearchHistory,
  type AuditRecord,
} from "@/lib/pms/admin-model";
export function makeAdminData(): AdminData {
  const limits = {
    requestLimit: 600,
    burstLimit: 60,
    features: { booking: true, guestMerge: true, ai: true, exports: true },
  };
  return {
    users: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: `${u.id}@halden.example`,
      enabled: true,
      propertyIds: [...u.propertyIds],
    })),
    assignments: Object.fromEntries(users.map((u) => [u.id, u.role])),
    roles: users.map((u) => ({ name: u.role, permissions: [...u.permissions] })),
    company: structuredClone(limits),
    property: structuredClone(limits),
    security: {
      mfaPolicy: "admins",
      sessionMinutes: 480,
      encryption: {
        status: "Healthy · mock status",
        algorithm: "AES-256-GCM",
        keyId: "key-2026-11",
        rotatedAt: "2026-11-01T00:00:00Z",
      },
    },
    sessions: [
      {
        id: "session-current",
        userId: "riley",
        device: "Chrome · Front desk workstation",
        location: "London",
        lastActive: "2026-11-26T14:29:00Z",
        current: true,
        active: true,
      },
      {
        id: "session-sam",
        userId: "sam",
        device: "Safari · iPad",
        location: "London",
        lastActive: "2026-11-26T14:22:00Z",
        current: false,
        active: true,
      },
    ],
    ai: {
      provider: "OpenAI",
      primaryModel: "gpt-5-mini",
      fallbackProvider: "Anthropic",
      routing: "balanced",
      guardrails: {
        maxRateAdjustment: 10,
        minConfidence: 80,
        blockSuspicious: true,
        requireReason: true,
      },
      autonomy: {
        bookingWrites: "L2",
        roomAssignment: "L1",
        holdRelease: "L2",
        guestMerge: "L2",
        rateChanges: "L1",
      },
    },
  };
}
let company: AdminData | undefined;
let properties: Record<string, Pick<AdminData, "property" | "ai">> = {};
export const preferenceStore: Record<string, Preferences> = {};
export const searchStore: Record<string, SearchHistory> = {};
export const auditRecords: AuditRecord[] = [];
export function adminDb(propertyId = "halden"): AdminData {
  company ??= makeAdminData();
  properties[propertyId] ??= {
    property: structuredClone(company.property),
    ai: structuredClone(company.ai),
  };
  return {
    ...company,
    property: properties[propertyId]?.property ?? company.property,
    ai: properties[propertyId]?.ai ?? company.ai,
  };
}
export function companyDb() {
  company ??= makeAdminData();
  return company;
}
export function setPropertyAdmin(id: string, patch: Partial<Pick<AdminData, "property" | "ai">>) {
  const old = adminDb(id);
  properties[id] = { property: patch.property ?? old.property, ai: patch.ai ?? old.ai };
}
export function addAudit(
  propertyId: string,
  user: string,
  recordType: string,
  recordId: string,
  action: string,
  before: unknown,
  after: unknown,
) {
  auditRecords.unshift({
    id: crypto.randomUUID(),
    propertyId,
    user,
    recordType,
    recordId,
    action,
    at: new Date().toISOString(),
    before: structuredClone(before),
    after: structuredClone(after),
  });
}
export function resetAdminDb() {
  company = makeAdminData();
  properties = {};
  Object.keys(preferenceStore).forEach((k) => delete preferenceStore[k]);
  Object.keys(searchStore).forEach((k) => delete searchStore[k]);
  auditRecords.length = 0;
}
export function mockIdentity(request: Request): Staff | null {
  const role = request.headers.get("X-Mock-Role") ?? "Front Desk";
  const c = companyDb();
  const original = users.find((u) => u.role === role);
  if (!original) return null;
  const u = c.users.find((u) => u.id === original.id);
  if (!u?.enabled) return null;
  const assigned = c.assignments[u.id];
  if (!assigned) return null;
  return {
    ...original,
    name: u.name,
    role: assigned,
    propertyIds: [...u.propertyIds],
    permissions: [...(c.roles.find((r) => r.name === assigned)?.permissions ?? [])],
  };
}
export function storedPreferences(userId: string): Preferences {
  return preferenceStore[userId] ?? { ...defaultPreferences };
}
