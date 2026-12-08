import reference from '../../reference/ant-design-cascader-load-owner-reference.json' with { type: 'json' };
import { expect, test } from '../test';
import { cascaderLoadOwnerCases, observeCascaderLoadOwner } from './cascader-load-owner-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const sample of cascaderLoadOwnerCases) {
  test(`Cascader uses the source option action during ${sample.id} in loadData`, async ({ page }) => {
    const recorded = reference.samples.find(entry => entry.id === sample.id);
    if (!recorded) {
      throw new Error('Missing Cascader load owner observation');
    }
    const query = new URLSearchParams({ scenario: 'load-owner', profile: sample.id });
    await page.goto('/cascader-control-events.html?' + query);

    const trace = await observeCascaderLoadOwner(page);

    expect({ id: sample.id, ...trace }).toEqual(recorded);
  });
}
