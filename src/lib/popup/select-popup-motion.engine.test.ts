import { expect, it } from 'vitest';
import { selectPopupMotionName } from './select-popup-motion.engine';

it('resolves the global default independently of the local Select prefix', () => {
  expect(selectPopupMotionName(undefined, undefined, 'local-choice', 'demo')).toBe('demo-slide-up');
  expect(selectPopupMotionName('', undefined, 'local-choice', 'demo')).toBe('demo-slide-up');
});

it('preserves explicit empty names and arbitrary consumer transition names', () => {
  expect(selectPopupMotionName(undefined, '', 'local-choice', 'demo')).toBe('');
  expect(selectPopupMotionName('', '', 'local-choice', 'demo')).toBe('');
  expect(selectPopupMotionName(undefined, 'custom-phase', 'local-choice', 'demo')).toBe('custom-phase');
});

it('gives every truthy animation string precedence using the local dropdown prefix', () => {
  expect(selectPopupMotionName('spin', 'custom-phase', 'local-choice', 'demo'))
    .toBe('local-choice-dropdown-spin');
  expect(selectPopupMotionName(' ', '', 'local-choice', 'demo')).toBe('local-choice-dropdown- ');
});
