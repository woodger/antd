import observation from '../../reference/ant-design-overlay-open-release.json' with { type: 'json' };
import { expect, test } from '../test';
import {
  observeOverlayRelease, overlayReleaseOwners, overlayReleaseProfiles,
  type OverlayReleaseOwner, type OverlayReleaseProfile
} from './overlay-open-release-driver';

/** Keeps eager standalone content and reports completion only for actual visibility changes. */
function expectedRelease(owner: OverlayReleaseOwner, profile: OverlayReleaseProfile) {
  const cases = observation.cases[owner];
  if (profile === 'default-open') {
    return cases[profile];
  }

  const first = cases[profile].initial;
  expect(first.draft).toBeNull();
  const initial = owner === 'table' ? first : { ...first, draft: 'Initial popup draft' };
  if (profile === 'rejected-open') {
    const source = cases[profile];
    expect(source.released.events).toEqual([['complete', false]]);
    return { ...source, initial, released: { ...source.released, events: [] } };
  }

  const source = cases[profile];
  const released = source['released-before-delay'];
  expect(released.events).toEqual([['complete', false]]);
  return { ...source, initial, 'released-before-delay': { ...released, events: [] } };
}

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const owner of overlayReleaseOwners) {
  for (const profile of overlayReleaseProfiles) {
    test(`${owner} matches the reference after releasing open for ${profile}`, async ({ page }) => {
      const params = new URLSearchParams({ owner, profile });
      await page.goto(`/select-components-hydration.html?${params}`);
      await page.addScriptTag({ type: 'module', url: '/overlay-open-release.client.ts' });

      const actual = await observeOverlayRelease(page, owner, profile);

      expect(actual).toEqual(expectedRelease(owner, profile));
    });
  }
}
