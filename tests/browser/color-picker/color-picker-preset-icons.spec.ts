import registry from '../../porting-registry';
import reference from '../../reference/ant-design-color-picker-preset-icons.json' with { type: 'json' };
import { colorPresetIconProfiles, observeColorPresetIcons } from './color-picker-preset-icons-driver';
import { expect, test } from '../test';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of colorPresetIconProfiles) {
  test(`matches React ColorPicker preset icons in ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: colorPresetIconProfiles, repeat: 2
    });
    await page.goto(`/?fixture=color-picker-preset-icons&profile=${profile.id}`);

    expect(await observeColorPresetIcons(page, profile)).toEqual(reference.samples[profile.id]);
  });
}

test('renders preset glyphs with prebuilt CSS and reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?fixture=color-picker-preset-icons&zero-runtime&motion-enabled');
  await expect(page.locator('style[data-ant-svelte-theme="icon-prefix:glyph"]')).toHaveCount(0);

  expect(await observeColorPresetIcons(page, colorPresetIconProfiles[0]))
    .toEqual(reference.samples.canonical);

  const arrow = page.locator('[data-ant-color-preset-arrow]').first();
  await expect(arrow).toHaveCSS('transition-duration', '0s');
  await expect(arrow.locator('svg')).toHaveCSS('transition-duration', '0s');
});
