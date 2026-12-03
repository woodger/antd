import registry from '../../porting-registry';
import reference from '../../reference/ant-design-switch-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeSwitchIcons, switchIconProfiles } from './switch-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId, reducedMotion: 'no-preference' });

for (const profile of switchIconProfiles) {
  test(`Switch matches ${profile.id} spinner placement through a prefix update`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: switchIconProfiles
    });
    await page.goto(`/?fixture=switch-icon-prefix&profile=${profile.id}`);

    const actual = await observeSwitchIcons(page, profile);

    expect(actual).toEqual(reference.result);
  });
}

test('Switch retains one slower spinner with prebuilt styles and reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?fixture=switch-icon-prefix&zero-runtime');
  const medium = page.getByRole('switch', { name: 'Medium switch', exact: true });
  const small = page.getByRole('switch', { name: 'Small switch', exact: true });
  const loader = medium.locator('.glyph-loading');
  const checkedLoader = small.locator('.glyph-loading');

  await expect(medium).toBeDisabled();
  await expect(medium).toHaveAttribute('aria-busy', 'true');
  await expect(loader).toHaveCSS('top', '2px');
  await expect(checkedLoader).toHaveCSS('top', '0.75px');
  await expect(checkedLoader).toHaveCSS('color', 'rgb(22, 119, 255)');
  await expect(loader).toHaveCSS('animation-name', 'loadingCircle');
  await expect(loader).toHaveCSS('animation-duration', '2s');
  await expect(loader.locator('svg')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('style[data-ant-svelte-theme="switch-prefix:ant-switch:glyph"]'))
    .toHaveCount(0);
});
