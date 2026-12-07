import registry from '../../porting-registry';
import reference from '../../reference/ant-design-avatar-icon-prefix.json' with { type: 'json' };
import {
  avatarIconProfiles, observeAvatarIcons, setAvatarIconNamespace
} from './avatar-icon-prefix-driver';
import { expect, test } from '../test';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of avatarIconProfiles) {
  test(`matches React Avatar icon margins in ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: avatarIconProfiles, repeat: 2
    });
    await page.goto(`/?fixture=avatar-icon-prefix&profile=${profile.id}`);

    const { freshDestination, ...live } = reference.samples[profile.id];
    expect(live.after.find(icon => icon.id === 'previous')?.margin).toEqual(Array(4).fill('0px'));
    expect(freshDestination.find(icon => icon.id === 'previous')?.margin)
      .toEqual(['3px', '7px', '11px', '13px']);
    expect(await observeAvatarIcons(page)).toEqual({ ...live, after: freshDestination });

    const icon = page.getByRole('img', { name: 'Avatar medium' });
    const wrapper = icon.locator('.ant-avatar-icon-content');
    await expect(wrapper).toHaveAttribute('aria-hidden', 'true');
    await expect(wrapper).toHaveJSProperty('inert', true);
    const styles = page.locator('style[data-ant-svelte-theme="avatar-icons:moved"]');
    await expect(styles.first()).toHaveJSProperty('nonce', 'avatar-icon-nonce');
    await expect(page.locator('style[data-ant-svelte-theme="avatar-icons:glyph"]')).toHaveCount(0);

    await setAvatarIconNamespace(page, 'anticon');

    await expect(icon.locator('[data-avatar-glyph="medium"]')).toHaveCSS('margin', '0px');
    await expect(page.getByRole('button', { name: 'Use source' })).toBeFocused();
    await expect(styles).toHaveCount(0);
  });
}

test('resets the default Avatar icon margin with zeroRuntime', async ({ page }) => {
  await page.goto('/?fixture=avatar-icon-prefix&zero-runtime');
  const icon = page.locator('[data-avatar-glyph="medium"]');
  await expect(icon).toHaveCSS('margin', '0px');
  await expect(page.locator('[data-avatar-glyph="bare-source"]'))
    .toHaveCSS('margin', '3px 7px 11px 13px');

  await setAvatarIconNamespace(page, 'glyph');

  await expect(icon).toHaveCSS('margin', '3px 7px 11px 13px');
  await expect(page.locator('[data-avatar-glyph="default"]'))
    .toHaveCSS('margin', '3px 7px 11px 13px');
  await expect(page.locator('style[data-ant-svelte-theme^="avatar-icons:"]')).toHaveCount(0);
  await expect(page.locator('style[data-ant-svelte-theme="icon-prefix:glyph"]')).toHaveCount(0);
});
