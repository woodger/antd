import { test, expect } from '../test';
import { observeScrollbarVisibility } from './select-scrollbar-visibility-driver';
import type { ScrollbarMode } from './select-scrollbar-visibility-driver';
import reference from '../../reference/ant-design-select-scrollbar-visibility-reference.json' with { type: 'json' };

for (const sample of reference.cases) {
  test(`${sample.family} updates scrollbar visibility from ${sample.initial} without remounting`, async ({ page }) => {
    const initial = sample.initial as ScrollbarMode;
    await page.clock.install();
    await page.goto(`/?fixture=select-scrollbar-visibility&family=${sample.family}&initial=${initial}`);

    // rc-virtual-list 1.5.1 keeps its first forced setting and can run a previous optional timer.
    const liveVisibility: Record<string, boolean> = {
      'force-opposite': initial !== 'show',
      'forced-idle': initial !== 'show',
      'scroll-hidden': false,
      optional: true,
      'optional-idle': false,
      'pin-idle': true,
      default: true
    };
    const expected = sample.frames.map(frame => {
      const visible = liveVisibility[frame.step];
      return visible === undefined ? frame : { ...frame, visible, classVisible: visible };
    });

    const frames = await observeScrollbarVisibility(page, initial);

    expect(frames).toEqual(expected);
  });
}
