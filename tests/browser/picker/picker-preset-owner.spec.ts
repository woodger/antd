import { expect, test } from '../test';
import observation from '../../reference/ant-design-picker-preset-owner-reference.json'
  with { type: 'json' };
import { chooseOwnerPreset, readPresetOwner } from './picker-preset-owner-driver';

const { viewport, locale, timeZone: timezoneId, time } = observation.reference;
test.use({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
const fixedTime = new Date(time);

for (const { profile, ...expected } of observation.samples) {
  test('Picker presets complete the initiating submission for ' + profile.join(' / '), async ({ page }) => {
    await page.clock.setFixedTime(fixedTime);
    const query = new URLSearchParams({
      fixture: 'picker-preset-owner',
      profile: profile.join(':')
    });
    await page.goto('/?' + query);
    const editor = page.locator('#preset-owner-host input').first();
    const initial = await editor.elementHandle();

    await chooseOwnerPreset(page);

    await expect.poll(() => readPresetOwner(page)).toEqual(expected);
    if (expected.mounted) {
      expect(await editor.evaluate((node, earlier) => node === earlier, initial)).toBe(true);
    }
    await initial?.dispose();
  });
}
