import observation from '../../reference/ant-design-typography-tooltip-lifecycle-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { lifecycleProfiles, observeTypographyTooltipLifecycle } from './typography-tooltip-lifecycle-driver';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const profile of lifecycleProfiles) {
  test(`Typography matches the ellipsis tooltip lifecycle for ${profile}`, async ({ page }) => {
    await page.goto('/typography-tooltip-lifecycle.html?' + new URLSearchParams({ profile }));
    const field = page.locator('#lifecycle-text');
    const original = await field.elementHandle();

    const actual = await observeTypographyTooltipLifecycle(page, profile);

    expect(actual).toEqual(observation.cases[profile]);
    expect(await field.evaluate((node, first) => node === first, original)).toBe(true);
  });
}
