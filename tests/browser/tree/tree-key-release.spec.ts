import reference from '../../reference/ant-design-tree-key-release-reference.json' with { type: 'json' };
import { expect, test } from '../test';
import {
  observeTreeKeyRelease,
  observeTreeLoadedKeyRelease,
  observeTreeSelectKeyRelease,
  treeKeyReleaseCases,
  treeSelectKeyReleaseCases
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

for (const sample of treeSelectKeyReleaseCases) {
  test(`TreeSelect matches the source for ${sample.id}`, async ({ page }) => {
    const recorded = reference.samples.find(entry => entry.scenario === sample.id);
    if (!recorded) {
      throw new Error('Missing the upstream TreeSelect key release trace');
    }
    await page.goto(`/tree-key-release.html?scenario=${sample.id}`);
    const input = page.getByRole('combobox');
    const initialInput = await input.elementHandle();

    const steps = sample.loading
      ? await observeTreeLoadedKeyRelease(page, 'tree-select')
      : await observeTreeSelectKeyRelease(page, sample);

    expect(steps).toEqual(recorded.steps);
    expect(await input.evaluate((element, initial) => element === initial, initialInput)).toBe(true);
    await expect(page.locator('[role="treeitem"][aria-busy="true"]')).toHaveCount(0);
    if (!sample.loading) {
      await expect(input).toBeFocused();
    }
  });
}
