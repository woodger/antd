import reference from '../../reference/ant-design-tree-load-owner-observation.json' with { type: 'json' };
import { expect, test } from '../test';
import {
  observeFilteredTreeLoad,
  observeTreeLoadOwner,
  treeLoadCases
} from './tree-load-owner-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const { widget, scenario } of treeLoadCases) {
  test(`${widget} matches the source async load lifecycle for ${scenario}`, async ({ page }) => {
    const sample = reference.samples.find(entry => entry.widget === widget && entry.scenario === scenario);
    if (!sample) throw new Error('Missing the source tree load observation');
    // TreeSelect declares only the keys argument. The raw trace preserves rc-tree's extra info.
    const expected = sample.steps.map(({ step, events }) => ({
      step,
      events: events.map(event => widget === 'tree-select' && event[0] === 'finish'
        ? event.slice(0, 3)
        : event)
    }));
    await page.goto(`/tree-load-owner.html?widget=${widget}`);

    const steps = await observeTreeLoadOwner(page, scenario);

    expect(steps).toEqual(expected);
    await expect(page.locator('[role="treeitem"][aria-busy="true"]')).toHaveCount(0);
  });
}

test('TreeSelect reuses the pending request after restoring a filtered branch', async ({ page }) => {
  await page.goto('/tree-load-owner.html?widget=tree-select');

  const [first, restored, finished] = await observeFilteredTreeLoad(page, true);

  expect(restored.events).toEqual(first.events);
  expect(finished.events).toEqual([...first.events, ['finish', 0, ['known-0', 0]]]);
  await expect(page.locator('[role="treeitem"][aria-busy="true"]')).toHaveCount(0);
});
