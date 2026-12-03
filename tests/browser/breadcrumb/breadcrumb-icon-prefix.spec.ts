import registry from '../../porting-registry';
import reference from '../../reference/ant-design-breadcrumb-icon-prefix.json' with { type: 'json' };
import {
  breadcrumbIconProfiles, measureBreadcrumbIcons, observeBreadcrumbIcons, setBreadcrumbIconNamespace
} from './breadcrumb-icon-prefix-driver';
import { expect, test } from '../test';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of breadcrumbIconProfiles) {
  test(`matches React Breadcrumb icons in ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: breadcrumbIconProfiles, repeat: 2
    });
    await page.goto(`/?fixture=breadcrumb-icon-prefix&profile=${profile.id}`);

    expect(await observeBreadcrumbIcons(page, profile)).toEqual(reference.samples[profile.id]);

    const trigger = page.getByRole('button', { name: 'Menu', exact: true });
    await expect(trigger.locator('.moved-down')).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('style[data-ant-svelte-theme^="breadcrumb-icons:"]')).toHaveCount(1);
    await expect(page.locator('style[data-ant-svelte-theme^="breadcrumb-icons:"]'))
      .toHaveJSProperty('nonce', 'breadcrumb-icon-nonce');

    await setBreadcrumbIconNamespace(page, 'anticon');

    await expect(trigger.locator('.anticon-down')).toBeVisible();
    await expect(page.locator('[data-breadcrumb-icon-label="legacy"]'))
      .toHaveCSS('margin-inline-start', '4px');
    await expect(page.locator('style[data-ant-svelte-theme^="breadcrumb-icons:"]')).toHaveCount(0);
  });
}

test('keeps the stock arrow usable with prebuilt CSS', async ({ page }) => {
  await page.goto('/?fixture=breadcrumb-icon-prefix&zero-runtime');
  const trail = page.locator('#breadcrumb-icon-trail');
  const trigger = trail.getByRole('button', { name: 'Menu', exact: true });
  const authorLabel = trail.locator('[data-breadcrumb-icon-label="menu"]');
  await expect(authorLabel).toHaveCSS('margin-inline-start', '4px');
  await expect(trigger.locator('.anticon-down')).toBeVisible();

  await setBreadcrumbIconNamespace(page, 'glyph');

  const { arrow } = await measureBreadcrumbIcons(trail, 'glyph');
  expect(arrow).toEqual(reference.samples.canonical.before.arrow);
  await expect(trail.locator('[data-breadcrumb-icon-label="legacy"]'))
    .toHaveCSS('margin-inline-start', '0px');
  await expect(trail.locator('[data-breadcrumb-icon-label="bare"]'))
    .toHaveCSS('margin-inline-start', '4px');
  await expect(page.locator('style[data-ant-svelte-theme^="breadcrumb-icons:"]')).toHaveCount(0);
  await expect(page.locator('style[data-ant-svelte-theme="icon-prefix:glyph"]')).toHaveCount(0);
});
