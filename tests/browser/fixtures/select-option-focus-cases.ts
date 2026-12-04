// Covers physical option selection with focus owned by an external button or by the editor.
export const selectOptionFocusModes = ['single', 'multiple', 'tags'] as const;
export const selectOptionFocusTargets = ['owner', 'editor'] as const;
export const selectOptionFocusOptions = [
  { value: 'a', label: 'Alpha' }, { value: 'g', label: 'Gamma' }
] as const;

export type SelectOptionFocusMode = (typeof selectOptionFocusModes)[number];
export type SelectOptionFocusTarget = (typeof selectOptionFocusTargets)[number];
