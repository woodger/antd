import registry from '../../porting-registry';
import observation from '../../reference/ant-design-select-held-keys-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeSelectKeys, selectKeyProfiles } from './select-held-keys-driver';

const { viewport, locale, timezoneId } = observation.reference;
test.use({ viewport, locale, timezoneId });

const source: Record<string, unknown> = observation.samples;
for (const profile of selectKeyProfiles) {
  test(`matches held-key behavior for ${profile.id}`, async ({ page }) => {
    const { version, revision } = registry.upstream;
    expect(observation.reference).toMatchObject({ version, revision });

    const url = `/select-held-keys.html?profile=${encodeURIComponent(profile.id)}`;
    await page.goto(url);

    const frames = await observeSelectKeys(page, profile);

    expect(frames).toEqual(source[profile.id]);
  });
}
