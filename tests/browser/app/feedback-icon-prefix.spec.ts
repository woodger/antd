import registry from '../../porting-registry';
import reference from '../../reference/ant-design-feedback-icon-prefix.json' with { type: 'json' };
import { feedbackIconProfiles, observeFeedbackIcons } from '../feedback-icon-prefix-driver';
import { expect, test } from '../test';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId, reducedMotion: 'no-preference' });

for (const profile of feedbackIconProfiles) {
  test(`matches React feedback icons in the ${profile.id} App`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: feedbackIconProfiles
    });
    await page.goto(`/?fixture=feedback-icon-prefix&profile=${profile.id}`);

    expect(await observeFeedbackIcons(page, profile)).toEqual(reference.result);
  });
}

test('keeps feedback icons and one loading animation with the prebuilt styles', async ({ page }) => {
  await page.goto('/?fixture=feedback-icon-prefix&zero-runtime');
  await expect(page.locator('style[data-ant-svelte-theme="icon-prefix:glyph"]')).toHaveCount(0);

  expect(await observeFeedbackIcons(page, feedbackIconProfiles[0])).toEqual(reference.result);
});
