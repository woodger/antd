import reference from '../../reference/ant-design-slider-tooltip-outside-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import { expect, test } from '../test';
import {
  observeSliderTooltipOutside, pauseSliderTooltipOutsideClock, sliderTooltipOutsideProfiles
} from './slider-tooltip-outside-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, hasTouch: true });

/** Applies the existing Svelte outside-press contract to the shared panel. */
function expectedFrames(id: typeof sliderTooltipOutsideProfiles[number]['id']) {
  const frames = reference.cases[id];
  if (id !== 'shared-other-range') {
    return frames;
  }

  const requests = [[], [false], [false], [false, false], [false, false, false],
    [false, false, false, false]];
  expect(frames.map(frame => frame.requests)).toEqual([[], [], [], [], [], []]);

  return frames.map((frame, index) => ({ ...frame, requests: requests[index] }));
}

for (const profile of sliderTooltipOutsideProfiles) {
  test('Slider tooltip press requests for ' + profile.id, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      repeat: 2
    });
    await page.goto('/select-components-hydration.html?profile=' + profile.id);
    await pauseSliderTooltipOutsideClock(page);
    await page.addScriptTag({ type: 'module', url: '/slider-tooltip-outside.client.ts' });

    expect(await observeSliderTooltipOutside(page, profile)).toEqual(expectedFrames(profile.id));
  });
}
