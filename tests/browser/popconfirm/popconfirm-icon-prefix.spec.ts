import registry from '../../porting-registry';
import reference from '../../reference/ant-design-popconfirm-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import { observePopconfirmIcons, popconfirmIconProfiles } from './popconfirm-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of popconfirmIconProfiles) {
  test(`Popconfirm matches ${profile.id} warning icons through a pending action`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: popconfirmIconProfiles
    });
    await page.goto(`/?fixture=popconfirm-icon-prefix&profile=${profile.id}`);

    const actual = await observePopconfirmIcons(page, profile);

    expect(actual).toEqual(reference.result);
  });
}

for (const profile of ['canonical', 'local']) {
  test(`Popconfirm ${profile} authored margins follow the active icon prefix`, async ({ page }) => {
    await page.goto(`/?fixture=popconfirm-icon-prefix&profile=${profile}&isolation`);
    const popup = page.getByRole('dialog', { name: 'Confirm removal', exact: true });

    await expect(popup.locator('[data-popconfirm-mark="matching"]')).toHaveCSS('margin-inline-end', '12px');
    await expect(popup.locator('[data-popconfirm-mark="inactive"]')).toHaveCSS('margin-inline-end', '0px');
  });
}

test('Popconfirm keeps the custom warning sized with prebuilt styles', async ({ page }) => {
  await page.goto('/?fixture=popconfirm-icon-prefix&zero-runtime');
  const dialog = page.getByRole('dialog', { name: 'Confirm removal', exact: true });
  const warning = dialog.locator('.glyph-exclamation-circle');

  await expect(warning).toHaveCSS('margin-inline-end', '12px');
  await expect(warning.locator('svg')).toHaveCSS('width', '18px');
  await expect(page.locator('style[data-ant-svelte-theme="popconfirm-prefix:ant-popconfirm:glyph"]'))
    .toHaveCount(0);
});
