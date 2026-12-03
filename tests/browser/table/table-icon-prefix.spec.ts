import registry from '../../porting-registry';
import reference from '../../reference/ant-design-table-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeTableIcons, tableIconProfiles } from './table-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of tableIconProfiles) {
  test(`Table glyphs follow their namespace with ${profile.id} component prefixes`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: tableIconProfiles
    });

    await page.goto(`/?fixture=table-icon-prefix&profile=${profile.id}`);
    await expect(page.locator('#table-icon-prefix-fixture')).toBeVisible();

    expect(await observeTableIcons(page, profile)).toEqual(reference.observation);
  });
}
