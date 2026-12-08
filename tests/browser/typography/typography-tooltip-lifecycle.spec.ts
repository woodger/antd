import observation from '../../reference/ant-design-typography-tooltip-lifecycle-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  lifecycleProfiles, observeTypographyTooltipLifecycle, type LifecycleProfile
} from './typography-tooltip-lifecycle-driver';

/** The native completion callback tracks actual visibility changes. */
function expectedLifecycle(profile: LifecycleProfile) {
  if (profile === 'release-rejected-request') {
    const source = observation.cases[profile];
    expect(source.released.events).toEqual([['settled', false]]);
    return { ...source, released: { ...source.released, events: [] } };
  }
  if (profile === 'release-pending-focus') {
    const source = observation.cases[profile];
    const released = source['released-before-focus-delay'];
    expect(released.events).toEqual([['settled', false]]);
    return { ...source, 'released-before-focus-delay': { ...released, events: [] } };
  }
  return observation.cases[profile];
}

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

    expect(actual).toEqual(expectedLifecycle(profile));
    expect(await field.evaluate((node, first) => node === first, original)).toBe(true);
  });
}
