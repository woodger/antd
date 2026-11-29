export interface CascaderMotionCase {
  name: string;
  css: 'source' | 'animation' | 'transition' | 'none';
  transitionName?: string;
  animation?: string;
  prefix?: string;
  localPrefix?: string;
  motion?: boolean;
  placement?: 'topRight';
  initialOpen?: boolean;
  portal?: boolean;
  repeat?: boolean;
}

export const cascaderMotionCases: readonly CascaderMotionCase[] = [
  { name: 'default', css: 'source' },
  {
    name: 'custom', css: 'animation', transitionName: 'audit-cascader',
    portal: true, repeat: true
  },
  {
    name: 'animation-priority', css: 'animation', prefix: 'orbit', localPrefix: 'leaf-choice',
    animation: 'audit-spin', transitionName: 'audit-cascader'
  },
  {
    name: 'top-placement', css: 'source', prefix: 'orbit', localPrefix: 'leaf-choice',
    placement: 'topRight'
  },
  { name: 'empty-name', css: 'none', transitionName: '' },
  { name: 'disabled', css: 'none', transitionName: 'audit-cascader', motion: false },
  { name: 'initial-open', css: 'animation', transitionName: 'audit-cascader', initialOpen: true },
  { name: 'transition', css: 'transition', transitionName: 'audit-cascader-transition' }
];

export const cascaderMotionOptions = [
  { label: 'North', value: 'north', children: [{ label: 'River', value: 'river' }] },
  { label: 'South', value: 'south', children: [{ label: 'Lake', value: 'lake' }] }
];

export const cascaderMotionCss = `
@keyframes cascaderAuditIn {
  from {
    transform: scaleY(.75);
    opacity: .4;
  }
  to {
    transform: scaleY(1);
    opacity: 1;
  }
}
@keyframes cascaderAuditOut {
  from {
    transform: scaleY(1);
    opacity: 1;
  }
  to {
    transform: scaleY(.75);
    opacity: .4;
  }
}
.motion-audit-popup:is(.audit-cascader,.audit-cascader-renamed,.leaf-choice-dropdown-audit-spin) {
  animation-duration: 1000ms;
  animation-fill-mode: both;
  animation-timing-function: linear;
  transform-origin: 0 0;
}
.motion-audit-popup:is(.audit-cascader-appear-active,.audit-cascader-enter-active,.audit-cascader-renamed-enter-active,.leaf-choice-dropdown-audit-spin-appear-active) {
  animation-name: cascaderAuditIn;
}
.motion-audit-popup:is(.audit-cascader-leave-active,.audit-cascader-renamed-leave-active,.leaf-choice-dropdown-audit-spin-leave-active) {
  animation-name: cascaderAuditOut;
}
.audit-cascader-transition {
  transform-origin: 0 0;
}
.audit-cascader-transition-appear,.audit-cascader-transition-enter {
  transform: scaleY(.75);
}
.audit-cascader-transition-appear-prepare,.audit-cascader-transition-enter-prepare {
  transform: scaleY(1);
}
.audit-cascader-transition-appear-active,.audit-cascader-transition-enter-active {
  transform: scaleY(1);
  transition: transform 1000ms linear;
}
.audit-cascader-transition-leave {
  transform: scaleY(1);
}
.audit-cascader-transition-leave-active {
  transform: scaleY(.75);
  transition: transform 1000ms linear;
}
`;
