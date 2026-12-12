import { describe, expect, it } from 'vitest';
import { getTooltipPlacementConfig, getTooltipPosition } from './tooltip.engine';
import type { PopupFlipCache } from '../popup/popup-position.engine';
import type { AdjustOverflow, TooltipArrow, TooltipPlacement } from './tooltip.types';
import reference from '../../../tests/browser/fixtures/ant-design-overlay-options-reference.json';
import { distinctCases } from '../../../tests/reference/distinct-cases';

interface Values {
  placement: TooltipPlacement;
  arrow?: TooltipArrow;
  adjust?: boolean | AdjustOverflow;
}

describe('Tooltip arrow and overflow against official UMD', () => {
  it('pins the local options oracle to the studied source archive', () => {
    expect(reference.reference).toMatchObject({
      version: '6.6.8',
      revision: '984592267de88fbf9cdaecc96a56629e721c709d',
      archiveSha256: '8eb361740b62dc79762f21d036dea685d5e7c1d714315ea3247b9aa5d2269dfa',
      source: 'package/dist/antd.min.js'
    });
  });

  // A reset between frames clears the flip cache, so compare entire placement histories.
  const geometry = reference.cases.filter(sample => sample.geometry);
  const cases = geometry.map(sample => {
    const frames = sample.snapshots.map((snapshot, index) => {
      if (!snapshot) {
        return null;
      }

      const updates = sample.frames?.slice(0, index) ?? [];
      const values = Object.assign({}, sample, ...updates) as Values;
      const { anchor, popup, placement, arrowX, arrowY } = snapshot;
      return {
        anchor,
        popup,
        placement: values.placement,
        adjust: values.adjust ?? true,
        arrow: values.arrow ?? true,
        expected: { placement, arrowX, arrowY }
      };
    });

    return { id: sample.name, tokens: sample.tokens, gap: sample.gap, frames };
  });

  for (const sample of distinctCases(cases)) {
    it(`preserves source coordinates and flip history for ${sample.id}`, () => {
      let flips: PopupFlipCache | undefined;

      for (const frame of sample.frames) {
        if (!frame) {
          flips = undefined;
          continue;
        }

        const previous = flips && Object.freeze({ ...flips });
        const result = getTooltipPosition(
          frame.anchor,
          frame.popup,
          reference.viewport,
          frame.placement,
          frame.adjust,
          undefined,
          sample.gap,
          {
            flips: previous,
            source: getTooltipPlacementConfig(frame.arrow, sample.tokens)
          }
        );

        expect(result.placement).toBe(frame.expected.placement);
        expect(result.left).toBeCloseTo(frame.popup.x, 2);
        expect(result.top).toBeCloseTo(frame.popup.y, 2);
        expect(result.arrowX).toBeCloseTo(frame.expected.arrowX, 2);
        expect(result.arrowY).toBeCloseTo(frame.expected.arrowY, 2);
        flips = result.flips;
      }
    });
  }
});
