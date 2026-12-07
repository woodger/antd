import registry from '../../porting-registry';
import reference from '../../reference/ant-design-transfer-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeTransferIcons, transferIconProfiles } from './transfer-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of transferIconProfiles) {
  test(`Transfer icons follow the ${profile.id} scope and retain selection and search`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: transferIconProfiles
    });

    await page.goto(`/?fixture=transfer-icon-prefix&profile=${profile.id}`);
    await expect(page.locator('#transfer-icon-prefix-fixture')).toBeVisible();

    expect(await observeTransferIcons(page, profile)).toEqual(reference.directions[profile.direction].observation);
  });
}

test('Transfer styles built-in and authored glyphs in an icon namespace with punctuation', async ({ page }) => {
  await page.goto('/?fixture=transfer-icon-prefix&profile=local');
  await page.getByRole('textbox', { name: 'Transfer icon prefix', exact: true }).fill('glyph.alt');
  const search = page.locator('#transfer-icons-main [class~="glyph.alt-search"]').first();
  const action = page.locator('#transfer-icons-authored [data-own-icon="action"]');

  await expect(search).toHaveCSS('color', 'rgb(101, 109, 120)');
  await expect(action).toHaveCSS('font-size', '14px');
  await expect(action).toHaveClass(/\bown-action\b/);
});
