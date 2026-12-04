// Compares the Dropdown boundary with a Select list mounted in a separate portal.
export const dropdownShadowHostId = 'runtime-dropdown-shadow';

export interface DropdownOwnedPopupCase {
  id: string;
  action: 'hover' | 'click';
  leaveDelay: number;
  ownerOpens?: boolean;
  rejectClose?: boolean;
  sharedShadow?: boolean;
}

export const dropdownOwnedPopupCases = [
  { id: 'hover-delay', action: 'hover', leaveDelay: 0.1 },
  { id: 'hover-zero', action: 'hover', leaveDelay: 0, ownerOpens: true },
  { id: 'hover-rejection', action: 'hover', leaveDelay: 0, ownerOpens: true, rejectClose: true },
  {
    id: 'hover-shared-shadow', action: 'hover', leaveDelay: 0,
    ownerOpens: true, rejectClose: true, sharedShadow: true
  },
  { id: 'select-click', action: 'click', leaveDelay: 0.1 }
] as const satisfies readonly DropdownOwnedPopupCase[];
