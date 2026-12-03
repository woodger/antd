import reference from '../../reference/ant-design-overlay-delay-owner-observation.json' with { type: 'json' };
import { expect, test } from '../test';
import { delayOwnerProfiles, observeDelayOwner } from './overlay-delay-owner-driver';

const { locale, timeZone: timezoneId, viewport } = reference.reference;
test.use({ locale, timezoneId, viewport });

for (const sample of reference.samples) {
  test(`${sample.widget} evaluates the latest open owner after ${sample.profile}`, async ({ page }) => {
    const profile = delayOwnerProfiles.find(value => value.id === sample.profile);
    if (!profile) throw new Error('Missing overlay delay profile');
    await page.goto(`/?fixture=overlay-delay-owner&widget=${sample.widget}&profile=${profile.id}`);

    const steps = await observeDelayOwner(page, profile);

    expect(steps).toEqual(sample.steps);
  });
}
