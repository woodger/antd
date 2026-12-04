import type { TabsMoreProps } from '@woodger/antd';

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
  scenario?: 'focus-click' | 'click-hover' | 'hover-click' | 'keyboard'
    | 'context' | 'context-toggle' | 'touch' | 'undefined-keyboard' | 'selection'
    | 'raw-keyboard' | 'focus-blur';
}

const instantHover = { trigger: 'hover', mouseEnterDelay: 0, mouseLeaveDelay: 0 } as const;

export interface TabsMorePointerProfile extends TabsMoreRuntimeCase {
  action: 'hover' | 'outside' | 'select';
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
  }
] as const satisfies readonly TabsMorePointerProfile[];
