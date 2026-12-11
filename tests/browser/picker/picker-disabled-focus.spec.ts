import reference from '../../reference/ant-design-picker-disabled-focus-reference.json' with { type: 'json' };
import { expect, test } from '../test';
import { observePickerDisabledFocus, pickerDisabledFocusProfiles } from './picker-disabled-focus-driver';

const { locale, timeZone, viewport, time } = reference.reference;
const now = new Date(time);
test.use({ locale, timezoneId: timeZone, viewport, reducedMotion: 'reduce' });

for (const profile of pickerDisabledFocusProfiles) {
  test('disabling a focused picker settles the original editor for ' + profile.id, async ({ page }) => {
    await page.clock.setFixedTime(now);
    const query = new URLSearchParams({ scenario: 'disabled-focus', profile: profile.id });
    await page.goto('/picker-selector.html?' + query);

    const frames = await observePickerDisabledFocus(page, profile);
    const source = reference.cases[profile.id];
    if (profile.id === 'date-restored-textarea') {
      // React retains its invalid flag after restoring valid text. Svelte derives it from the editor.
      expect(frames).toEqual({
        ...source,
        disabled: { ...source.disabled, invalid: [false] },
        enabled: { ...source.enabled, invalid: [false] }
      });
    }
    else {
      expect(frames).toEqual(source);
    }
  });
}
