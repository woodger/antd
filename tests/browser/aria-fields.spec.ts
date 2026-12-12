import { expect, test } from './test';
import { readReportFields } from './fixtures/aria-fields';
import source from '../reference/ant-design-aria-fields-reference.json' with { type: 'json' };

test('forwards ARIA fields and restores the authored sort state after Enter', async ({ page }) => {
  await page.goto('/?fixture=aria-fields');
  const heading = page.locator('#report thead th').first();
  const sort = heading.getByRole('button', { name: 'Score' });
  await sort.focus();
  const original = await sort.elementHandle();

  expect(await page.evaluate(readReportFields)).toEqual(source.initial);
  await expect(page.getByRole('note')).toHaveText('Review');
  await expect(heading).toHaveAccessibleDescription('sortable');
  await expect(sort).toHaveAccessibleDescription('Sort ascending');

  for (const order of source.orders) {
    await page.keyboard.press('Enter');
    await expect(sort).toBeFocused();
    await expect(heading).toHaveAttribute('aria-sort', order);
  }

  await page.locator('#update-fields').dispatchEvent('click');

  expect(await page.evaluate(readReportFields)).toEqual(source.updated);
  await expect(page.getByRole('note')).toHaveCount(0);
  await expect(heading).toHaveAccessibleDescription('Can sort');
  await expect(sort).toHaveAccessibleDescription('Sort ascending');
  await expect(sort).toBeFocused();
  expect(await sort.evaluate((node, before) => node === before, original)).toBe(true);
});
