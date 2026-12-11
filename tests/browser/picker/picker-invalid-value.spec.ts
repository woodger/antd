import { expect, test } from '../test';
import observation from '../../reference/ant-design-picker-invalid-value-reference.json'
  with { type: 'json' };
import { observeInvalidPickerValue, pickerInvalidValueProfiles } from './picker-invalid-value-driver';

const { viewport, locale, timeZone: timezoneId, time } = observation.reference;
test.use({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
const fixedTime = new Date(time);

for (const profile of pickerInvalidValueProfiles) {
  test(`Picker handles invalid adapter values for ${profile.id}`, async ({ page }) => {
    const captured = observation.cases.find(item => item.id === profile.id);
    if (!captured) throw new Error(`Missing React capture for ${profile.id}`);

    await page.clock.setFixedTime(fixedTime);
    const query = new URLSearchParams({ fixture: 'picker-invalid-value', profile: profile.id });
    await page.goto('/?' + query);

    const actual = await observeInvalidPickerValue(page, profile);
    // React renders an invalid draft as a calendar full of invalid dates without an explicit view.
    // The native view keeps valid cells and the draft, so only these two render counters differ.
    const expected = profile.unpinned
      ? captured.frames.map(frame => ({ ...frame, invalidCells: 0, invalidConstraints: 0 }))
      : captured.frames;

    expect(actual).toEqual(expected);
  });
}
