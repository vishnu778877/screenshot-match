import { create } from "zustand";
import type { Role } from "@/mocks/fixtures";
interface WorkspaceState {
  propertyId: string;
  role: Role;
  signedOut: boolean;
  dark: boolean;
  largeTouch: boolean;
  sidebarCollapsed: boolean;
  copilotOpen: boolean;
  resolved: number[];
  dismissed: number[];
  setProperty: (id: string) => void;
  setRole: (role: Role) => void;
  signOut: () => void;
  toggleDark: () => void;
  toggleTouch: () => void;
  toggleSidebar: () => void;
  toggleCopilot: () => void;
  resolve: (id: number) => void;
  dismiss: (id: number) => void;
}
export const useWorkspace = create<WorkspaceState>((set) => ({
  propertyId: "halden",
  role: "Front Desk",
  signedOut: false,
  dark: false,
  largeTouch: false,
  sidebarCollapsed: false,
  copilotOpen: true,
  resolved: [],
  dismissed: [],
  setProperty: (propertyId) => set({ propertyId, resolved: [], dismissed: [] }),
  setRole: (role) => set({ role, signedOut: false, propertyId: "halden" }),
  signOut: () => set({ signedOut: true, resolved: [], dismissed: [] }),
  toggleDark: () => set((s) => ({ dark: !s.dark })),
  toggleTouch: () => set((s) => ({ largeTouch: !s.largeTouch })),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  toggleCopilot: () => set((s) => ({ copilotOpen: !s.copilotOpen })),
  resolve: (id) => set((s) => ({ resolved: [...new Set([...s.resolved, id])] })),
  dismiss: (id) => set((s) => ({ dismissed: [...new Set([...s.dismissed, id])] })),
}));
