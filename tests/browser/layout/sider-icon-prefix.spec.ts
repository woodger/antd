import registry from '../../porting-registry';
import reference from '../../reference/ant-design-sider-icon-prefix.json' with { type: 'json' };
import { observeSiderIcons, setSiderIconNamespace, siderIconProfiles } from './sider-icon-prefix-driver';
import { expect, test } from '../test';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of siderIconProfiles) {
  test(`matches React Sider icons in ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: siderIconProfiles, repeat: 2
    });
    await page.goto(`/?fixture=sider-icon-prefix&profile=${profile.id}`);

    expect(await observeSiderIcons(page, profile)).toEqual(reference.samples[profile.id]);

    const zero = page.locator('#sider-icon-zero').getByRole('button');
    await expect(zero).toBeFocused();
    await setSiderIconNamespace(page, 'anticon');
    await expect(zero).toBeFocused();
    await expect(zero.locator('.anticon-bars')).toBeVisible();

    await zero.press('Enter');

    await expect(zero).toHaveAttribute('aria-expanded', 'false');
    await expect(zero).toBeFocused();
    await expect(page.locator('#sider-icon-zero')).toHaveCSS('width', '0px');
  });
}

test('renders the configured Sider namespace with prebuilt CSS', async ({ page }) => {
  await page.goto('/?fixture=sider-icon-prefix&zero-runtime');
  await expect(page.locator('style[data-ant-svelte-theme="icon-prefix:glyph"]')).toHaveCount(0);

  expect(await observeSiderIcons(page, siderIconProfiles[0])).toEqual(reference.samples.canonical);
});
