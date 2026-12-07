import registry from '../../porting-registry';
import reference from '../../reference/ant-design-navigation-icon-prefix.json' with { type: 'json' };
import { navigationIconProfiles, observeNavigationIcons } from '../navigation-icon-prefix-driver';
import { expect, test } from '../test';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of navigationIconProfiles) {
  test(`matches React Collapse and Steps icons in ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: navigationIconProfiles
    });
    await page.goto(`/?fixture=navigation-icon-prefix&profile=${profile.id}`);

    expect(await observeNavigationIcons(page, profile)).toEqual(reference.samples[profile.id]);
  });
}

test('renders Collapse and Steps icons with the prebuilt styles', async ({ page }) => {
  await page.goto('/?fixture=navigation-icon-prefix&zero-runtime');
  await expect(page.locator('style[data-ant-svelte-theme="icon-prefix:glyph"]')).toHaveCount(0);

  expect(await observeNavigationIcons(page, navigationIconProfiles[0])).toEqual(
    reference.samples.canonical
  );
});
