import registry from '../../porting-registry';
import reference from '../../reference/ant-design-menu-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import { menuIconProfiles, observeMenuIcons } from './menu-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of menuIconProfiles) {
  test(`Menu icons follow the ${profile.id} namespace in roots and popups`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, profiles: menuIconProfiles
    });

    await page.goto(`/?fixture=menu-icon-prefix&profile=${profile.id}`);
    await expect(page.locator('#menu-icon-prefix-fixture')).toBeVisible();

    expect(await observeMenuIcons(page, profile)).toEqual(reference.directions[profile.direction]);
  });
}

test('Menu and Dropdown token rules match icon prefixes containing punctuation', async ({ page }) => {
  await page.goto('/?fixture=menu-icon-prefix&profile=local');
  await page.getByRole('textbox', { name: 'Menu icon prefix', exact: true }).fill('glyph.alt');
  const inline = page.locator('[data-menu-icon-mark="inline"][class~="glyph.alt"]');
  const collapsed = page.locator('[data-menu-icon-mark="collapsed"][class~="glyph.alt"]');
  const trigger = page.locator('[data-authored-down][class~="glyph.alt-down"]');

  await expect(inline).toHaveCSS('font-size', '19px');
  await expect(collapsed).toHaveCSS('font-size', '25px');
  await expect(trigger).toHaveCSS('font-size', '14px');
});

test('Dropdown sizes the trigger glyph in the shared Button namespace', async ({ page }) => {
  for (const [profile, size] of [['canonical', '14px'], ['local', '16px']]) {
    await page.goto(`/?fixture=menu-icon-prefix&profile=${profile}&canonical-button`);
    await page.getByRole('textbox', { name: 'Menu icon prefix', exact: true }).fill('anticon');
    const glyph = page.locator('.ant-btn [data-authored-down][class~="anticon-down"]');

    await expect(glyph).toHaveCSS('font-size', size);
  }
});
