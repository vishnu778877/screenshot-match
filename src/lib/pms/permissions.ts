import type { Permission, Staff } from "@/mocks/fixtures";
// Presentation-only permission checks. Real API authorization must be enforced by the service.
export function can(user: Staff | null | undefined, permission: Permission): boolean {
  return user?.permissions.includes(permission) ?? false;
}
