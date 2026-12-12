import { describe, expect, it } from 'vitest';
import { getTooltipColor } from './tooltip-color.engine';
import reference from '../../../tests/browser/fixtures/ant-design-overlay-color-reference.json';
import { distinctCases } from '../../../tests/reference/distinct-cases';

describe('Tooltip color classes and contrast from Ant Design 6.6.8', () => {
  const tooltips = reference.cases.filter(sample => sample.component === 'tooltip');
  const cases = tooltips.map(sample => {
    const updates = 'frames' in sample ? sample.frames ?? [] : [];
    const frames = sample.snapshots.map((snapshot, step) => {
      const expected = snapshot?.[0];
      if (!expected) {
        throw new Error(`Missing tooltip color for ${sample.name}/${step}`);
      }

      const values = Object.assign({}, sample, ...updates.slice(0, step));
      return {
        color: values.local?.color,
        colorClass: expected.colorClass,
        foregroundVariable: expected.foregroundVariable
      };
    });

    return { id: sample.name, frames };
  });

  for (const { id, frames } of distinctCases(cases)) {
    it(`preserves the captured source color classification and luminance for ${id}`, () => {
      for (const frame of frames) {
        const color = getTooltipColor(frame.color, 'ant-tooltip');
        const foreground = color.overlayStyle.find(([name]) => name === '--ant-tooltip-overlay-color');

        expect(color.className ?? null).toBe(frame.colorClass);
        expect(foreground?.[1] ?? '').toBe(frame.foregroundVariable);
      }
    });
  }
});
