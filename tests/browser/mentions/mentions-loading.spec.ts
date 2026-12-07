import registry from '../../porting-registry';
import reference from '../../reference/ant-design-mentions-loading.json' with { type: 'json' };
import { observeMentionsLoading, mentionsLoadingProfiles } from './mentions-loading-driver';
import { expect, test } from '../test';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of mentionsLoadingProfiles) {
  test(`matches React Mentions clear and loading controls in ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: mentionsLoadingProfiles, repeat: 2
    });
    await page.goto(`/?fixture=mentions-loading&profile=${profile.id}`);

    const { parity, native } = await observeMentionsLoading(page, profile);

    expect(parity).toEqual(reference.samples[profile.id].parity);
    expect(native).toEqual({
      clearFill: 'rgba(0, 0, 0, 0.25)', busy: 'true', disabled: 'true', decorative: 'true'
    });
  });
}

test('renders the stock Mentions glyph and small Spin with prebuilt CSS', async ({ page }) => {
  await page.goto('/?fixture=mentions-loading&zero-runtime');
  await expect(page.locator('style[data-ant-svelte-theme="icon-prefix:glyph"]')).toHaveCount(0);

  const { parity } = await observeMentionsLoading(page, mentionsLoadingProfiles[0]);

  expect(parity).toEqual(reference.samples.canonical.parity);
});
