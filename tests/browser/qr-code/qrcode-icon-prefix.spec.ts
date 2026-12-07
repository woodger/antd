import registry from '../../porting-registry';
import reference from '../../reference/ant-design-qrcode-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeQRCodeIcons, qrcodeIconProfiles, qrcodeIconTypes } from './qrcode-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const type of qrcodeIconTypes) {
  for (const profile of qrcodeIconProfiles) {
    test(`QRCode ${type} uses the ${profile.id} refresh glyph through a prefix change`, async ({ page }) => {
      expect(reference.reference).toMatchObject({
        version: registry.upstream.version, revision: registry.upstream.revision,
        profiles: qrcodeIconProfiles, types: qrcodeIconTypes
      });
      await page.goto(`/?fixture=qrcode-icon-prefix&profile=${profile.id}&type=${type}`);

      const actual = await observeQRCodeIcons(page, profile, type);

      expect(actual).toEqual(reference.result);
    });
  }
}

test('QRCode renders the custom refresh glyph with prebuilt styles', async ({ page }) => {
  await page.goto('/?fixture=qrcode-icon-prefix&zero-runtime');
  const refresh = page.getByRole('button', { name: 'Refresh', exact: true });
  const icon = refresh.locator('.glyph-reload');

  await expect(icon).toHaveAttribute('aria-hidden', 'true');
  await expect(icon).toHaveCSS('display', 'flex');
  await expect(icon.locator('svg')).toHaveCSS('width', '18px');
  await expect(page.locator('style[data-ant-svelte-theme="icon-prefix:glyph"]')).toHaveCount(0);
});
