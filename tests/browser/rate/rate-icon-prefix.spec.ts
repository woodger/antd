import registry from '../../porting-registry';
import reference from '../../reference/ant-design-rate-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeRateIcons, rateIconProfiles } from './rate-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of rateIconProfiles) {
  test(`Rate matches ${profile.id} glyphs through a live icon prefix change`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: rateIconProfiles
    });
    await page.goto(`/?fixture=rate-icon-prefix&profile=${profile.id}`);

    const actual = await observeRateIcons(page, profile);

    expect(actual).toEqual(reference.result);
    await expect(page.getByRole('radiogroup', { name: 'Half rating', exact: true }))
      .toHaveCount(1);
  });
}

test('Rate keeps custom glyphs aligned with prebuilt styles and no runtime reset', async ({ page }) => {
  await page.goto('/?fixture=rate-icon-prefix&zero-runtime');
  const group = page.getByRole('radiogroup', { name: 'Half rating', exact: true });
  const glyphs = group.getByRole('radio', { name: '2', exact: true }).locator('.glyph-star');

  await expect(glyphs).toHaveCount(2);
  for (const glyph of await glyphs.all()) {
    await expect(glyph).toHaveCSS('display', 'inline-flex');
    await expect(glyph).toHaveCSS('vertical-align', '-2.5px');
    await expect(glyph.locator('svg')).toHaveCSS('width', '20px');
  }
  await expect(page.locator('style[data-ant-svelte-theme="icon-prefix:glyph"]')).toHaveCount(0);
});
