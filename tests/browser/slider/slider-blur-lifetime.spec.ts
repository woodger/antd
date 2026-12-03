import source from '../../reference/ant-design-slider-blur-lifetime.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeSliderBlurLifetime, sliderBlurProfiles } from './slider-blur-lifetime-driver';

for (const profile of sliderBlurProfiles) {
  const sample = source.cases.find(entry => entry.id === profile.id);
  if (!sample) {
    throw new Error(`Missing Slider blur reference for ${profile.id}`);
  }

  test(`Slider preserves close requests through ${profile.id}`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await page.addScriptTag({ type: 'module', url: '/slider-blur-lifetime.client.ts' });

    const measured = await observeSliderBlurLifetime(page, profile);

    if (profile.id === 'single-programmatic') {
      // Without a related target, Svelte confirms ownership after native onBlur has run.
      const { settled } = sample.observation;
      expect(measured).toEqual({ settled: {
        ...settled, events: [['blur', 0, false], ['request', 1, false]]
      } });
    }
    else {
      expect(measured).toEqual(sample.observation);
    }
  });
}
