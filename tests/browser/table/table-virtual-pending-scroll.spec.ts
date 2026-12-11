import { expect, test } from '../test';
import source from '../../reference/ant-design-table-virtual-pending-scroll-reference.json' with {
  type: 'json'
};
import { pendingScrollPosition, pendingScrollProfiles } from './table-virtual-pending-scroll-driver';

test.use({ viewport: source.reference.viewport, locale: 'en-US' });

for (const profile of pendingScrollProfiles) {
  test(`virtual Table follows a same-event scroll request for ${profile}`, async ({ page }) => {
    await page.goto(`/?fixture=table-virtual-pending-scroll&profile=${profile}`);
    const { key, before, after } = source.cases[profile];
    const rootId = 'table-virtual-pending-scroll-fixture';
    const viewport = page.locator('[data-ant-table-virtual]');
    const original = await viewport.elementHandle();
    expect(await page.evaluate(pendingScrollPosition, { rootId, key })).toEqual(before);
    const update = page.getByRole('button', { name: 'Request scroll and update rows', exact: true });

    await update.click();

    await expect.poll(() => page.evaluate(pendingScrollPosition, { rootId, key })).toEqual(after);
    await expect(update).toBeFocused();
    expect(await viewport.evaluate((node, previous) => node === previous, original)).toBe(true);
  });
}
