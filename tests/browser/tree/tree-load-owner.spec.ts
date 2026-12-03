import reference from '../../reference/ant-design-tree-load-owner-observation.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeTreeLoadOwner, treeLoadCases, treeLoadWidgets } from './tree-load-owner-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const widget of treeLoadWidgets) {
  for (const scenario of treeLoadCases) {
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
}
