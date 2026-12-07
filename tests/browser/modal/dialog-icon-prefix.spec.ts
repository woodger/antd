import registry from '../../porting-registry';
import reference from '../../reference/ant-design-dialog-icon-prefix.json' with { type: 'json' };
import { dialogIconCases, dialogIconProfiles, observeDialogIcons } from '../dialog-icon-prefix-driver';
import { expect, test } from '../test';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of dialogIconProfiles) {
  for (const kind of dialogIconCases) {
    test(`matches React dialog icons for ${profile.id}/${kind}`, async ({ page }) => {
      expect(reference.reference).toMatchObject({
        version: registry.upstream.version, revision: registry.upstream.revision,
        profiles: dialogIconProfiles
      });
      await page.goto(`/?fixture=dialog-icon-prefix&profile=${profile.id}`);

      const actual = await observeDialogIcons(page, profile, kind);

      expect(actual).toEqual(reference.result[kind]);
    });
  }
}

for (const kind of ['drawer', 'modal', 'confirm'] as const) {
  test(`keeps ${kind} icons styled with the prebuilt styles`, async ({ page }) => {
    await page.goto('/?fixture=dialog-icon-prefix&zero-runtime');
    await expect(page.locator('style[data-ant-svelte-theme="icon-prefix:glyph"]')).toHaveCount(0);

    const actual = await observeDialogIcons(page, dialogIconProfiles[0], kind);

    expect(actual).toEqual(reference.result[kind]);
  });
}
