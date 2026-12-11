import { expect, test } from '../test';
import reference from '../fixtures/ant-design-slider-tooltip-styles-reference.json' with { type: 'json' };
import { observeSliderTooltipStyles, sliderTooltipStyleProfiles } from './slider-tooltip-styles-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const profile of sliderTooltipStyleProfiles) {
  test(`Slider delegates tooltip slot styles for ${profile}`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/slider-tooltip-styles.client.ts' });

    const frames = await observeSliderTooltipStyles(page, profile);
    expect(frames).toEqual(reference.cases[profile]);

    const focused = page.getByRole('slider').and(page.locator(':focus'));
    const described = await focused.evaluate(control => {
      const ids = control.getAttribute('aria-describedby')?.split(/\s+/) ?? [];
      return ids.some(id => document.getElementById(id)?.matches('[role="tooltip"]:popover-open'));
    });
    expect(described).toBe(true);
  });
}
