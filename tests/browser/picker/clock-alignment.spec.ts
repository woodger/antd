import reference from '../../reference/ant-design-clock-alignment-observation.json' with { type: 'json' };
import { expect, test } from '../test';
import { clockAlignmentProfiles, observeClockAlignment } from './clock-alignment-driver';

const { clock, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport: clock.view, locale, timezoneId });

for (const profile of clockAlignmentProfiles) {
  test(`Aligning ${profile.name} leaves selection to the user`, async ({ page }) => {
    const source = reference.runs[0].find(sample => sample.profile.name === profile.name);
    if (!source) throw new Error('Missing the clock alignment observation');
    const now = new Date(clock.now);
    await page.clock.install({ time: now });
    await page.clock.setFixedTime(now);
    await page.goto(`/clock-alignment.html?profile=${encodeURIComponent(profile.name)}`);

    const actual = await observeClockAlignment(page, profile);

    // The source control enables changeOnScroll after alignment and before manual movement.
    expect(actual).toEqual(source.control);
  });
}
