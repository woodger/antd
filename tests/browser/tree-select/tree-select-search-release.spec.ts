import registry from '../../porting-registry';
import reference from '../../reference/ant-design-tree-select-search-release-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  actOnSearchRelease, readSearchRelease, searchReleaseCases, type SearchReleaseProfile
} from './tree-select-search-release-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

for (const [profile, { steps }] of Object.entries(searchReleaseCases)) {
  test(`TreeSelect restores the keyboard target on query release in ${profile}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    const frames = reference.cases[profile as SearchReleaseProfile];
    expect(frames.map(frame => frame.step)).toEqual(steps);

    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/tree-select-search-release.client.ts' });

    for (const [index, step] of steps.entries()) {
      await test.step(step, async () => {
        await actOnSearchRelease(page, step);
        const { step: _step, ...frame } = frames[index];
        await expect.poll(() => readSearchRelease(page)).toEqual(frame);
      });
    }
  });
}
