import registry from '../../porting-registry';
import reference from '../../reference/ant-design-tour-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeTourIcons, tourIconProfiles } from './tour-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of tourIconProfiles) {
  test(`Tour matches ${profile.id} close glyphs through a live portal update`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: tourIconProfiles
    });
    await page.goto(`/?fixture=tour-icon-prefix&profile=${profile.id}`);

    const actual = await observeTourIcons(page, profile);

    expect(actual).toEqual(reference.result);
  });
}

test('Tour keeps the custom close glyph aligned with prebuilt styles', async ({ page }) => {
  await page.goto('/?fixture=tour-icon-prefix&zero-runtime');
  const close = page.getByRole('button', { name: 'Close', exact: true });
  const glyph = close.locator('.glyph-close.ant-tour-close-icon');

  await expect(glyph).toHaveAttribute('aria-hidden', 'true');
  await expect(close).toHaveCSS('display', 'flex');
  await expect(glyph).toHaveCSS('display', 'flex');
  await expect(glyph.locator('svg')).toHaveCSS('width', '18px');
  await expect(page.locator('style[data-ant-svelte-theme="icon-prefix:glyph"]')).toHaveCount(0);
});
