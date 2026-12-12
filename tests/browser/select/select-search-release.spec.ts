import { expect, test } from '../test';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-select-search-release-reference.json'
  with { type: 'json' };
import {
  actOnSearchRelease, readSearchRelease, searchReleaseProfiles, type SearchReleaseProfile
} from './select-search-release-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

for (const [profile, { steps }] of Object.entries(searchReleaseProfiles)) {
  test(`Select matches query and popup ownership in ${profile}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    const frames = reference.cases[profile as SearchReleaseProfile];
    expect(frames.map(frame => frame.step)).toEqual(steps);

    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/select-search-release.client.ts' });

    for (const [index, step] of steps.entries()) {
      await test.step(step, async () => {
        await actOnSearchRelease(page, step);
        const { step: _step, ...frame } = frames[index];
        await expect.poll(() => readSearchRelease(page)).toEqual(frame);
      });
    }
  });
}
