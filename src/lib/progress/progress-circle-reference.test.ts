import { describe, expect, it } from 'vitest';
import reference from '../../../tests/browser/fixtures/ant-design-progress-circle-reference.json';
import { distinctCases } from '../../../tests/reference/distinct-cases';
import { progressCircleLayout, progressGapPosition } from './progress-circle.engine';
import { getProgressCircleGeometry, resolveProgressCircleSize } from './progress.engine';
import type { ProgressProps } from './progress.types';

describe('Ant Design 6.6.8 UMD circular Progress conformance', () => {
  it('pins source rendering to the official archive in standards mode', () => {
    expect(reference.reference).toMatchObject({
      documentMode: 'CSS1Compat', version: '6.6.8',
      revision: '984592267de88fbf9cdaecc96a56629e721c709d',
      archiveSha256: '8eb361740b62dc79762f21d036dea685d5e7c1d714315ea3247b9aa5d2269dfa'
    });
  });

  // Theme, status and label variants can share the same SVG geometry.
  const circles = reference.cases.filter(item => !item.semantic);
  const cases = circles.map(sample => {
    const props = sample.props as Extract<ProgressProps, { type: 'circle' | 'dashboard' }>;
    const { type, size, strokeWidth, gapPlacement, strokeColor } = props;
    const layout = {
      percent: props.percent ?? 0,
      success: props.success,
      color: Array.isArray(strokeColor) ? strokeColor[0] : strokeColor,
      railColor: props.railColor,
      cap: props.strokeLinecap ?? 'round',
      steps: props.steps,
      gap: props.gapDegree ?? (type === 'dashboard' ? 75 : 0)
    };
    const expected = sample.snapshot.paths.map(path => ({
      radius: Number(path.radius),
      dashOffset: Number.parseFloat(path.style['stroke-dashoffset'])
    }));

    return {
      id: sample.name,
      type,
      size,
      strokeWidth,
      gapPlacement,
      rtl: Boolean(sample.rtl),
      layout,
      expected
    };
  });

  for (const sample of distinctCases(cases)) {
    it(`reproduces captured circular geometry for ${sample.id}`, () => {
      const diameter = resolveProgressCircleSize(sample.size);
      const native = getProgressCircleGeometry(sample.layout.percent, diameter, sample.strokeWidth);
      const direction = sample.rtl ? 'rtl' : 'ltr';
      const result = progressCircleLayout({
        ...sample.layout,
        strokeWidth: native.strokeWidth,
        position: progressGapPosition(sample.type, direction, sample.gapPlacement)
      });
      const paths = result.rail ? [result.rail, ...result.paths] : result.paths;

      expect(paths).toHaveLength(sample.expected.length);
      for (const [index, path] of paths.entries()) {
        const expected = sample.expected[index];
        expect(result.radius).toBe(expected.radius);
        // CSSOM rounds the original numbers. Browser conformance tests compare its strings exactly.
        expect(path.dashOffset).toBeCloseTo(expected.dashOffset, 3);
      }
    });
  }

  it.each([-1, 1.5, Number.POSITIVE_INFINITY, 2 ** 32])(
    'rejects invalid circular step count %s like the source array constructor',
    steps => {
      expect(() => progressCircleLayout({ percent: 40, strokeWidth: 6,
        cap: 'round', gap: 0, steps })).toThrow(RangeError);
    }
  );
});
