import registry from '../../porting-registry';
import reference from '../../reference/ant-design-badge-spin-prefix.json' with { type: 'json' };
import {
  badgeSpinProfiles, observeBadgeSpin, setBadgeSpinNamespace
} from './badge-spin-prefix-driver';
import { expect, test } from '../test';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of badgeSpinProfiles) {
  test(`matches React Badge spinning indicators in ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: badgeSpinProfiles, repeat: 2
    });
    await page.goto(`/?fixture=badge-spin-prefix&profile=${profile.id}`);

    const { freshDestination, ...live } = reference.samples[profile.id];
    expect(live.after.find(item => item.id === 'previous')?.kind).toBe('badge');
    expect(freshDestination.find(item => item.id === 'previous')?.kind).toBe('none');

    const actual = await observeBadgeSpin(page);
    // The inactive default class checks Badge keyframe ownership. Prebuilt icon CSS handles generic spin.
    const { before, after, ...interaction } = actual;
    expect(before.find(item => item.id === 'default')?.kind).not.toBe('badge');
    expect(after.find(item => item.id === 'default')?.kind).not.toBe('badge');
    expect(before.filter(item => item.id !== 'default'))
      .toEqual(live.before.filter(item => item.id !== 'default'));
    expect(after.filter(item => item.id !== 'default'))
      .toEqual(freshDestination.filter(item => item.id !== 'default'));
    expect(interaction).toEqual({
      sameIndicator: live.sameIndicator, focused: live.focused, activations: live.activations
    });

    const styles = page.locator('style[data-ant-svelte-theme^="badge-icons:"]');
    await expect(styles.first()).toHaveJSProperty('nonce', 'badge-spin-nonce');
    await expect(page.locator('style[data-ant-svelte-theme^="badge-icons:"][data-ant-svelte-theme$=":glyph"]'))
      .toHaveCount(0);

    await setBadgeSpinNamespace(page, 'anticon');

    const fixed = page.locator('[data-badge-spin-case="default"] [data-badge-spin-custom]');
    await expect(fixed).toHaveCSS('animation-name', 'antBadgeLoadingCircle');
    await expect(page.getByRole('button', { name: 'Count anchor' })).toBeFocused();
    await expect(styles).toHaveCount(0);
  });
}

test('uses the packaged Badge spinner with zeroRuntime', async ({ page }) => {
  await page.goto('/?fixture=badge-spin-prefix&zero-runtime');
  const indicator = page.locator('[data-badge-spin-case="numeric"] > sup');
  await expect(indicator).toHaveCSS('animation-name', 'antBadgeLoadingCircle');

  await setBadgeSpinNamespace(page, 'glyph');

  const fixed = page.locator('[data-badge-spin-case="default"] [data-badge-spin-custom]');
  await expect(fixed).toHaveCSS('animation-name', 'loadingCircle');
  await expect(indicator).toHaveCSS('animation-name', 'none');
  await expect(page.locator('style[data-ant-svelte-theme^="badge-icons:"]')).toHaveCount(0);
});
