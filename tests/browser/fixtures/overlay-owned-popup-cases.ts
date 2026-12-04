// Shared profiles for an interactive overlay with a separate child portal.
export const overlayOwnedPopupShadowHostId = 'owned-overlay-shadow';

export interface OverlayOwnedPopupCase {
  id: string;
  kind: 'popover' | 'popconfirm' | 'tooltip';
  action: 'hover' | 'click';
  leaveDelay: number;
  rejectClose?: boolean;
  sharedShadow?: boolean;
  shared?: boolean;
}

export const overlayOwnedPopupCases = [
  { id: 'tooltip-hover', kind: 'tooltip', action: 'hover', leaveDelay: 0.1 },
  { id: 'tooltip-click', kind: 'tooltip', action: 'click', leaveDelay: 0.1 },
  { id: 'popover-hover', kind: 'popover', action: 'hover', leaveDelay: 0.1 },
  { id: 'popover-click', kind: 'popover', action: 'click', leaveDelay: 0.1 },
  { id: 'popconfirm-hover', kind: 'popconfirm', action: 'hover', leaveDelay: 0.1 },
  { id: 'popconfirm-click', kind: 'popconfirm', action: 'click', leaveDelay: 0.1 },
  {
    id: 'popover-shadow-rejection', kind: 'popover', action: 'hover', leaveDelay: 0,
    sharedShadow: true, rejectClose: true
  },
  { id: 'shared-tooltip-hover', kind: 'tooltip', action: 'hover', leaveDelay: 0.1, shared: true },
  { id: 'shared-tooltip-click', kind: 'tooltip', action: 'click', leaveDelay: 0.1, shared: true },
  { id: 'shared-popover-hover', kind: 'popover', action: 'hover', leaveDelay: 0.1, shared: true },
  { id: 'shared-popover-click', kind: 'popover', action: 'click', leaveDelay: 0.1, shared: true },
  { id: 'shared-popconfirm-click', kind: 'popconfirm', action: 'click', leaveDelay: 0.1, shared: true }
] as const satisfies readonly OverlayOwnedPopupCase[];
