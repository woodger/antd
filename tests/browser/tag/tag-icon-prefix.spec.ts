import registry from '../../porting-registry';
import reference from '../../reference/ant-design-tag-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeTagIcons, tagIconProfiles } from './tag-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of tagIconProfiles) {
  test(`Tag matches the source icon metrics with a ${profile.id} component prefix`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: tagIconProfiles
    });
    await page.goto(`/?fixture=tag-icon-prefix&profile=${profile.id}`);
    const close = page.getByRole('button', { name: 'Remove preview' });
    const tagIcon = page.locator('#tag-icon-wrapped .ant-tag-icon');
    const checkableIcon = page.locator('#tag-icon-checkable .ant-tag-icon');

    await expect(close).toHaveAttribute('type', 'button');
    await expect(close).toHaveAccessibleDescription('Preview');
    const button = await close.boundingBox();
    expect(button).toBeTruthy();
    expect(button?.width).toBeGreaterThanOrEqual(20);
    expect(button?.height).toBeGreaterThanOrEqual(20);
    await expect(tagIcon).toHaveClass(/\bglyph\b/);
    await expect(checkableIcon).toHaveClass(/\bglyph\b/);
    await expect(tagIcon).toHaveAttribute('inert', '');
    await expect(checkableIcon).toHaveAttribute('aria-hidden', 'true');

    expect(await observeTagIcons(page, profile.component)).toEqual(reference.result);
    await expect(tagIcon).toHaveClass(/\banticon\b/);
    await expect(checkableIcon).not.toHaveClass(/\bglyph\b/);
  });
}

test('Tag styles retained icons with prebuilt CSS and no custom icon stylesheet', async ({ page }) => {
  await page.goto('/?fixture=tag-icon-prefix&zero-runtime');

  await expect(page.locator('style[data-ant-svelte-theme="icon-prefix:glyph"]')).toHaveCount(0);
  expect(await observeTagIcons(page, 'ant-tag')).toEqual(reference.result);
});
