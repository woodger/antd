import { selectPopupMotionActions, type SelectPopupMotionAction } from '../select-popup-motion-driver.ts';

export interface PickerPopupMotionCase {
  name: string;
  family: 'date' | 'range' | 'time' | 'time-range';
  css: 'source' | 'animation' | 'transition' | 'none';
  placement?: 'topRight';
  rootPrefix?: string;
  prefixCls?: string;
  transitionName?: string;
  ownUndefined?: boolean;
  motion?: boolean;
  initialOpen?: boolean;
  repeat?: boolean;
  reopen?: boolean;
  draft?: boolean;
  portal?: boolean;
  escape?: boolean;
}

export const pickerPopupMotionCases: readonly PickerPopupMotionCase[] = [
  { name: 'date-default', family: 'date', css: 'source', reopen: true, escape: true },
  { name: 'range-top', family: 'range', css: 'source', placement: 'topRight' },
  {
    name: 'time-custom-reverse', family: 'time', css: 'animation',
    transitionName: 'audit-custom', repeat: true, draft: true, portal: true
  },
  {
    name: 'time-range-transition', family: 'time-range', css: 'transition',
    transitionName: 'audit-transition', placement: 'topRight'
  },
  {
    name: 'date-root-prefix', family: 'date', css: 'source',
    rootPrefix: 'orbit', prefixCls: 'leaf-calendar'
  },
  { name: 'range-own-undefined', family: 'range', css: 'none', ownUndefined: true },
  {
    name: 'date-motion-disabled', family: 'date', css: 'none',
    initialOpen: true, motion: false, transitionName: 'audit-custom'
  },
  { name: 'time-empty-transition', family: 'time', css: 'none', transitionName: '' }
];

const retainedPicker = { css: 'none', motion: false, transitionName: '', draft: true } as const;

export const pickerPopupRetentionCases: readonly PickerPopupMotionCase[] = [
  { ...retainedPicker, name: 'retained-date', family: 'date' },
  { ...retainedPicker, name: 'retained-range', family: 'range', portal: true },
  { ...retainedPicker, name: 'retained-time', family: 'time', portal: true },
  { ...retainedPicker, name: 'retained-time-range', family: 'time-range' }
];

/** Preserves the distinction between an omitted name and an explicit undefined. */
export function pickerMotionProps(sample: PickerPopupMotionCase, name = sample.transitionName) {
  return name !== undefined || sample.ownUndefined ? { transitionName: name } : {};
}

/** Focuses a controlled picker after its owner opens the panel. */
export function pickerMotionActions(sample: PickerPopupMotionCase): SelectPopupMotionAction[] {
  const actions = selectPopupMotionActions({ ...sample, draft: Boolean(sample.draft) });
  if (!sample.initialOpen) {
    const focus = actions.shift();
    if (focus) actions.splice(1, 0, focus);
  }
  const focusIndex = actions.findIndex(action => action.type === 'focus');
  actions.splice(focusIndex + 1, 0, { type: 'caret', start: 1, end: 4 });
  if (sample.escape) {
    const close = actions.findIndex(action => action.type === 'close');
    actions[close] = { type: 'escape' };
  }

  return sample.css === 'none' ? actions.filter(action => action.type !== 'end') : actions;
}

export const pickerMotionDate = '2024-06-15 13:21:35';
export const pickerMotionEndDate = '2024-06-19 15:24:40';
