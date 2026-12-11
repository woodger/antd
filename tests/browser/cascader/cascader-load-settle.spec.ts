import reference from '../../reference/ant-design-cascader-load-settle-reference.json' with { type: 'json' };
import { expect, test } from '../test';
import { cascaderLoadCases, observeCascaderLoad } from './cascader-load-settle-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const sample of cascaderLoadCases) {
  test(`Cascader settles loading after ${sample.id} like React`, async ({ page }) => {
    const recorded = reference.samples.find(entry => entry.id === sample.id);
    if (!recorded) {
      throw new Error('Missing Cascader loading observation');
    }
    await page.goto('/?fixture=cascader');
    await page.getByLabel('Lazy path options', { exact: true }).check();
    const editor = page.getByRole('combobox', { name: 'Path', exact: true });
    await editor.click();

    const trace = await observeCascaderLoad(page, sample);

    expect({ id: sample.id, ...trace }).toEqual(recorded);
    await expect(editor).toBeFocused();
    if (sample.id === 'inferred-leaf') {
      await expect(page.getByLabel('Path value', { exact: true })).toHaveText('["lazy"]');
    }
  });
}
