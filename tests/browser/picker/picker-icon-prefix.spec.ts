import registry from '../../porting-registry';
import reference from '../../reference/ant-design-picker-icon-prefix.json' with { type: 'json' };
import { observePickerIcons, pickerIconProfiles } from './picker-icon-prefix-driver';
import { expect, test } from '../test';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of pickerIconProfiles) {
  test(`matches React picker icons in ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: pickerIconProfiles
    });
    await page.goto(`/?fixture=picker-icon-prefix&profile=${profile.id}`);

    expect(await observePickerIcons(page, profile)).toEqual(reference.samples[profile.id]);
  });
}

test('renders the configured picker icon namespace with prebuilt CSS', async ({ page }) => {
  await page.goto('/?fixture=picker-icon-prefix&zero-runtime');
  await expect(page.locator('style[data-ant-svelte-theme="icon-prefix:glyph"]')).toHaveCount(0);

  expect(await observePickerIcons(page, pickerIconProfiles[0])).toEqual(reference.samples.canonical);
});
