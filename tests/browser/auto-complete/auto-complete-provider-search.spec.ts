import { test, expect } from '../test';
import source from '../../reference/ant-design-auto-complete-provider-search-reference.json' with {
  type: 'json'
};
import {
  performProviderSearchStep, providerSearchProfiles, readProviderSearch
} from './auto-complete-provider-search-driver';

test.use({ viewport: source.reference.viewport });

for (const profile of Object.keys(providerSearchProfiles) as (keyof typeof providerSearchProfiles)[]) {
  test(`AutoComplete inherits Select search settings for ${profile}`, async ({ page }) => {
    await page.goto(`/?fixture=auto-complete-provider-search&profile=${profile}`);
    const editor = page.locator('#provider-search-editor');
    const original = await editor.elementHandle();

    for (const [index, step] of providerSearchProfiles[profile].entries()) {
      await test.step(step, async () => {
        const { step: sourceStep, queries, ...expected } = source.cases[profile][index];
        expect(sourceStep).toBe(step);
        const sorterQueries = queries.filter(query => query !== '' || step === 'empty-query');

        await performProviderSearchStep(page, step);

        await expect.poll(async () => {
          const { queries, ...snapshot } = await readProviderSearch(page);
          return { ...snapshot, sortedWith: sorterQueries.filter(query => queries.includes(query)) };
        }).toEqual({ ...expected, sortedWith: sorterQueries });
        expect(await editor.evaluate((node, previous) => node === previous, original)).toBe(true);
      });
    }
  });
}
