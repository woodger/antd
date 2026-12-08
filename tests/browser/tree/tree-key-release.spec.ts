import reference from '../../reference/ant-design-tree-key-release-reference.json' with { type: 'json' };
import { expect, test } from '../test';
import {
  observeTreeKeyRelease,
  observeTreeLoadedKeyRelease,
  treeKeyReleaseCases
} from './tree-key-release-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const scenario of treeKeyReleaseCases) {
  test(`Tree matches the source when releasing ${scenario} keys`, async ({ page }) => {
    const sample = reference.samples.find(entry => entry.scenario === scenario);
    if (!sample) {
      throw new Error('Missing the upstream Tree key release trace');
    }
    await page.goto(`/tree-key-release.html?scenario=${scenario}`);

    const steps = scenario === 'loading'
      ? await observeTreeLoadedKeyRelease(page)
      : await observeTreeKeyRelease(page);

    expect(steps).toEqual(sample.steps);
    await expect(page.locator('[role="treeitem"][aria-busy="true"]')).toHaveCount(0);
  });
}
