export interface ColorPickerMotionCase {
  name: string;
  destroy?: boolean;
  initiallyOpen?: boolean;
  interrupt?: boolean;
  motion?: boolean;
  duration?: string;
  rootPrefix?: string;
  localPrefix?: string;
  portal?: boolean;
  placement?: 'bottomLeft' | 'topRight';
}

export const colorPickerMotionCases: readonly ColorPickerMotionCase[] = [
  { name: 'retained' },
  { name: 'destroy', destroy: true },
  {
    name: 'interrupt', interrupt: true, destroy: true, portal: true,
    rootPrefix: 'orbit', localPrefix: 'leaf-palette', duration: '0.32s', placement: 'topRight'
  },
  { name: 'initially-open', initiallyOpen: true },
  { name: 'motion-disabled', destroy: true, motion: false }
];

export const colorPickerMotionViewport = { width: 1120, height: 900 };
