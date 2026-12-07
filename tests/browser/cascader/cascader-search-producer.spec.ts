import reference from '../../reference/ant-design-cascader-search-producer-reference.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeSearchProducer } from './cascader-search-producer-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });

for (const { mode, ...expected } of reference.cases) {
  test(`matches search producer content and selection in ${mode} mode`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?mode=${mode}`);
    await page.addScriptTag({ type: 'module', url: '/cascader-search-producer.client.ts' });

    expect(await observeSearchProducer(page)).toEqual(expected);
  });
}
