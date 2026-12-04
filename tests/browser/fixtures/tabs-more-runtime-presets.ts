import type { TabsMoreProps } from '@woodger/antd';

export const tabsMoreShadowHostId = 'runtime-more-shadow';

export interface TabsMoreRuntimeCase {
  name: string;
  more?: Omit<TabsMoreProps, 'overlay' | 'popupRender' | 'onVisibleChange' | 'onOverlayClick'>;
  raw?: boolean;
  wrap?: boolean;
  motionOff?: boolean;
  controlled?: boolean;
  callbackOnly?: boolean;
  undefinedVisible?: boolean;
  undefinedEnterDelay?: boolean;
  overrideDuration?: boolean;
  reportRequests?: boolean;
  externalNestedPortal?: boolean;
  rejectClose?: boolean;
  shadowPortal?: boolean;
  scenario?: 'focus-click' | 'click-hover' | 'hover-click' | 'keyboard'
    | 'context' | 'context-toggle' | 'touch' | 'undefined-keyboard' | 'selection'
    | 'raw-keyboard' | 'focus-blur';
}

const instantHover = { trigger: 'hover', mouseEnterDelay: 0, mouseLeaveDelay: 0 } as const;
const portaledHover = { ...instantHover, trigger: ['click', 'hover'], hideAction: ['hover'] } as const;

export interface TabsMorePointerProfile extends TabsMoreRuntimeCase {
  action: 'hover' | 'outside' | 'select' | 'portaled-hover';
}

export const tabsMorePointerProfiles = [
  { name: 'pointer-zero', action: 'hover', more: instantHover, controlled: true },
  {
    name: 'pointer-undefined-enter',
    action: 'hover',
    more: { trigger: 'hover', mouseLeaveDelay: 0 },
    undefinedEnterDelay: true,
    controlled: true
  },
  { name: 'pointer-owner-rejection', action: 'hover', more: instantHover, callbackOnly: true },
  { name: 'pointer-click-away', action: 'outside', controlled: true },
  {
    name: 'pointer-nested-portal', action: 'select', controlled: true,
    raw: true, externalNestedPortal: true
  },
  {
    name: 'hover-nested-portal-zero', action: 'portaled-hover', controlled: true,
    raw: true, externalNestedPortal: true, more: portaledHover
  },
  {
    name: 'hover-nested-portal-delay', action: 'portaled-hover', controlled: true,
    raw: true, externalNestedPortal: true, more: { ...portaledHover, mouseLeaveDelay: 0.1 }
  },
  {
    name: 'hover-nested-portal-reject', action: 'portaled-hover', controlled: true,
    raw: true, externalNestedPortal: true, rejectClose: true, more: portaledHover
  },
  {
    name: 'hover-nested-shared-shadow', action: 'portaled-hover', controlled: true,
    raw: true, externalNestedPortal: true, rejectClose: true, shadowPortal: true, more: portaledHover
  }
] as const satisfies readonly TabsMorePointerProfile[];
