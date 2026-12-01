import { selectPopupMotionActions, type SelectPopupMotionAction } from '../select-popup-motion-driver.ts';

interface SelectPopupMotionCase {
  name: string;
  family: 'select' | 'auto-complete';
  css: 'source' | 'animation' | 'transition' | 'none';
  transitionName?: string;
  animation?: string;
  prefix?: string;
  localPrefix?: string;
  motion?: boolean;
  placement?: 'topRight';
  initialOpen?: boolean;
  draft?: boolean;
  portal?: boolean;
  repeat?: boolean;
  reopen?: boolean;
  edit?: boolean;
  empty?: boolean;
}

export const selectMotionCases: readonly SelectPopupMotionCase[] = [
  { name: 'select-default', family: 'select', css: 'source', reopen: true },
  {
    name: 'auto-complete-default', family: 'auto-complete', css: 'source',
    edit: true, reopen: true
  },
  {
    name: 'select-prefixed-default', family: 'select', css: 'source',
    prefix: 'orbit', localPrefix: 'leaf-choice'
  },
  {
    name: 'select-custom-animation', family: 'select', css: 'animation',
    transitionName: 'audit-custom', portal: true, draft: true, repeat: true, edit: true
  },
  {
    name: 'auto-complete-animation-priority', family: 'auto-complete', css: 'animation',
    prefix: 'orbit', localPrefix: 'leaf-choice', animation: 'audit-spin', transitionName: 'audit-custom'
  },
  {
    name: 'select-top-transition', family: 'select', css: 'transition',
    placement: 'topRight', transitionName: 'audit-transition'
  },
  {
    name: 'select-motion-disabled', family: 'select', css: 'none',
    motion: false, transitionName: 'audit-custom', initialOpen: true
  },
  { name: 'auto-complete-empty-name', family: 'auto-complete', css: 'none', transitionName: '' },
  { name: 'auto-complete-no-options', family: 'auto-complete', css: 'none', empty: true }
];

export const selectMotionOptions = [
  { value: 'alpha', label: 'Alpha' }, { value: 'beta', label: 'Beta' }
];

/** Keeps the popup under public control and edits a live query during appear. */
export function selectMotionActions(sample: SelectPopupMotionCase): SelectPopupMotionAction[] {
  if (sample.empty) {
    return [{ type: 'focus' }, { type: 'open' }, { type: 'frames', count: 6 }, { type: 'close' }];
  }

  const actions = selectPopupMotionActions({ ...sample, draft: Boolean(sample.draft) });
  if (sample.edit) {
    const appearance = actions.findIndex(action => action.type === 'seek');
    actions.splice(appearance + 1, 0, { type: 'query', value: 'Al', start: 0, end: 1 });
    const firstClose = actions.findIndex(action => action.type === 'close');
    actions[firstClose] = { type: 'escape' };
  }

  return sample.css === 'none' ? actions.filter(action => action.type !== 'end') : actions;
}
