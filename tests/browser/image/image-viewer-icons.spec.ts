import registry from '../../porting-registry';
import reference from '../../reference/ant-design-image-viewer-icons.json' with { type: 'json' };
import { imageViewerIconProfiles, observeImageViewerIcons } from './image-viewer-icons-driver';
import { expect, test } from '../test';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of imageViewerIconProfiles) {
  test(`matches React preview icons in ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: imageViewerIconProfiles, repeat: 2
    });
    await page.goto(`/?fixture=image-viewer-icons&profile=${profile.id}`);

    expect(await observeImageViewerIcons(page, profile)).toEqual(reference.samples[profile.id]);
  });
}

test('renders Image preview icons in the configured namespace with prebuilt CSS', async ({ page }) => {
  await page.goto('/?fixture=image-viewer-icons&zero-runtime');
  await expect(page.locator('style[data-ant-svelte-theme="icon-prefix:glyph"]')).toHaveCount(0);

  expect(await observeImageViewerIcons(page, imageViewerIconProfiles[0]))
    .toEqual(reference.samples.canonical);
});
