import { create } from "zustand";
import type { Role } from "@/mocks/fixtures";
import type { Preferences } from './admin-model';
interface WorkspaceState {
  propertyId: string;
  role: Role;
  signedOut: boolean;
  dark: boolean;
  largeTouch: boolean;
  sidebarCollapsed: boolean;
  copilotOpen: boolean;
  density: 'comfortable' | 'compact';
  language: 'en' | 'fr' | 'de';
  reducedMotion: boolean;
  largerText: boolean;
  defaultProperty: string;
  landingPage: Preferences['landingPage'];
  applyPreferences: (preferences: Preferences) => void;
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
  density: 'comfortable', language: 'en', reducedMotion: false, largerText: false,
  defaultProperty: 'halden', landingPage: '/today',
  applyPreferences: p => set({dark:p.theme==='dark',largeTouch:p.largeTouch,density:p.density,language:p.language,reducedMotion:p.reducedMotion,largerText:p.largerText,defaultProperty:p.defaultProperty,landingPage:p.landingPage,copilotOpen:p.copilotOpen}),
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
