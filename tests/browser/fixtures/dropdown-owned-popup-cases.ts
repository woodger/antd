// Compares the Dropdown boundary with a Select list mounted in a separate portal.
export const dropdownShadowHostId = 'runtime-dropdown-shadow';

export interface DropdownOwnedPopupCase {
  id: string;
  action: 'hover' | 'click';
  enterDelay?: number;
  leaveDelay: number;
  ownerOpens?: boolean;
  rejectClose?: boolean;
  sharedShadow?: boolean;
  returnFrom?: 'child' | 'panel';
}

export const dropdownOwnedPopupCases = [
  { id: 'hover-delay', action: 'hover', leaveDelay: 0.1 },
  { id: 'hover-zero', action: 'hover', leaveDelay: 0, ownerOpens: true },
  { id: 'hover-rejection', action: 'hover', leaveDelay: 0, ownerOpens: true, rejectClose: true },
  {
    id: 'hover-shared-shadow', action: 'hover', leaveDelay: 0,
    ownerOpens: true, rejectClose: true, sharedShadow: true
  },
  {
    id: 'return-from-child', action: 'hover', leaveDelay: 0,
    ownerOpens: true, returnFrom: 'child'
  },
  {
    id: 'return-from-child-with-enter-delay', action: 'hover', enterDelay: 0.22, leaveDelay: 0,
    ownerOpens: true, returnFrom: 'child'
  },
  {
    id: 'return-from-child-with-leave-delay', action: 'hover', leaveDelay: 0.1,
    ownerOpens: true, returnFrom: 'child'
  },
  {
    id: 'return-from-child-with-rejection', action: 'hover', leaveDelay: 0,
    ownerOpens: true, returnFrom: 'child', rejectClose: true
  },
  {
    id: 'return-from-child-in-shadow', action: 'hover', leaveDelay: 0,
    ownerOpens: true, returnFrom: 'child', sharedShadow: true
  },
  {
    id: 'return-from-parent-panel', action: 'hover', leaveDelay: 0,
    ownerOpens: true, returnFrom: 'panel'
  },
  { id: 'select-click', action: 'click', leaveDelay: 0.1 }
] as const satisfies readonly DropdownOwnedPopupCase[];
