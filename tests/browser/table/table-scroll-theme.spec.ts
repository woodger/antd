import { test, expect } from '../test';
import { observeTableScrollTheme } from './table-scroll-theme-driver';
import reference from '../../reference/ant-design-table-scroll-theme-reference.json' with { type: 'json' };

test('Table scrollbars follow inherited and component tokens across a provider update', async ({ page }) => {
  await page.goto('/?fixture=table-scroll-theme');
  const region = page.getByRole('region', { name: 'Virtual scroll theme' });
  const ordinary = '#scroll-theme-ordinary [data-ant-table-part="content"]';
  await expect(region).toBeVisible();

  const initial = await observeTableScrollTheme(page, 'suite', ordinary);
  const viewport = await region.elementHandle();
  await region.focus();
  await region.evaluate(element => { element.scrollTop = 68; });
  await expect.poll(() => region.evaluate(element => element.scrollTop)).toBe(68);

  await page.locator('#scroll-theme-change').evaluate((button: HTMLButtonElement) => button.click());
  const changed = await observeTableScrollTheme(page, 'next', ordinary);

  expect(initial).toEqual(reference.initial);
  expect(changed).toEqual(reference.changed);
  await expect(region).toBeFocused();
  expect(await region.evaluate((element, before) => element === before, viewport)).toBe(true);
  expect(await region.evaluate(element => element.scrollTop)).toBe(68);
});
