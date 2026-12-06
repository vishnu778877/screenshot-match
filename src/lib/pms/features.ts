// Change a phase flag to expose its navigation items. All routes remain registered.
export const features = { phase0: true, phase1: false };
export type Phase = keyof typeof features;
export const isFeatureEnabled = (phase: Phase) => features[phase];
