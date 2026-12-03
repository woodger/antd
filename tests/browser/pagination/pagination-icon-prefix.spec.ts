import registry from '../../porting-registry';
import reference from '../../reference/ant-design-pagination-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import { observePaginationIcons, paginationIconProfiles } from './pagination-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of paginationIconProfiles) {
  test(`Paging glyphs follow the ${profile.id} option and preserve the draft`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: paginationIconProfiles
    });

    await page.goto(`/?fixture=pagination-icon-prefix&profile=${profile.id}`);
    await expect(page.locator('#pagination-icon-prefix-fixture')).toBeVisible();

    expect(await observePaginationIcons(page, profile)).toEqual(reference.directions[profile.direction]);
  });
}

test('Prebuilt styles keep the ellipsis size in an icon namespace with punctuation', async ({ page }) => {
  await page.goto('/?fixture=pagination-icon-prefix&prebuilt');
  const prefix = page.getByRole('textbox', { name: 'Pagination icon prefix', exact: true });
  await prefix.fill('glyph.alt');
  const ellipsis = page.locator('#pager-primary [class~="glyph.alt-ellipsis"] svg').first();

  await expect(ellipsis).toHaveCSS('width', '24px');
  await expect(ellipsis).toHaveCSS('height', '24px');
  await expect(page.locator('head style[data-ant-svelte-theme^="icon-prefix:"]')).toHaveCount(0);
});

test('The Transfer page jump reveals its arrow and responds to keyboard focus', async ({ page }) => {
  await page.goto('/?fixture=pagination-icon-prefix&profile=provider-rtl');
  const list = page.locator('#pager-transfer ul.suite-pagination').first();
  const jump = list.getByRole('button', { name: 'Next pages', exact: true });

  await jump.focus();
  await expect(jump.locator('.glyph-double-left')).toHaveCSS('opacity', '1');
  await expect(jump.locator('.suite-pagination-item-ellipsis')).toHaveCSS('opacity', '0');
  await jump.press('Enter');

  await expect(list.locator('.suite-pagination-item-active')).toHaveText('4');
  await expect(page.locator('#pager-transfer').getByText('Record 4', { exact: true })).toBeVisible();
});
