import registry from '../../porting-registry';
import reference from '../../reference/ant-design-tabs-edit-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import {
  observeTabsEditIcons, renameTabsEditIcons, tabsEditIconProfiles
} from './tabs-edit-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of tabsEditIconProfiles) {
  test(`Tabs edit icons follow the ${profile.id} namespace through an open More menu`,
    async ({ page }) => {
      expect(reference.reference).toMatchObject({
        version: registry.upstream.version, revision: registry.upstream.revision,
        profiles: tabsEditIconProfiles
      });
      await page.goto(`/?fixture=tabs-edit-icon-prefix&profile=${profile.id}`);

      const source = reference.directions[profile.direction];
      const result = await observeTabsEditIcons(page, profile);

      // The native remove button owns Enter. It leaves the selection with the current tab.
      expect(result).toEqual({ ...source, selectionAfter: source.selectionBefore, selectionEvents: '[]' });
    });
}

test('Tabs styles authored edit icons with a literal prefix containing punctuation', async ({ page }) => {
  await page.goto('/?fixture=tabs-edit-icon-prefix&profile=local');
  await renameTabsEditIcons(page, 'glyph.alt');
  const label = page.locator('[data-tabs-authored-label][class~="glyph.alt"]');
  const close = page.locator('[data-tabs-authored-close][class~="glyph.alt"]');

  await expect(label).toHaveCSS('margin-right', '11px');
  await expect(close).toHaveCSS('vertical-align', 'middle');
});

test('Tabs keeps close icon alignment with prebuilt styles', async ({ page }) => {
  await page.goto('/?fixture=tabs-edit-icon-prefix&zero-runtime');
  const root = page.locator('#tabs-edit-icon-owner');
  const add = root.locator('.ant-tabs-nav-add [class~="glyph-plus"]');
  const remove = root.locator('.ant-tabs-tab-remove [class~="glyph-close"]').first();

  await expect(add).toBeVisible();
  await expect(remove).toHaveCSS('vertical-align', 'middle');
  await expect(page.locator('style[data-ant-svelte-theme^="tabs-prefix:"]')).toHaveCount(0);
});
