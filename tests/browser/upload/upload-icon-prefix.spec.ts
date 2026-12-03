import registry from '../../porting-registry';
import reference from '../../reference/ant-design-upload-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeUploadIcons, renameUploadIcons, uploadIconProfiles } from './upload-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of uploadIconProfiles) {
  test(`Upload retains the ${profile.id} glyph styles through an active request`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: uploadIconProfiles
    });
    await page.goto(`/?fixture=upload-icon-prefix&profile=${profile.id}`);

    const actual = await observeUploadIcons(page, profile.upload);

    expect(actual).toEqual(reference.result);
  });
}

test('Dragger scopes authored icons independently in siblings with the same local prefix', async ({ page }) => {
  await page.goto('/?fixture=upload-icon-prefix&profile=local&sibling');
  await renameUploadIcons(page, 'glyph.ant-fade');
  const draggerIcons = page.locator('[data-upload-icon-dragger][class~="glyph.ant-fade"]');
  const active = page.locator('[data-upload-icon-active]');
  const other = page.locator('[data-upload-icon-other]');

  await expect(draggerIcons).toHaveCount(2);
  await expect(draggerIcons.first()).toHaveCSS('font-size', '48px');
  await expect(draggerIcons.last()).toHaveCSS('color', 'rgba(0, 0, 0, 0.25)');
  await expect(active).toHaveCSS('font-size', '48px');
  await expect(other).toHaveClass('glyph.ant-fade');
  await expect(other).toHaveCSS('font-size', '14px');
});

test('Upload uses one slow loading animation under reduced motion with prebuilt styles', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?fixture=upload-icon-prefix&zero-runtime');
  const spinner = page.locator('#upload-icons-text .ant-upload-list-item-uploading [class~="glyph-spin"]');

  await expect(spinner).toHaveCSS('animation-duration', '2s');
  await expect(spinner.locator('svg')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('style[data-ant-svelte-theme="upload-prefix:ant-upload:glyph"]')).toHaveCount(0);
});
