import reference from '../../reference/ant-design-slider-focus-release-observation.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeSliderFocusRelease, sliderFocusReleaseCases } from './slider-focus-release-driver';

const { locale, timeZone: timezoneId, viewport } = reference.reference;
test.use({ locale, timezoneId, viewport });

for (const sample of sliderFocusReleaseCases) {
  test(`Slider matches source tooltip focus release for ${sample.id}`, async ({ page }) => {
    const source = reference.cases.find(entry => entry.sample === sample.id);
    if (!source) throw new Error('Missing slider focus release source');
    await page.goto(`/?fixture=slider-focus-release&sample=${sample.id}`);

    const steps = await observeSliderFocusRelease(page, sample);

    expect(steps).toEqual(source.steps);
  });
}
