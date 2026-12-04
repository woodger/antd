// Shared profiles for an interactive overlay with a separate child portal.
export const overlayOwnedPopupShadowHostId = 'owned-overlay-shadow';

export interface OverlayOwnedPopupCase {
  id: string;
  kind: 'popover' | 'popconfirm' | 'tooltip';
  action: 'hover' | 'click';
  enterDelay?: number;
  leaveDelay: number;
  showAction?: readonly ('hover' | 'click')[];
  hideAction?: readonly ('hover' | 'click')[];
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

const touchHover = {
  action: 'hover', enterDelay: 0.1, leaveDelay: 0,
  showAction: ['hover'], hideAction: ['hover'], rejectClose: true
} as const;

export const overlayOwnedPopupTouchCases = [
  { ...touchHover, id: 'touch-tooltip', kind: 'tooltip' },
  { ...touchHover, id: 'touch-popover', kind: 'popover' },
  { ...touchHover, id: 'touch-popconfirm', kind: 'popconfirm' },
  { ...touchHover, id: 'touch-shared-tooltip', kind: 'tooltip', shared: true },
  { ...touchHover, id: 'touch-shared-popover', kind: 'popover', shared: true },
  { ...touchHover, id: 'touch-shared-popconfirm', kind: 'popconfirm', shared: true },
  { ...touchHover, id: 'touch-popover-shadow', kind: 'popover', sharedShadow: true },
  { ...touchHover, id: 'touch-popover-accepts', kind: 'popover', leaveDelay: 0.1, rejectClose: false },
  { ...touchHover, id: 'touch-popconfirm-no-hide', kind: 'popconfirm', hideAction: [] },
  { id: 'touch-native-tooltip', kind: 'tooltip', action: 'hover', enterDelay: 0.1, leaveDelay: 0 },
  { id: 'touch-native-popover', kind: 'popover', action: 'hover', enterDelay: 0.1, leaveDelay: 0 },
  { id: 'touch-native-popconfirm', kind: 'popconfirm', action: 'hover', enterDelay: 0.1, leaveDelay: 0 },
  { ...touchHover, id: 'touch-popover-zero', kind: 'popover', enterDelay: 0, rejectClose: false }
] as const satisfies readonly OverlayOwnedPopupCase[];
